<p align="center">
  <img src="assets/banner-v2.svg" alt="wedecode — 微信小程序 wxapkg 反编译工具" width="100%">
</p>

<p align="center">
  <a href="https://github.com/gy-0/wedecode-next/releases"><img src="https://img.shields.io/github/v/release/gy-0/wedecode-next?label=release&style=flat-square&color=ff7a1a" alt="GitHub Release"></a>
  <a href="https://github.com/gy-0/wedecode-next/actions/workflows/ci.yml"><img src="https://github.com/gy-0/wedecode-next/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg" alt="License"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-ffd447.svg" alt="Platform">
</p>

<p align="center"><b>微信小程序 <code>wxapkg</code> 反编译工具 · 持续维护版</b><br/>原版停更后继续修 bug、跟进新版微信。<br/><b>把 wxapkg 丢进来，剩下的交给我。</b> 命令名和参数完全兼容。</p>

---

## 安装

> npm 包还没上架 npmjs（账号 2FA 暂时卡着），现在直接从 GitHub Release 安装，实测可用：

```bash
npm i -g https://github.com/gy-0/wedecode-next/releases/latest/download/wedecode-next.tgz
```

装完直接用 **`wedecode`**，命令名不变。之前装过旧版的话会覆盖全局 `wedecode`；如果提示冲突，先卸旧版再装：

```bash
npm rm -g wedecode
npm i -g https://github.com/gy-0/wedecode-next/releases/latest/download/wedecode-next.tgz
wedecode --version
```

Mac / Linux 也可以一行安装：

```bash
curl -fsSL https://raw.githubusercontent.com/gy-0/wedecode-next/main/scripts/install.sh | bash
```

> 仓库和 npm 包名是 `wedecode-next`，**命令名保持 `wedecode`**（同时提供 `wedecode-next` 别名）。参数、输出结构与原版兼容，旧脚本不用改。

## 快速开始

```bash
# 交互式扫描本机微信缓存，选一个包开始反编译
wedecode

# 指定一个包或整个目录
wedecode ./__APP__.wxapkg --out ./output
wedecode ./packages/ --out ./output --clear

# 启动 Web UI
wedecode ui
```

> macOS 第一次使用需要给终端（或运行 `wedecode` 的进程）开启「完全磁盘访问权限」，否则扫描微信缓存会返回空。

### 常用参数

| 参数 | 说明 |
| --- | --- |
| `-o, --out <path>` | 输出目录，默认当前目录下的 `OUTPUT/<名称>` |
| `--clear` | 编译前清空旧产物 |
| `--open-dir` | 结束后打开输出目录 |
| `--px` | CSS 使用 `px`，默认 `rpx` |
| `--unpack-only` | 只解包，不反编译 |
| `--wxid <wxid>` | 手动指定小程序 appid（用于解密 / 获取信息） |
| `ui` | 启动本地 Web UI |

## 界面预览

**CLI** — 日常反编译直接命令行搞定：

<p align="center"><img src="assets/cli-demo.svg" alt="CLI 界面演示" width="760"></p>

**Web UI** — 需要拖拽上传、看日志时可以执行 wedecode ui：

<p align="center"><img src="assets/webui-v2.png" alt="Web UI 界面预览" width="420"></p>

## 为什么用这个版本

原版 wedecode 已经长期停更，这个仓库接着往下维护。当前版本主要修复/改进：

- **不再卡死**：补上缺失的 `wx.version`，修复部分包在云开发 SDK 版本检查里无限循环、疯狂刷「获取到未知属性」的问题。未知属性日志默认静默，排查时用 `WEDECODE_DEBUG=true` 打开。
- **小程序名称正常显示**：第三方名称接口失效后，改为从主包 `app-config.json` 离线读取名称，不依赖网络。
- 列表时间升级为「最近使用」：取主包目录、主包文件和微信 applet/local/<appid> 的最新时间，重新打开小程序后会排到最前
- 名称只认全局标题/入口页有效标题，过滤「重置支付密码/选择礼物」等页面功能名；没有可靠名称时显示 appid，可按 r 重命名
- 名称解析：过滤「跳转中…/首页/加载中」等伪页面标题，增加全页面标题频次兜底；仍然没有品牌名的包可在 TUI 按 r 重命名，别名按 appid 保存在 ~/.wedecode-names.json
- TUI 配色改为暖橙/琥珀 + 暖灰，去掉蓝绿色选中条；Web UI 与 Banner/演示图同步统一暖色系
- 交互式扫描的默认输出目录改到当前目录下的 OUTPUT/<小程序名>，不再写进微信缓存容器里
- 启动秒开：去掉所有刻意等待，banner/版本/模式选择同屏出现，更新检查不阻塞启动
- 反编译结束显示成果摘要（用时 / 文件数 / 体积 / 输出目录），错误统一友好提示并返回非零退出码
- 更新检查改走 GitHub Release；新增一键安装脚本 scripts/install.sh
- 选包界面重做为全屏 TUI：↑/↓ 选择、←/→ 翻页（Mac 无 PgUp/PgDn 也能用）、/ 实时搜索名字/APPID/路径、APPID 列 + 底部路径详情、Enter 开始、q 退出
- 修改时间显示完整年份（YYYY-MM-DD HH:mm）
- 扫描列表按 appid 去重只保留最新版本；小程序名称默认纯本地解析
- Web UI 重做成暖色复古终端风，新增 Banner、Logo 和 CLI 演示图
- **更稳的反编译**：插件执行异常、空或损坏的 `.wxapkg` 不再中断整个流程；补全 `getSystemInfo` 等常规基础库 API 与回调；避免包内单独调用 `document.createElement` 时报错（#71）。
- **兼容新版缓存**：非标准命名主包按 wxapkg 索引识别；主包目录下嵌套子目录的分包/插件包会自动收集；带前后缀的 appid 路径也能正确解密。
- **回归测试 + CI**：`npm test` 覆盖主包识别、名称解析、空包跳过和嵌套分包；每次 push 自动构建并跑测试。
- 本机微信缓存 64 个主包批量反编译全部完成（64/64）。
- 完整记录见 [CHANGELOG.md](CHANGELOG.md)。

## 支持功能

- [x] 小程序还原
- [x] 小游戏还原
- [x] 分包代码和插件代码还原
- [x] 还原 JS / WXML / WXSS / WXS / JSON 与目录结构
- [x] 图片、音视频、wasm、workers 等资源文件还原
- [x] 代码美化输出
- [x] 自动扫描本机微信缓存
- [x] 自动解密 `V1MMWX` 加密包
- [x] 本地 Web UI

## 从源码运行

```bash
git clone https://github.com/gy-0/wedecode-next.git
cd wedecode-next
pnpm install
pnpm build          # 或 ./node_modules/.bin/vite build
node dist/wedecode.js --version
```

> pnpm v10+ 如果提示 `Ignored build scripts: esbuild`，执行 `pnpm approve-builds` 允许 esbuild 即可。

## 调试与反馈

遇到新的「获取到未知属性」或反编译报错，先用调试模式跑一遍，再把脱敏后的日志 / 包结构发到 [Issues](https://github.com/gy-0/wedecode-next/issues)：

```bash
WEDECODE_DEBUG=true wedecode ./path/to/package
```

反馈时请带上微信版本、系统、报错日志；**不要附带真实小程序的名称、appid 或源码**。

## 已知限制 / 路线

- Skyline 渲染框架的 `fpcssb` WXML 暂未支持（#14、#49）
- 新版微信 `cachedata` 分包（#68）与完全没有主包的目录（#75）还在等可复现样本
- 代码加固 / `__TENCENT_CHAOS_VM` 不在处理范围内
- 重新打包成 wxapkg（#12）暂未实现

欢迎认领 issue 或直接提 PR。提交前先跑一遍 `pnpm build && npm test`，并说明复现步骤和验证结果。

## 来源与致谢

本项目基于 [biggerstar/wedecode](https://github.com/biggerstar/wedecode)（作者 biggerstar 及贡献者，GPL-3.0-or-later）继续维护。原始版权归原作者及贡献者所有，详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。
