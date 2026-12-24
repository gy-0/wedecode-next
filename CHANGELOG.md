# Changelog

本项目版本遵循 [Semantic Versioning](https://semver.org/)，上游基线为 [biggerstar/wedecode](https://github.com/biggerstar/wedecode)。

## [0.11.13] - 2026-12-25

### Fixed

- 扫描列表的「最近使用」时间改为取主包目录、主包 wxapkg 和微信 applet/local/<appid> 目录（含 launch.config）的最新修改时间；微信原地复用缓存包时，重新打开小程序也会排序到最前。
- 小程序名称不再用页面标题频次兜底，避免把「重置支付密码」「选择礼物」等页面功能名误当成名称；入口页标题同样过滤功能性标题。没有可靠名称时显示 appid，可按 r 手动重命名并记住。

[0.11.13]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.13

## [0.11.12] - 2026-12-22

### Fixed

- 小程序名称解析更稳：过滤「跳转中…/首页/加载中」等无意义的页面标题，入口页没有品牌名时从所有页面标题里选出现次数最多的有效标题。
- TUI 选包界面新增 r 重命名：给没有名称的包手动起名，按 appid 保存到 ~/.wedecode-names.json，下次启动直接显示。

[0.11.12]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.12

## [0.11.11] - 2026-12-22

### Changed

- 选包 TUI 改用暖橙（208）/ 琥珀（214）/ 暖灰配色：标题与按键提示橙色，选中行琥珀底深色字，去掉蓝绿色选中条。
- Web UI 的状态提示色、Banner 与 CLI 演示图中的青色装饰元素统一为暖色系。

[0.11.11]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.11

## [0.11.10] - 2026-12-22

### Changed

- 移除反编译结束后的「下一步：微信开发者工具 → 导入项目」提示，只保留成果统计与输出目录。

[0.11.10]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.10

## [0.11.9] - 2026-12-22

### Changed

- 交互式扫描选包后的默认输出目录改为当前目录下的 OUTPUT/<小程序名>，不再写进微信容器的缓存目录；仍然可以用 -o 指定输出位置。

[0.11.9]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.9

## [0.11.8] - 2026-12-22

### Changed

- 启动加速：去掉启动 banner 前后 200ms/100ms、更新提示 350ms、模式选择 1000ms 的刻意等待和 bing 联网检测；banner 与版本号一次渲染；更新检查改后台请求 + 本地缓存（下次启动立即提示，不阻塞当前启动）。
- 更新检查改为读取 GitHub Release（npm 未发布期间也能提示新版本；可用 WEDECODE_NO_UPDATE_CHECK=1 关闭）。
- 反编译结束后输出成果摘要：用时、文件数、总体积、输出目录。
- 统一错误处理：解包/解密/格式错误不再静默 exit(0)，而是给出可读提示并返回非零退出码；WEDECODE_DEBUG=true 可看堆栈。
- 新增 scripts/install.sh 一键安装脚本。

[0.11.8]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.8

## [0.11.7] - 2026-12-22

### Changed

- 选包 TUI 交互重做：←/→（或 h/l）翻页，Mac 键盘无需 PgUp/PgDn；↑/↓ 循环选择。
- 新增 / 实时搜索：按名称、APPID 或路径过滤，Enter 保留筛选、Esc 清除。
- 新增 APPID 列与底部路径详情，顶部右侧显示总数与页码，选中行高亮更清晰。
- 继续兼容 PgUp/PgDn、Home/End、g/G 等按键。

[0.11.7]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.7

## [0.11.6] - 2026-12-22

### Fixed

- 修复全屏 TUI 翻到行数较少的最后一页时，上一页残留行未清除的问题：每帧所有行补齐到终端宽度覆盖旧内容，终端 resize 时整屏重绘。

[0.11.6]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.6

## [0.11.5] - 2026-12-22

### Changed

- 选包列表升级为全屏 TUI：使用备用屏幕、整帧一次写入，加载阶段就进入 raw mode 并忽略方向键，解决按方向键闪屏；支持 ↑/↓ 或 j/k 移动、PgUp/PgDn 翻页、Home/End 首尾、Enter 选择、q/Esc/Ctrl+C 退出，自适应终端窗口大小与中文宽度。
- 扫描列表的修改时间显示完整年份（YYYY-MM-DD HH:mm）。
- 同步更新 CLI 演示图。

[0.11.5]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.5

## [0.11.4] - 2026-12-22

### Changed

- 扫描列表按 appid 去重：同一小程序有多个历史版本时只显示最新版本（按主包目录修改时间）。
- 小程序名称默认只从本地包读取，不再请求已失效的远程名称接口（需要时用 `WEDECODE_REMOTE_APPINFO=true` 开启）。
- 优化 CLI 帮助文案，Web UI 底部增加 GitHub 仓库入口。

[0.11.4]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.4

## [0.11.3] - 2026-12-22

### Changed

- **Web UI 重做样式**：从紫蓝渐变模板改为暖色复古终端风格（奶油纸底、粗描边硬阴影、终端日志窗），标题统一为 `wedecode`。
- 新增 README Banner、Logo、CLI 终端演示图，并把界面预览改为 CLI 在前、Web UI 在后。

[0.11.3]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.3

## [0.11.2] - 2026-12-22

### Fixed

- **`createElement` called on an object that is not a valid instance of Document**（上游 [#71](https://github.com/biggerstar/wedecode/issues/71)）：把 jsdom `Document` 原型上的方法绑定到实例后再放进 vm2 沙箱。部分包会把 `document.createElement` 取出来单独调用（`const ce = document.createElement; ce('div')`），之前会因 `this` 丢失触发 jsdom 校验错误。

### Added

- 回归测试 `test/regression.mjs`：覆盖 CLI 版本、合成 wxapkg 主包/分包识别、从 `app-config.json` 解析名称、空包跳过与嵌套子目录分包解包。
- GitHub Actions CI（`.github/workflows/ci.yml`）：push / PR 自动构建并运行回归测试。

[0.11.2]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.2

## [0.11.1] - 2026-12-22

### Fixed

- **插件执行失败导致整个反编译中断**（上游 [#90](https://github.com/biggerstar/wedecode/issues/90)）：插件 page json 注入与插件 JS 反编译改为逐个 try/catch，单个插件缺少私有 API/模块时跳过该插件继续主流程。上游公开样本包由崩溃变为完整编译通过。
- **空/损坏的 `.wxapkg` 导致整个目录中断**：目录模式跳过 0 字节或过短文件并输出警告；单个包处理异常不再中断其余包。
- **`getSystemInfoSync` / `getSystemInfo` 返回信息不完整**：补齐 `brand`、`model`、`system`、`screenWidth`、`screenHeight`、`statusBarHeight`、`SDKVersion`、`safeArea` 等字段，并触发 `success`/`complete` 回调，避免部分包异步阶段读取 undefined 崩溃。
- **appid 路径带前后缀时无法解密**（上游 [#72](https://github.com/biggerstar/wedecode/issues/72)）：`extractWxid` 先精确匹配路径段，再在文件名/目录名中搜索 `wx[0-9a-f]{14,16}`（如 `wx..._406`）。
- **主包目录下嵌套子目录中的分包不处理**（上游 [#86](https://github.com/biggerstar/wedecode/issues/86)）：目录模式递归收集嵌套目录中的分包/插件包，同时跳过 `OUTPUT`、`node_modules`、`.git` 以及其他小程序的主包。

### Verification

- 本机微信缓存中 64 个主包批量反编译全部完成（64/64，无崩溃）。
- 上游 #90 提供的公开样本包：修复前崩溃，修复后完整编译结束。
- 构造带后缀 appid 的路径可正常解密；主包目录嵌套子目录中的分包可被识别并解包。

[0.11.1]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.1

## [0.11.0] - 2026-12-22

首个社区维护版本，基于上游 `v0.10.6`（`13d08f8`）。定位为 drop-in 兼容的续作：保留原有 CLI 参数、产物结构与 GPL-3.0-or-later 协议。

### Fixed

- **反编译卡死 / 无限刷「获取到未知属性」**（上游 [#66](https://github.com/biggerstar/wedecode/issues/66)、[#82](https://github.com/biggerstar/wedecode/issues/82)、[#88](https://github.com/biggerstar/wedecode/issues/88)、[#91](https://github.com/biggerstar/wedecode/issues/91)）：模拟的 `wx` 对象补充 `version` 字段。修复前，包含云开发 SDK 注入代码的 `app-service.js` 会把代理对象当版本号传给 `compareVersion`，进入 `while (v2.length < len) v2.push('0')` 死循环。修复后可正常完成反编译。
- **小程序名称显示为 appid**（上游 [#79](https://github.com/biggerstar/wedecode/issues/79)）：`kainy.cn` 接口返回 Cloudflare 403 后，扫描列表名称全部退化为 appid。现在优先从主包 `app-config.json` 离线提取 `navigationBarTitleText`（全局为默认 `WeChat` 时取入口页标题），远程接口降级为可选回退。
- **未知属性日志刷屏**（上游 [#76](https://github.com/biggerstar/wedecode/issues/76)、[#80](https://github.com/biggerstar/wedecode/issues/80)、[#87](https://github.com/biggerstar/wedecode/issues/87)）：默认静默并按属性去重；设置 `WEDECODE_DEBUG=true` 后才会输出，便于反馈缺失 API。
- **非标准主包文件名无法识别**（上游 [#84](https://github.com/biggerstar/wedecode/issues/84)）：`pickMainPackage` 先匹配 `__APP__.wxapkg` / `app.wxapkg`，否则排除 `_*` 分包与 `__PLUGINCODE__.wxapkg` 后读取 wxapkg 索引，以根目录 `app-service.js` / `game.js` / `game.json` 判定主包。

### Added

- **命令名保持 `wedecode`**：npm 包名为 `wedecode-next`，安装后默认命令仍是 `wedecode`（同时提供 `wedecode-next` 别名），可直接覆盖旧版全局命令，参数与输出结构兼容。
- 常用基础库 API 桩：`getWindowInfo`、`getAppBaseInfo`、`getDeviceInfo`、`getAccountInfoSync`、`getLaunchOptionsSync`、`getEnterOptionsSync`、`getSystemInfoAsync`、`cloud`（`init` / `callFunction` / `callContainer` / `uploadFile` / `downloadFile` / `database` 等）、`private_getUserAgent`、`onEmbeddedMiniProgramHeightChange`、`onApiCategoryChange`。
- 轻量 wxapkg 索引读取工具 `src/utils/wxapkg-peek.ts`：不落盘即可读取包内文件、解析 `app-config.json` 标题、判断主包。
- 品牌与发布元数据：`wedecode-next` npm 包名、默认命令 `wedecode`、`v0.11.0` 版本号、`NOTICE` 致谢。

### Verification

- 使用本地微信缓存中的多个小程序包完成回归验证：反编译产物文件数与原流程一致，扫描阶段可离线解析出名称，未知属性日志刷屏消失。
- 构造非标准命名主包（将主包复制为 `custom-main.wxapkg`）验证可被识别；`__PLUGINCODE__.wxapkg` 插件包不会被误判为主包。

### Known limitations

以下上游 issue 尚未在本版本修复，欢迎在 [Issues](https://github.com/gy-0/wedecode-next/issues) 补充样本：

- Skyline 渲染框架的 `fpcssb` WXML（上游 [#14](https://github.com/biggerstar/wedecode/issues/14)、[#49](https://github.com/biggerstar/wedecode/issues/49)）
- 完全没有主包的目录 / 独立分包补救（上游 [#68](https://github.com/biggerstar/wedecode/issues/68)、[#75](https://github.com/biggerstar/wedecode/issues/75)）
- 个别包 `createElement called on an object that is not a valid instance of Document`（上游 [#71](https://github.com/biggerstar/wedecode/issues/71)）
- 重新打包为 wxapkg（上游 [#12](https://github.com/biggerstar/wedecode/issues/12)）
- 代码加固 / `__TENCENT_CHAOS_VM`（上游 [#42](https://github.com/biggerstar/wedecode/issues/42)）

[0.11.0]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.0
