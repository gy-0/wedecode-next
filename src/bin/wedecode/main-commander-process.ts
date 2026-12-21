import {ScanPackagesResultInfo} from "@/typings/index";
import {OperationModeEnum, StreamPathDefaultEnum} from "@/bin/wedecode/enum";
import {startSacnPackagesProcess} from "@/bin/wedecode/scan";
import {checkExistsWithFilePath, startCacheQuestionProcess} from "@/bin/wedecode/common";
import colors from "picocolors";
import DecompilationController from "@/decompilation-controller";
import {sleep} from "@/utils/common";
import prompts from "@/bin/wedecode/inquirer";
import path from "node:path";
import fs from "node:fs";
import openFileExplorer from "open-file-explorer";

/**
 * 通过命令行交互获取输入和输出路径
 * */
async function setInputAndOutputPath(config: Record<any, any>, opt: {
  hasInputPath: boolean,
  hasOutputPath: boolean
}): Promise<void> {
  const {hasInputPath = false, hasOutputPath = false} = opt || {}
  let packInfo: Partial<ScanPackagesResultInfo>
  if (!hasInputPath) {
    const {selectMode} = await prompts.selectMode()
    if (selectMode === OperationModeEnum.autoScan) {
      packInfo = await startSacnPackagesProcess()
      config.inputPath = packInfo.storagePath
    } else if (selectMode === OperationModeEnum.manualScan) {
      const {manualScanPath} = await prompts.inputManualScanPath()
      packInfo = await startSacnPackagesProcess(manualScanPath)
      config.inputPath = packInfo.storagePath
    } else {
      const {inputPath} = await prompts.questionInputPath()
      config.inputPath = inputPath || config.inputPath
    }
  }
  if (!hasOutputPath) {
    let outputSubName: string = StreamPathDefaultEnum.defaultOutputPath
    if (packInfo) { // 没手动指定路径并且发现路径中的 appId 存在，则自动指定输出到名为 appName 或 appId 的目录
      outputSubName = packInfo.appName || packInfo.appId
    } else {
      const {outputPath} = await prompts.questionOutputPath()
      outputSubName = outputPath || outputSubName
    }
    // 默认输出到当前目录下的 OUTPUT/<名称>，不再写进微信缓存目录里
    config.outputPath = path.resolve(process.cwd(), StreamPathDefaultEnum.publicOutputPath, outputSubName)
  }
}

/**
 * 执行主命令行程序流程
 * */
function summarizeOutputDir(dir: string): { files: number; bytes: number } {
  let files = 0, bytes = 0;
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        files++;
        try { bytes += fs.statSync(full).size; } catch (e) {}
      }
    }
  };
  try { walk(dir); } catch (e) {}
  return { files, bytes };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

export async function startMainCommanderProcess(args: string[], argMap: Record<string, any>): Promise<boolean> {
  const startedAt = Date.now();
  const hasInputPath = !!args[0]
  const hasOutputPath = !!argMap.out
  const isClear = argMap.clear
  const config = {
    inputPath: args[0] || StreamPathDefaultEnum.inputPath,
    outputPath: argMap.out || StreamPathDefaultEnum.defaultOutputPath
  }
  await setInputAndOutputPath(config, {hasInputPath, hasOutputPath})
  if (!checkExistsWithFilePath(config.inputPath, {throw: true})) return false
  // 经过上面转换， 文件输出位置最终都会在该小程序包同级目录下的 OUTPUT 文件夹中输出
  await startCacheQuestionProcess(isClear, config.inputPath, config.outputPath)
  const decompilationController = new DecompilationController(config.inputPath, config.outputPath)
  decompilationController.setState({
    usePx: argMap.px || false,
    unpackOnly: argMap.unpackOnly || false,
    wxid: argMap.wxid || null,
  })
  await decompilationController.startDecompilerProcess()
  const outputDir = path.resolve(config.outputPath);
  const stats = summarizeOutputDir(outputDir);
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log('\n  ' + colors.green('✅ 完成') + colors.dim(' · ') + '用时 ' + elapsed + 's · ' + stats.files.toLocaleString() + ' 个文件 · ' + formatBytes(stats.bytes));
  console.log('  ' + colors.bold('输出目录  ') + colors.yellow(outputDir));
  if (!argMap.unpackOnly) {
    console.log(colors.dim('  下一步：微信开发者工具 → 导入项目 → 选择上面的目录'));
  }
  if (argMap.openDir) {
    console.log(colors.dim('  正在打开输出目录...'));
    openFileExplorer(outputDir, () => void 0)
  }
  await sleep(500)
  return true
}
