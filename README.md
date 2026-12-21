<h1 align="center">wedecode</h1>

<p align="center"><b>微信小程序 <code>wxapkg</code> 反编译工具 · 持续维护版</b><br/>由 <a href="https://github.com/gy-0">gy-0</a> 维护</p>

<p align="center">
  <a href="https://github.com/gy-0/wedecode-next/stargazers"><img src="https://img.shields.io/github/stars/gy-0/wedecode-next?style=flat" alt="GitHub stars"></a>
  <a href="https://github.com/gy-0/wedecode-next/releases"><img src="https://img.shields.io/github/v/release/gy-0/wedecode-next" alt="GitHub release"></a>
  <a href="https://www.npmjs.com/package/wedecode-next"><img src="https://img.shields.io/npm/v/wedecode-next.svg" alt="npm package"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg" alt="license"></a>
  <img src="https://img.shields.io/badge/%E5%BE%AE%E4%BF%A1%E7%89%88%E6%9C%AC-%3E=20180111-brightgreen.svg" alt="wechat version">
</p>

**原版 wedecode 已经停更。这个仓库是它的持续维护版：修复社区反馈的问题、跟进新版微信，命令和参数保持完全兼容。**

`Windows` / `macOS` / `Linux` 全平台支持。

## 安装（命令名不变）

> npm 包暂时还没发布（账号 2FA 卡着）。现在直接从 GitHub Release 下载 tgz 安装，装完命令仍然是 `wedecode`：

```shell
npm i -g https://github.com/gy-0/wedecode-next/releases/latest/download/wedecode-next.tgz
```

之前全局装过旧版的话会直接覆盖 `wedecode` 命令；遇到冲突先卸旧版：

```shell
npm rm -g wedecode
npm i -g https://github.com/gy-0/wedecode-next/releases/latest/download/wedecode-next.tgz
wedecode --version   # v0.11.2
```

> npm 包名会是 `wedecode-next`，**装完后的命令是 `wedecode`**（同时保留 `wedecode-next` 别名），参数、输出结构与原版兼容。等 npm 能发布后，这里会换回 `npm i -g wedecode-next`。

## 最近更新（v0.11.2）

- **更稳的反编译**：插件执行异常、空/损坏的 `.wxapkg` 不再中断整个流程；补全 `getSystemInfo` 返回字段，修复部分包异步阶段崩溃（#90）
- **嵌套子目录分包**：主包目录里嵌套存放的分包/插件包会自动处理（#86）
- **wxid 路径兼容**：路径/文件名带前后缀（如 `wx..._406`）也能正确解密（#72）
- 实测本机微信缓存 64 个主包批量反编译 64/64 完成
- **兼容 #71**：jsdom Document 方法绑定 this，包内把 `document.createElement` 单独调用时不再报错
- 新增回归测试（`npm test`）与 GitHub Actions CI

### v0.11.0 主要改动

- **修复反编译卡死 / 无限刷「获取到未知属性」**：模拟的 `wx` 对象补上 `version`，含云开发 SDK 注入代码的包不再死循环
- **修复小程序名称显示为 appid**：名称接口失效后，改为从主包 `app-config.json` 离线提取（全局标题为默认 `WeChat` 时取入口页标题），扫描列表重新显示中文名
- **补齐常用基础库 API 桩**：`getWindowInfo`、`getAppBaseInfo`、`getDeviceInfo`、`getAccountInfoSync`、`getLaunchOptionsSync`、`getEnterOptionsSync`、`getSystemInfoAsync`、`cloud`、`private_getUserAgent` 等
- **未知属性日志默认静默**：不再刷屏拖慢编译；`WEDECODE_DEBUG=true` 可打开排查
- **识别非标准命名主包**：不再只认 `__APP__.wxapkg` / `app.wxapkg`，读取包内索引判断主包
- 完整变更见 [CHANGELOG.md](CHANGELOG.md)

## 使用

```shell
# 交互式扫描本机微信缓存的小程序包（列表会显示小程序名称）
wedecode

# 启动 Web UI
wedecode ui

# 手动指定一个包 / 目录
wedecode ./name.wxapkg
wedecode ./

# 指定输出目录
wedecode ./ --out ./output_path --clear

# 只解包不反编译
wedecode ./ --unpack-only

# 指定 appid（用于解密 / 获取信息）
wedecode ./ --wxid wx1234567890abcdef
```

> macOS 需要给终端/运行进程开启「完全磁盘访问权限」，否则扫描微信缓存目录会返回空。

## 支持功能

- [x] **小程序还原**
- [x] **小游戏还原**
- [x] **分包代码和插件代码还原**
- [x] **还原目录结构和源代码**：`JS` / `WXML` / `WXSS` / `WXS` / `JSON`
- [x] **其他类型文件还原**（媒体资源、wasm、workers 等）
- [x] **代码美化输出**
- [x] **小程序包扫描**
- [x] **可视化 UI 操作**
- [x] **小程序自动解密**

## 调试 / 反馈

遇到新的「获取到未知属性」时，用调试模式运行并把日志发到本仓库 [Issues](https://github.com/gy-0/wedecode-next/issues)：

```shell
WEDECODE_DEBUG=true wedecode ./path/to/package
```

反馈时请带上微信版本、报错日志（**不要附带真实小程序的名称、appid 或源码**）。

## 从源码构建

```shell
git clone https://github.com/gy-0/wedecode-next.git
cd wedecode-next
pnpm install
pnpm build        # 或 ./node_modules/.bin/vite build
node dist/wedecode.js --version
```

> pnpm v10+ 如果提示 `Ignored build scripts: esbuild`，执行 `pnpm approve-builds` 允许 esbuild 即可。

## 参与贡献

- 本项目持续处理社区 issue（当前重点：Skyline `fpcssb` WXML、无主包/独立分包、代码加固、重新打包等），欢迎认领或提 PR。
- 提交前请先运行构建并自测；PR 请说明复现步骤与验证结果。
- 问题反馈与功能建议统一走 [本仓库 Issues](https://github.com/gy-0/wedecode-next/issues)。

## 来源与致谢

本项目基于 [biggerstar/wedecode](https://github.com/biggerstar/wedecode)（作者 biggerstar 及贡献者，GPL-3.0-or-later）继续维护。原始版权归原作者及贡献者所有，详见 [NOTICE](NOTICE) 与 [LICENSE](LICENSE)。本项目是独立维护版本，不代表原项目官方。
