import path from "node:path";
import { clearScreen } from "@/utils/common";
import { glob } from "glob";
import { PackageInfoResult, SacnPackagesPathItem, ScanPackagesResultInfo } from "@/typings/index";
import { WxAppInfoUtils } from "@/utils/wxapp-info";
import colors from "picocolors";
import prompts from "@/bin/wedecode/inquirer";
import { AppMainPackageNames, globPathList, YesOrNoEnum } from "@/bin/wedecode/enum";
import { findWxAppIdForPath, findWxAppIdPath, getPathSplitList, stopCommander } from "@/bin/wedecode/common";
import { looksLikeMainPackage } from "@/utils/wxapkg-peek";
import fs from "node:fs";
import process from "node:process";
import { runScanTui } from "@/bin/wedecode/scan-tui";
import { getAppAlias } from "@/bin/wedecode/app-names";

/**
 * 判断是否是个可能扫描大量文件系统的路径
 * */
function inDangerScanPathList(_path: string) {
  _path = path.resolve(_path)
  let partList: string[]
  if (_path.includes(':')) _path = _path.split(':')[1] // 去掉盘符
  partList = getPathSplitList(_path).partList
  return partList.map(s => s.trim()).filter(Boolean).length <= 1
}

/**
 * 在一个目录的多个 .wxapkg 中选出主包：
 * 1. 标准名称 (__APP__.wxapkg / app.wxapkg)
 * 2. 非标准名称：排除明显的分包/插件包后，读取包内文件判断是否包含 app-service.js / game.js 等主包特征
 * */
function pickMainPackage(files: string[]): string | null {
  const standardMain = files.find(file => AppMainPackageNames.includes(path.basename(file)));
  if (standardMain) return standardMain;
  const candidates = files.filter(file => {
    const base = path.basename(file);
    if (base.startsWith('_')) return false;
    if (/^__PLUGINCODE__\.wxapkg$/i.test(base)) return false;
    return true;
  });
  return candidates.find(file => looksLikeMainPackage(file)) || null;
}

/**
 * 通过指定的目录找到该目录下子目录中的所有小程序包
 * */
function findWxMiniProgramPackDir(manualScanPath: string) {
  const foundPackageList: SacnPackagesPathItem[] = []
  const wxapkgPathList = glob.globSync(path.resolve(manualScanPath, '**/*.wxapkg'), {
    dot: true,
    windowsPathsNoEscape: true,
    nocase: true
  })
  const filesByDir = new Map<string, string[]>()
  wxapkgPathList.forEach(filePath => {
    const dir = path.dirname(filePath)
    const list = filesByDir.get(dir) || []
    list.push(filePath)
    filesByDir.set(dir, list)
  })
  filesByDir.forEach((files, dir) => {
    const mainFile = pickMainPackage(files)
    if (!mainFile) return
    const foundPath = findWxAppIdPath(mainFile)
    const isFoundWxId = !!foundPath
    let appIdPath = path.dirname(mainFile)
    const { partList } = getPathSplitList(appIdPath)
    let appId = partList.filter(Boolean).pop() // 默认使用所在文件夹名称
    if (isFoundWxId) {
      appIdPath = foundPath
      // 如果有找到 appId 则使用其作为名称
      appId = findWxAppIdForPath(mainFile)
    }
    foundPackageList.push({
      isAppId: isFoundWxId,
      appId: appId,
      path: isFoundWxId ? foundPath : appIdPath,
      storagePath: dir,
      mainPackagePath: mainFile
    })
  })
  return foundPackageList
}

/**
 * 扫描小程序包 TODO 做降级方案， 如果扫描不到第一次的包，则扩大扫描范围
 * @param manualScanPath 手动输入的 wxapkg 包存放目录，不能是文件
 * */
async function sacnPackages(manualScanPath: string = ''): Promise<SacnPackagesPathItem[]> {
  const foundPackageList = []
  let scanPathList: string[] = globPathList
  if (Boolean(manualScanPath.trim())) {  // 这里空字符串的话将会使用默认 globPathList 列表去匹配
    const absolutePath = path.resolve(manualScanPath)
    if (inDangerScanPathList(absolutePath)) {
      const { dangerScan } = await prompts.showDangerScanPrompt(absolutePath)
      if (dangerScan === YesOrNoEnum.no) {
        stopCommander()
      }
    }
    scanPathList = [absolutePath]
  }
  if (scanPathList.length) {
    console.log(' 扫描中...')
  }

  scanPathList.forEach(matchPath => {
    const foundPList = findWxMiniProgramPackDir(matchPath)
    foundPList.forEach(item => foundPackageList.push(item))
  })
  // console.log(foundPackageList)

  if (foundPackageList.length === 0) {
    console.log(`
      ${colors.red('未找到小程序包，您需要电脑先访问某个小程序后产生缓存再扫描， 如果还扫描不到请反馈 ')}    
      当前所处目录: $ ${colors.yellow(path.resolve(manualScanPath || './'))}
      
      \u25B6 随着微信版本更新, 新版本小程序路径可能和已知位置不一样, 如果出现问题请到 github 反馈
      \u25B6 提交时请带上您电脑中小程序的 '${colors.bold('微信官方的 wxapkg 包在硬盘中的存放路径')}' 和 '${colors.bold('微信版本号')}'
      \u25B6 https://github.com/gy-0/wedecode-next/issues
      `)
    stopCommander()
  }
  return foundPackageList
}

function formatMtime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * 计算「最近使用时间」：包目录/主包文件，以及微信 applet/local/<appid> 的最新 mtime。
 * 微信复用缓存、原地覆盖文件时包目录 mtime 可能不变，但重新打开小程序会更新 local 目录。
 * */
function getLatestUsedMtimeMs(item: SacnPackagesPathItem): number {
  let latest = 0
  const consider = (p?: string) => {
    if (!p) return
    try { latest = Math.max(latest, fs.statSync(p).mtimeMs) } catch (e) {}
  }
  consider(item.storagePath)
  consider(item.mainPackagePath)
  const normalized = String(item.storagePath || '').replace(/\\/g, '/')
  const idx = normalized.toLowerCase().lastIndexOf('/applet/packages/')
  if (idx >= 0 && item.appId) {
    const localDir = normalized.slice(0, idx) + '/applet/local/' + item.appId
    consider(localDir)
    consider(localDir + '/launch.config')
  }
  return latest
}

/**
 * 开始进行扫描小程序包流程
 * */
export async function startSacnPackagesProcess(manualScanPath?: string): Promise<ScanPackagesResultInfo> {
  const foundPackageList: SacnPackagesPathItem[] = await sacnPackages(manualScanPath)
  // 同一个 appid 可能缓存了多个历史版本，只保留最近使用的一份，避免列表里重复
  const latestPackageMap = new Map<string, { item: SacnPackagesPathItem; mtimeMs: number }>()
  foundPackageList.forEach(item => {
    const mtimeMs = getLatestUsedMtimeMs(item)
    const key = item.isAppId ? `appid:${item.appId}` : `path:${item.path}`
    const prev = latestPackageMap.get(key)
    if (!prev || mtimeMs > prev.mtimeMs) {
      latestPackageMap.set(key, { item, mtimeMs })
    }
  })
  const sortedPackageList = [...latestPackageMap.values()]
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
  // console.log(foundPackageList)
  const columns = [
    {
      name: "名字",
      value: "appName"
    },
    {
      name: "最近使用",
      value: "updateDate"
    },
    {
      name: "APPID",
      value: "appId"
    },
  ]
  const buildRow = async ({ item, mtimeMs }: { item: SacnPackagesPathItem; mtimeMs: number }) => {
    const dateString = formatMtime(new Date(mtimeMs))
    const baseFields = {
      appId: item.appId,
      updateDate: dateString,
      storagePath: item.storagePath,
      mainPackagePath: item.mainPackagePath || '',
    }
    const alias = getAppAlias(item.appId)
    if (!item.isAppId) return {
      ...baseFields,
      appName: alias || item.appId,
      description: item.storagePath,
    }
    const appId = item.appId
    const { nickname, description } = await getWxAppInfo(appId, item.mainPackagePath);
    return {
      ...baseFields,
      appName: alias || nickname || appId,
      description: description || '',
    };
  }

  let selectedIndex = -1
  if (process.stdout.isTTY && process.stdin.isTTY) {
    // 全屏 TUI：加载阶段和表格共用 alt screen，方向键在加载阶段被忽略，避免闪屏
    selectedIndex = await runScanTui(columns, async () => {
      return Promise.all(sortedPackageList.map(buildRow))
    })
    if (selectedIndex < 0) stopCommander()
  } else {
    if (sortedPackageList.length) console.log(' 获取小程序信息中...')
    const rows = await Promise.all(sortedPackageList.map(buildRow))
    if (sortedPackageList.length) {
      clearScreen()
      console.log('$ 选择一个包进行编译: ')
    }
    const result = await prompts.showScanPackTable({ columns, rows })
    selectedIndex = rows.findIndex(item => item.appName === result.packInfo?.appName)
  }
  if (selectedIndex < 0 || !sortedPackageList[selectedIndex]) stopCommander()
  const packInfo = { ...(await buildRow(sortedPackageList[selectedIndex])), ...sortedPackageList[selectedIndex].item }
  console.log(`$ 选择了 ${packInfo.appName}( ${packInfo.appId} )`)

  return packInfo
}

/**
 * 获取小程序信息：优先本地包内 app-config.json，失败再走远程接口（静默）
 * */
async function getWxAppInfo(appid: string, packagePath?: string): Promise<Partial<PackageInfoResult>> {
  return WxAppInfoUtils.getWxAppInfo(appid, { packagePath, silent: true });
}
