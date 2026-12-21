#!/usr/bin/env node

import { Command } from 'commander';
import pkg from '../../../package.json';
import {clearScreen, printLog, sleep} from "@/utils/common";
import {
  createNewVersionUpdateNotice,
  createSlogan
} from "@/bin/wedecode/common";
import {startMainCommanderProcess} from "@/bin/wedecode/main-commander-process";
import { WorkspaceServer } from "@/workspace/workspace-server";

const notice = createNewVersionUpdateNotice()
notice.query()

const program = new Command();

program
  .name('wedecode')
  .usage("<command> [options]")
  .description('\u25B6 wxapkg 反编译工具（持续维护版）')
  .version(pkg.version)
  .option("-o, --out <out-path>", '输出目录（默认：主包目录下的 OUTPUT）')
  .option("--open-dir", '编译结束后打开输出目录')
  .option("--clear", '编译前清空旧产物')
  .option("--px", 'CSS 使用 px 单位（默认 rpx）')
  .option("--unpack-only", '只解包，不反编译')
  .option("--wxid <wxid>", '指定小程序 appid（用于解密 / 获取小程序信息）')
  .action(async (argMap: Record<any, any>, options: Record<any, any>) => {
    await sleep(200)
    const args = options.args || []
    clearScreen()
    await sleep(100)
    printLog(createSlogan(), {isStart: true});
    await notice.notice()
    /* ----------------------------------开始交互页面------------------------------------- */
    await startMainCommanderProcess(args, argMap)
    process.exit(0)
  })

// 添加 ui 子命令
program
  .command('ui')
  .description('启动本地 Web UI')
  .option('-p, --port <port>', '指定服务器端口', '3000')
  .action(async (options) => {
    const port = parseInt(options.port);
    
    clearScreen()
    await sleep(100)
    printLog(createSlogan(), {isStart: true});
    // 启动服务器
    new WorkspaceServer(port);
  })

program.parse();
