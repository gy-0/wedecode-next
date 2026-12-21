import axios from 'axios';
import process from 'node:process';
import fs from 'node:fs';
import path from 'node:path';
import { PackageInfoResult } from '@/typings';
import { printLog } from '@/utils/common';
import { readLocalFile } from '@/utils/fs-process';
import { extractTitleFromWxapkg, parseAppConfigTitle } from '@/utils/wxapkg-peek';

export interface WxAppInfoLookupOptions {
  /** 主包 wxapkg 路径，用于从包内 app-config.json 离线提取名称 */
  packagePath?: string;
  /** 反编译产物中 app-config.json 的路径 */
  appConfigPath?: string;
  /** 本地取不到名称时是否尝试远程接口，默认 true */
  useRemote?: boolean;
  /** 静默模式（批量扫描时避免日志刷屏） */
  silent?: boolean;
}

/**
 * 小程序信息工具类
 * 提供获取和更新小程序信息的功能
 */
export class WxAppInfoUtils {
  /**
   * 从本地包提取小程序名称（不依赖网络）
   * 1. 反编译产物中的 app-config.json
   * 2. 主包 wxapkg 内的 app-config.json
   */
  static extractLocalAppInfo(
    appid: string,
    options: WxAppInfoLookupOptions = {}
  ): Partial<PackageInfoResult> | null {
    try {
      if (options.appConfigPath && fs.existsSync(options.appConfigPath)) {
        const content = readLocalFile(options.appConfigPath);
        if (content) {
          const nickname = parseAppConfigTitle(JSON.parse(content));
          if (nickname) return { appid, nickname, description: '' };
        }
      }
    } catch (e) {
      // ignore
    }
    try {
      if (options.packagePath && fs.existsSync(options.packagePath)) {
        const nickname = extractTitleFromWxapkg(options.packagePath, appid);
        if (nickname) return { appid, nickname, description: '' };
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  /**
   * 获取小程序信息
   * 优先从本地包内的 app-config.json 提取名称，失败后再尝试远程接口
   * @param appid 小程序的appid
   * @param options 本地路径 / 静默等选项
   * @returns 小程序信息或空对象
   */
  static async getWxAppInfo(
    appid: string,
    options: WxAppInfoLookupOptions = {}
  ): Promise<Partial<PackageInfoResult>> {
    // 远程名称接口已失效，默认只读本地包；需要时用 WEDECODE_REMOTE_APPINFO=true 显式开启
    const { silent = false } = options;
    const useRemote = options.useRemote ?? (process.env.WEDECODE_REMOTE_APPINFO === 'true');

    const localInfo = this.extractLocalAppInfo(appid, options);
    if (localInfo && localInfo.nickname) {
      if (!silent) {
        printLog(`✅ 从本地包解析到小程序信息: ${localInfo.nickname}`, { isEnd: true });
      }
      return localInfo;
    }

    if (!useRemote) return {};

    try {
      if (!silent) {
        printLog(`🔍 正在获取小程序信息: ${appid}`, { isEnd: true });
      }
      const response = await axios.post('https://kainy.cn/api/weapp/info/', {
        appid: appid
      }, {
        timeout: 5000,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      // API返回格式: {code: 0, data: {nickname: "...", appid: "..."}}
      if (response.data && response.data.code === 0 && response.data.data && response.data.data.nickname) {
        const appInfo = response.data.data;
        if (!silent) {
          printLog(`✅ 成功获取小程序信息: ${appInfo.nickname}`, { isEnd: true });
        }
        return appInfo;
      } else {
        if (!silent) {
          printLog(`⚠️ 获取到的小程序信息为空或格式不正确`, { isEnd: true });
        }
        return {};
      }
    } catch (error) {
      if (!silent) {
        printLog(`⚠️ 远程小程序信息接口不可用，已跳过: ${error.message}`, { isEnd: true });
        if (error.response) {
          printLog(`📄 API错误响应: ${JSON.stringify(error.response.data)}`, { isEnd: true });
        }
      }
      return {};
    }
  }

  /**
   * 更新工作区的小程序信息
   * @param workspaceId 工作区ID
   * @param appInfo 小程序信息
   * @param serverPort 服务器端口，默认3000
   */
  static async updateWorkspaceAppInfo(
    workspaceId: string,
    appInfo: Partial<PackageInfoResult>,
    serverPort: number = 3000
  ): Promise<void> {
    try {
      console.log(`正在更新工作区 ${workspaceId} 的小程序信息`);
      const response = await axios.put(
        `http://localhost:${serverPort}/api/workspaces/${workspaceId}/appinfo`,
        { appInfo },  // 包装在对象中
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.status === 200) {
        console.log('工作区小程序信息更新成功');
      } else {
        console.error('工作区小程序信息更新失败:', response.statusText);
      }
    } catch (error) {
      console.error('更新工作区小程序信息时发生错误:', error);
    }
  }

  /**
   * 获取并更新小程序信息的完整流程
   * @param workspaceId 工作区ID
   * @param appid 小程序appid
   * @param outputPath 输出路径，用于提取本地信息（app-config.json）
   * @param serverPort 服务器端口，默认3000
   * @param options 额外的本地路径 / 静默等选项
   */
  static async fetchAndUpdateAppInfo(
    workspaceId: string,
    appid: string,
    outputPath?: string,
    serverPort: number = 3000,
    options: WxAppInfoLookupOptions = {}
  ): Promise<void> {
    const lookupOptions: WxAppInfoLookupOptions = {
      ...options,
      appConfigPath: options.appConfigPath || (outputPath ? path.join(outputPath, 'app-config.json') : undefined),
    };
    const appInfo = await this.getWxAppInfo(appid, lookupOptions);

    // 如果有任何信息，就更新工作区
    if (appInfo && Object.keys(appInfo).length > 0) {
      await this.updateWorkspaceAppInfo(workspaceId, appInfo, serverPort);
    }
  }

  /**
   * 从app.json文件中提取appid
   * @param appJsonPath app.json文件路径
   * @returns appid或null
   */
  static extractAppIdFromAppJson(appJsonPath: string): string | null {
    try {
      if (!fs.existsSync(appJsonPath)) {
        return null;
      }

      const appJsonContent = readLocalFile(appJsonPath);
      if (!appJsonContent) {
        return null;
      }

      const appJson = JSON.parse(appJsonContent);
      return appJson.appid || null;
    } catch (error) {
      console.warn('解析app.json失败:', error.message);
      return null;
    }
  }

  /**
   * 从app-config.json文件中提取appid
   * @param appConfigPath app-config.json文件路径
   * @returns appid或null
   */
  static extractAppIdFromConfig(appConfigPath: string): string | null {
    try {
      if (!fs.existsSync(appConfigPath)) {
        return null;
      }

      const appConfigContent = readLocalFile(appConfigPath);
      if (!appConfigContent) {
        return null;
      }

      const appConfig = JSON.parse(appConfigContent);
      return appConfig.appid || appConfig.extAppid || null;
    } catch (error) {
      console.warn('解析app-config.json失败:', error.message);
      return null;
    }
  }

  /**
   * 从多个来源提取小程序ID（只从app.json中提取）
   * @param outputPath 输出路径
   * @returns appid或null
   */
  static extractAppIdFromMultipleSources(outputPath: string): string | null {
    // 首先尝试从app.json中提取
    const appJsonPath = path.join(outputPath, 'app.json');
    let appId = this.extractAppIdFromAppJson(appJsonPath);

    if (appId) {
      printLog(`📱 从app.json中找到appid: ${appId}`, { isEnd: true });
      return appId;
    }

    return null;
  }

  /**
   * 尝试从反编译结果中获取并更新小程序信息
   * @param workspaceId 工作区ID
   * @param packInfo 反编译包信息
   * @param serverPort 服务器端口，默认3000
   * @param wxid 用户提供的微信小程序ID，优先使用
   */
  static async tryGetAndUpdateAppInfoFromPack(
    workspaceId: string,
    packInfo: any,
    serverPort: number = 3000,
    wxid?: string | null
  ): Promise<void> {
    if (!workspaceId) return;

    try {
      let appid: string | null = null;
      const outputPath = packInfo.pathInfo?.outputPath || packInfo.outputPath;

      // 优先使用用户提供的wxid
      if (wxid && wxid.trim()) {
        appid = wxid.trim();
      } else {
        // 如果用户没有提供wxid，则从反编译结果中提取
        appid = this.extractAppIdFromMultipleSources(outputPath);
        if (appid) {
          printLog(`🔍 从反编译文件中发现小程序ID: ${appid}，正在获取详细信息...`, { isEnd: true });
        }
      }

      if (appid) {
        await this.fetchAndUpdateAppInfo(workspaceId, appid, outputPath, serverPort, {
          packagePath: packInfo.inputPath,
          appConfigPath: outputPath ? path.join(outputPath, 'app-config.json') : undefined,
        });
      } else {
        printLog(`⚠️ 未能找到小程序ID，跳过信息获取`, { isEnd: true });
      }
    } catch (error) {
      console.warn('获取小程序信息失败:', error.message);
    }
  }
}
