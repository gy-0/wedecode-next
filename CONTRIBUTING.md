# 参与贡献

## 开发环境

- Node.js >= 18
- pnpm

```bash
pnpm install
pnpm build      # 或 ./node_modules/.bin/vite build
npm test        # 回归测试
node dist/wedecode.js --version
```

> pnpm v10+ 如果提示 `Ignored build scripts: esbuild`，执行 `pnpm approve-builds` 允许 esbuild。

## 提交 PR

1. 先开 issue 或在已有 issue 下说明要做什么，避免重复劳动。
2. 一个 PR 只做一件事，提交信息用 conventional commits（如 `fix(scan): ...`）。
3. 提交前跑一遍 `pnpm build && npm test`，并在 PR 描述里写清复现步骤和验证方式。
4. 改动 CLI 行为时同步更新 `README.md` / `CHANGELOG.md`。

## 隐私与合规

- issue、PR、commit、截图和文档里**不要出现真实小程序的名称、appid、源码或未获授权的包**；需要举例时用合成样本或脱敏后的目录结构。
- 仅用于学习、安全审计和合法授权场景。
- 项目协议为 GPL-3.0-or-later，贡献代码默认按同一协议发布；保留原项目版权声明（见 `LICENSE` / `NOTICE`）。
