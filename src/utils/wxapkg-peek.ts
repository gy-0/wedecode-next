import fs from "node:fs";
import { decryptWxapkg, needsDecryption } from "@/utils/decrypt-wxapkg";
import { extractWxidFromPathString } from "@/utils/common";

export interface WxapkgFileEntry {
  path: string;
  off: number;
  size: number;
}

export interface WxapkgInfo {
  buf: Buffer;
  files: WxapkgFileEntry[];
}

const MAX_FILE_COUNT = 200000;

/**
 * 从路径中提取微信 appid（沿路径向上找最后一个 wx 开头的目录名）
 */
export function extractWxidFromPath(filePath: string): string | null {
  return extractWxidFromPathString(filePath);
}

function parseFileList(__APP_BUF__: Buffer): WxapkgFileEntry[] | null {
  try {
    if (!__APP_BUF__ || __APP_BUF__.length < 18) return null;
    const firstMark = __APP_BUF__.readUInt8(0);
    const lastMark = __APP_BUF__.readUInt8(13);
    if (firstMark !== 0xbe || lastMark !== 0xed) return null;
    const indexInfoLength = __APP_BUF__.readUInt32BE(5) + 18;
    if (indexInfoLength > __APP_BUF__.length) return null;
    const fileCount = __APP_BUF__.readUInt32BE(14);
    if (fileCount <= 0 || fileCount > MAX_FILE_COUNT) return null;
    const indexBuf = __APP_BUF__.subarray(14, indexInfoLength);
    let offset = 4;
    const files: WxapkgFileEntry[] = [];
    for (let i = 0; i < fileCount; i++) {
      if (offset + 4 > indexBuf.length) return null;
      const nameLen = indexBuf.readUInt32BE(offset);
      offset += 4;
      if (offset + nameLen + 8 > indexBuf.length) return null;
      const path = indexBuf.toString("utf8", offset, offset + nameLen);
      offset += nameLen;
      const off = indexBuf.readUInt32BE(offset);
      offset += 4;
      const size = indexBuf.readUInt32BE(offset);
      offset += 4;
      files.push({ path, off, size });
    }
    return files;
  } catch (e) {
    return null;
  }
}

/**
 * 轻量读取 wxapkg（必要时自动解密），只解析索引，不解包到磁盘
 */
export function loadWxapkg(filePath: string, externalWxid?: string | null): WxapkgInfo | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    let buf = fs.readFileSync(filePath);
    if (needsDecryption(buf)) {
      const wxid = (externalWxid && externalWxid.trim()) || extractWxidFromPath(filePath);
      if (!wxid) return null;
      buf = decryptWxapkg(wxid, buf);
    }
    const files = parseFileList(buf);
    if (!files) return null;
    return { buf, files };
  } catch (e) {
    return null;
  }
}

function normalizeEntryPath(p: string): string {
  return p.replace(/^\/+/, "");
}

/**
 * 读取包内指定文件的原始字节
 */
export function readWxapkgFile(info: WxapkgInfo, entryPath: string): Buffer | null {
  const target = normalizeEntryPath(entryPath);
  const entry = info.files.find((f) => normalizeEntryPath(f.path) === target);
  if (!entry) return null;
  if (entry.off < 0 || entry.off + entry.size > info.buf.length) return null;
  return info.buf.subarray(entry.off, entry.off + entry.size);
}

const GENERIC_TITLES = new Set([
  "wechat", "weixin", "微信", "微信小程序", "小程序", "miniprogram",
]);
// 这些页面标题只是功能名，不能当小程序名用
const LOW_VALUE_PAGE_TITLE = /^(首页|我的|设置|登录|授权|手机号|详情|列表|订单|购物车|分类|搜索|消息|客服|活动|优惠券|支付|地址|结算|欢迎页|加载中|跳转中|确认订单|选择地址|添加地址|个人信息|账号|绑定|开通|购买|立即|查看|暂无|网络异常|错误|提示|重置|选择|修改|找回|验证|填写|输入|提交|确认|取消|返回|前往|进入|点击|打开|关闭|切换|刷新|更新|预约|排队|付款|收款|退款|下单|开具|申请|查询|通知|公告|领取|充值|提现|邀请|分享|下载|上传|编辑|添加|删除|保存|帮助|关于|隐私|协议|规则|说明|反馈|评价|投诉|举报|任务|签到|抽奖|排行|榜单|个人中心|会员中心|商家|店铺|门店|餐厅|菜单|点餐|外卖|打车|出行|乘车|骑行|充电|停车|缴费|挂号|报告|问诊|药品|商城|超市|便利店|生鲜|咖啡|奶茶|电影|演出|门票|酒店|机票|火车票|快递|物流|银行|信用卡|贷款|保险|基金|理财|证券|股票|彩票|游戏|直播|短视频|音乐|阅读|小说|漫画|课程|题库|考试|招聘|求职|房产|装修|家居|汽车|维修|保养|洗车|家政|保洁|搬家|回收|二手|拍卖|众筹|公益|捐赠)/;

function normalizeTitle(title: any): string | null {
  if (typeof title !== "string") return null;
  const value = title.replace(/[.。…]+$/, "").trim();
  if (!value) return null;
  if (GENERIC_TITLES.has(value.toLowerCase())) return null;
  if (LOW_VALUE_PAGE_TITLE.test(value)) return null;
  return value;
}

/**
 * 从 app-config.json 提取小程序展示名：
 * 1. global.window.navigationBarTitleText
 * 2. 入口页 navigationBarTitleText
 * 3. 所有页面标题中出现次数最多的有效标题（部分包只有页面标题里有品牌名）
 */
export function parseAppConfigTitle(appConfig: any): string | null {
  if (!appConfig || typeof appConfig !== "object") return null;

  const globalTitle = normalizeTitle(appConfig.global?.window?.navigationBarTitleText) ||
    normalizeTitle(appConfig.window?.navigationBarTitleText);
  if (globalTitle) return globalTitle;

  const entryPagePath = typeof appConfig.entryPagePath === "string"
    ? appConfig.entryPagePath.replace(/^\/+/, "")
    : "";
  const pageConfig = appConfig.page && typeof appConfig.page === "object" ? appConfig.page : {};
  const entryCandidates: string[] = [];
  if (entryPagePath) {
    entryCandidates.push(entryPagePath + ".html", entryPagePath, "/" + entryPagePath + ".html", "/" + entryPagePath);
  }
  for (const key of entryCandidates) {
    const title = normalizeTitle(pageConfig[key]?.window?.navigationBarTitleText);
    if (title) return title;
  }
  // 页面标题大多是「重置支付密码」「选择礼物」这类功能名，不再拿去猜小程序名；
  // 没有可靠名称时返回 null，界面显示 appid，用户可按 r 手动重命名。
  return null;
}

/**
 * 直接从主包 wxapkg 中提取小程序展示名（本地离线，不依赖网络接口）
 */
export function extractTitleFromWxapkg(packagePath: string, externalWxid?: string | null): string | null {
  try {
    const info = loadWxapkg(packagePath, externalWxid);
    if (!info) return null;
    const data = readWxapkgFile(info, "app-config.json");
    if (!data) return null;
    return parseAppConfigTitle(JSON.parse(data.toString("utf8")));
  } catch (e) {
    return null;
  }
}

/**
 * 判断一个 wxapkg 是否是主包（用于处理非标准主包文件名）
 * 主包根目录必定包含 app-service.js（小程序）或 game.js/game.json（小游戏）
 */
export function looksLikeMainPackage(packagePath: string): boolean {
  const info = loadWxapkg(packagePath);
  if (!info) return false;
  const rootFiles = new Set(info.files.map((f) => normalizeEntryPath(f.path)));
  if (rootFiles.has("app-service.js") || rootFiles.has("game.js") || rootFiles.has("game.json")) return true;
  return rootFiles.has("app-config.json") && rootFiles.has("page-frame.js");
}
