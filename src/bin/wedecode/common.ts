import fs from "node:fs";
import { isWxAppid, printLog, sleep } from "@/utils/common";
import path from "node:path";
import os from "node:os";
import {glob} from "glob";
import {
  CacheClearEnum
} from "@/bin/wedecode/enum";
import prompts from "@/bin/wedecode/inquirer";
import colors from "picocolors";
import pkg from "../../../package.json";
import figlet from "figlet";
import process from "node:process";
import axios from "axios";


function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

function getUpdateCachePath(): string {
  return path.join(os.homedir(), '.wedecode-next-update.json');
}

function readCachedUpdate(currentVersion: string): string | null {
  try {
    const data = JSON.parse(fs.readFileSync(getUpdateCachePath(), 'utf8'));
    const latest = data && data.latestVersion;
    if (latest && compareSemver(latest, currentVersion) > 0) return latest;
  } catch (e) {}
  return null;
}

/**
 * 查询是否有新版本（GitHub Release）。后台请求并写本地缓存，下次启动立即提示，不阻塞启动。
 * */
export function createNewVersionUpdateNotice(): {
  query(): void
  text(): string
} {
  let latestVersion: string | null = readCachedUpdate(pkg.version);
  return {
    query() {
      if (process.env.WEDECODE_NO_UPDATE_CHECK === 'true' || process.env.WEDECODE_NO_UPDATE_CHECK === '1') return
      axios.get('https://api.github.com/repos/gy-0/wedecode-next/releases/latest', {
        timeout: 1800,
        headers: {'User-Agent': 'wedecode-next'}
      }).then(res => {
        const tag = res.data && res.data.tag_name
        if (!tag) return
        const ver = String(tag).replace(/^v/, '');
        const hasNew = compareSemver(ver, pkg.version) > 0;
        if (hasNew) latestVersion = ver;
        try { fs.writeFileSync(getUpdateCachePath(), JSON.stringify({ latestVersion: hasNew ? ver : '', checkedAt: Date.now() })); } catch (e) {}
      }).catch(() => void 0)
    },
    text() {
      if (latestVersion) {
        return '\n    🎉  wedecode 有新版本:  v' + pkg.version + '  -->  v' + latestVersion +
          '\n    🎄  更新:  ' + colors.blue('npm i -g https://github.com/gy-0/wedecode-next/releases/latest/download/wedecode-next.tgz') +
          '\n    💬  Release:  https://github.com/gy-0/wedecode-next/releases/latest\n';
      }
      return '\n              🎄  当前使用版本:  v' + pkg.version + '\n';
    }
  }
}

/**
 * 创建 slogan 大字横幅
 * */
export function createSlogan(str: string = '    wedecode'): string {
  const slogan = figlet.textSync(str, {
    horizontalLayout: "default",
    verticalLayout: "default",
    whitespaceBreak: true,
  })
  return colors.bold(colors.yellow(slogan))
}

/**
 * 询问是否清空旧产物
 * @param {Boolean} isClear 外部指定是否进行清空
 * @param inputPath
 * @param outputPath
 * */
export async function startCacheQuestionProcess(isClear: boolean, inputPath: string, outputPath: string): Promise<void> {
  const OUTPUT_PATH = path.resolve(outputPath)
  if (fs.existsSync(OUTPUT_PATH)) {
    const isClearCache = isClear ? CacheClearEnum.clear : (await prompts.isClearOldCache(OUTPUT_PATH))['isClearCache']
    if (isClearCache === CacheClearEnum.clear || isClear) {
      fs.rmSync(OUTPUT_PATH, { recursive: true })
      printLog(`\n \u25B6 移除旧产物成功 `)
    }
  }
}

export function checkExistsWithFilePath(targetPath: string, opt: {
  throw?: boolean,
  checkWxapkg?: boolean,
  showInputPathLog?: boolean
}): boolean {
  const { throw: isThrow = true, checkWxapkg = true, showInputPathLog = true } = opt || {}
  const printErr = (log: string) => {
    if (showInputPathLog) {
      console.log('\n输入路径: ', colors.yellow(path.resolve(targetPath)));
    }
    isThrow && console.log(`${colors.red(`\u274C   ${log}`)}\n`)
  }
  if (!fs.existsSync(targetPath)) {
    printErr('文件 或者 目录不存在, 请检查!')
    return false
  }
  if (checkWxapkg) {
    const isDirectory = fs.statSync(targetPath).isDirectory()
    if (isDirectory) {
      const wxapkgPathList = glob.globSync(`${targetPath}/*.wxapkg`)
      if (!wxapkgPathList.length) {
        console.log(
          '\n',
          colors.red('\u274C  文件夹下不存在 .wxapkg 包'),
          colors.yellow(path.resolve(targetPath)),
          '\n')
        return false
      }
    }
  }
  return true
}

export function stopCommander() {
  console.log(colors.red('\u274C  操作已主动终止!'))
  process.exit(0)
}

/**
 * 获取 win mac linux 路径分割列表
 * */
export function getPathSplitList(_path: string) {
  let delimiter = '\\'
  let partList: string[]
  partList = _path.split('\\') // win 
  if (partList.length <= 1) {
    delimiter = '/'
    partList = _path.split('/') // win 第二种路径或者 unix 路径
  }
  return {
    partList,
    delimiter
  }
}

export function findWxAppIdPath(_path: string) {
  const { partList, delimiter } = getPathSplitList(_path)
  let newPathList = [...partList]
  for (const index in partList.reverse()) {
    const dirName = partList[index]
    if (isWxAppid(dirName)) {
      break
    }
    newPathList.pop()
  }
  return newPathList.join(delimiter).trim()
}

export function findWxAppIdForPath(_path: string) {
  return path.parse(findWxAppIdPath(_path)).name
}

export async function internetAvailable() {
  return axios
    .request({
      url: 'https://bing.com',
      maxRedirects: 0,
      timeout: 2000,
      validateStatus: () => true
    })
    .then(() => true)
    .catch(() => Promise.resolve(false))
}
