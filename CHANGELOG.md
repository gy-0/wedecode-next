# Changelog

本项目版本遵循 [Semantic Versioning](https://semver.org/)，上游基线为 [biggerstar/wedecode](https://github.com/biggerstar/wedecode)。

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
- 品牌与发布元数据：`wedecode-next` 包名与命令名、`v0.11.0` 版本号、`NOTICE` 致谢。

### Verification

- 使用本地微信缓存中的多个小程序包完成回归验证：反编译产物文件数与原流程一致，扫描阶段可离线解析出名称，未知属性日志刷屏消失。
- 构造非标准命名主包（将主包复制为 `custom-main.wxapkg`）验证可被识别；`__PLUGINCODE__.wxapkg` 插件包不会被误判为主包。

### Known limitations

以下上游 issue 尚未在本版本修复，欢迎在 [Issues](https://github.com/gy-0/wedecode-next/issues) 补充样本：

- Skyline 渲染框架的 `fpcssb` WXML（上游 [#14](https://github.com/biggerstar/wedecode/issues/14)、[#49](https://github.com/biggerstar/wedecode/issues/49)）
- 没有主包的目录 / 独立分包补救（上游 [#68](https://github.com/biggerstar/wedecode/issues/68)、[#75](https://github.com/biggerstar/wedecode/issues/75)、[#86](https://github.com/biggerstar/wedecode/issues/86)）
- 个别包 `createElement called on an object that is not a valid instance of Document`（上游 [#71](https://github.com/biggerstar/wedecode/issues/71)）
- 重新打包为 wxapkg（上游 [#12](https://github.com/biggerstar/wedecode/issues/12)）
- 代码加固 / `__TENCENT_CHAOS_VM`（上游 [#42](https://github.com/biggerstar/wedecode/issues/42)）

[0.11.0]: https://github.com/gy-0/wedecode-next/releases/tag/v0.11.0
