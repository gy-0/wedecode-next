import fs from "node:fs";
import { decryptWxapkg, needsDecryption } from "@/utils/decrypt-wxapkg";
import { isWxAppid } from "@/utils/common";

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
  const parts = filePath.split(/[\\/]+/).reverse();
  for (const part of parts) {
    if (isWxAppid(part)) return part.trim();
  }
  return null;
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

const GENERIC_TITLES = new Set(["wechat", "weixin", "微信", "微信小程序", "小程序", "miniprogram"]);

function normalizeTitle(title: any): string | null {
  if (typeof title !== "string") return null;
  const value = title.trim();
  if (!value) return null;
  if (GENERIC_TITLES.has(value.toLowerCase())) return null;
  return value;
}

/**
 * 从 app-config.json 提取小程序展示名：
 * 优先 global.window.navigationBarTitleText，
 * 若为通用的 "WeChat"（很多包默认值），则取入口页面的 navigationBarTitleText
 */
export function parseAppConfigTitle(appConfig: any): string | null {
  if (!appConfig || typeof appConfig !== "object") return null;

  const globalTitle = normalizeTitle(appConfig.global?.window?.navigationBarTitleText);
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
  // 兜底：页面列表中的第一个页面
  const pages: any[] = Array.isArray(appConfig.pages) ? appConfig.pages : [];
  for (const page of pages) {
    const p = typeof page === "string" ? page.replace(/^\/+/, "") : "";
    if (!p) continue;
    const title = normalizeTitle(pageConfig[p + ".html"]?.window?.navigationBarTitleText) ||
      normalizeTitle(pageConfig[p]?.window?.navigationBarTitleText);
    if (title) return title;
  }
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
