# T00：脚手架与工具链初始化

> 对应 `MIGRATION_PLAN.md` 2.0.1~2.0.5 · 前置阶段 0 · 预估 1 人日

## 状态

- [x] 2.0.1 初始化 `web/` Angular 21 工作区
  - 证据：`npx -y @angular/cli@21 new web --style=scss --skip-install --skip-git --ssr=false --defaults` 生成工作区，Angular 21.2.22 / TypeScript 5.9.2 / Vitest 4；done:2026-09-02
- [x] 2.0.2 安装 Clarity v18 依赖并跑通首个组件
  - 证据：@clr/angular@18.3.0 + @clr/ui@18.3.0 + @angular/cdk@21.2.14（Clarity v18 弹层依赖）+ @angular/animations@21.2.22（Clarity 运行时依赖，Angular 21 新工作区默认不装，需锁定版本补装）；angular.json 接入 clr-ui.min.css、index.html body 加 cds-theme="light"；clr-datagrid 冒烟构建通过；done:2026-09-02
- [x] 2.0.2.1 迁移字体文件（react-web → web）
  - 证据：16 个 woff/woff2 复制至 web/public/fonts/（与 react-web 数量一致），src/styles.scss 按 react-web globals.css 写法声明 9 条 @font-face（Roboto/Noto Sans SC/Roboto Mono，woff2）；done:2026-09-02
- [x] 2.0.3 配置 ESLint/Prettier/Stylelint
  - 证据：eslint.config.mjs（flat config + angular-eslint@21.4.0，CONS-01 no-explicit-any、no-console 仅 core/logging 豁免）；.prettierrc（printWidth 100 / 单引号 / 无尾逗号）；.stylelintrc.json（standard-scss）；`npx ng lint`、`npm run lint:scss`、`npm run format:check` 全部通过；done:2026-09-02
- [x] 2.0.4 移植 selfcheck.mjs 到 `web/scripts/`
  - 证据：默认校验目标改为根目录 MIGRATION_PLAN.md（`../../MIGRATION_PLAN.md`），Check 6 的 webDir 修正为脚本上级目录；`node scripts/selfcheck.mjs` PASS 7 checks（Check 6 对 web/src 真实执行：core/layout 存在 + 全部 scss 无 @media）；done:2026-09-02
- [x] 2.0.5 生成《架构设计》与《AGENT.md》文档
  - 证据：web/docs/ARCHITECTURE.md（目录树/分层/约束/环境联调浓缩版）、web/AGENT.md（命令、约束编号、10 条关键契约速查）已生成；done:2026-09-02

## 前置依赖

无（首个任务）。环境要求见总纲第 2 章：Node `^20.19.0 || ^22.12.0 || ^24.0.0`。

## 目标与验收

| 目标 | 验收标准                                                    |
|---|-------------------------------------------------------------|
| 空白 Angular 21 应用可启动 | `npx ng serve` 后浏览器出现默认页                           |
| Clarity 组件渲染正常 | 模板写 `<clr-button>` 类组件可见样式生效                    |
| lint 链路可用 | `npx ng lint`、`npx prettier --check .` 通过                |
| 自检脚本在 web/ 内可跑 | `node web/scripts/selfcheck.mjs` 全 PASS                    |
| 文档就位 | `web/docs/ARCHITECTURE.md`、`web/AGENT.md` 存在且含架构速查 |

## 实施步骤

### 1. 初始化工作区（2.0.1）

```bash
npx ng new web --style=scss --skip-install --skip-git --test-runner=vitest
cd web && npm install
```

- standalone 与 routing 在 Angular 21 默认启用，无需显式 flag
- 新项目默认 zoneless（不含 zone.js），保持默认
- `--skip-git`：仓库根已有 `.git`
- 生成的根组件文件名为 `app.ts`（2025 风格指南），保持默认

### 2. 安装 Clarity v18（2.0.2）

```bash
npm install @clr/angular@^18 @clr/ui@^18
```

- 仅这两个包；`@clr/icons` 已废弃，禁止安装
- `angular.json` 的 `styles` 加入 `node_modules/@clr/ui/clr-ui.min.css`
- `index.html` 的 `<body>` 加 `cds-theme="light"`
- 冒烟验证：在 `app.html` 写一个 `<clr-datagrid>` 最小示例确认渲染，验证后删除

### 2.1 字体迁移（2.0.2.1）

- 复制 `react-web/public/fonts/` 全部字体文件（Noto Sans SC、Roboto、Roboto Mono 的 woff/woff2）→ `web/public/fonts/`
- 在 `src/styles.scss` 用 `@font-face` 声明（对照 react-web `globals.css` 的声明写法），路径 `/fonts/<文件名>`
- 验收：`web/public/fonts/` 文件数与 react-web 一致（18 个），构建后字体随产物输出

### 3. 工具链（2.0.3）

```bash
npm install --save-dev eslint angular-eslint typescript-eslint prettier stylelint stylelint-config-standard-scss
```

- 配置文件为 `eslint.config.mjs`（flat config，不是 `.eslintrc.json`）
- `.prettierrc`：单引号、无尾逗号、printWidth 100（与 react-web 一致）
- `package.json` scripts：`lint`、`format:check`

### 4. 自检脚本（2.0.4）

- 复制根目录 `scripts/selfcheck.mjs` → `web/scripts/selfcheck.mjs`，将校验目标指向 `web/MIGRATION_PLAN.md`（或通过相对路径继续校验根目录总纲）
- 校验规则不变：状态标记合法、`[x]` 必附证据、约束编号唯一等 7 项

### 5. 文档（2.0.5）

- `web/docs/ARCHITECTURE.md`：总纲第 4 章目标架构的浓缩版（目录树、分层规则、状态管理策略）
- `web/AGENT.md`：面向 AI 协作的项目速查（技术栈版本、命令、约束编号引用）

## 证据

- 验证命令输出（2026-09-02）：`npx ng build` Application bundle generation complete；`npx ng test` 9 files / 30 tests 全过；`npx ng lint` All files pass linting；`npm run lint:scss`、`npm run format:check` 通过；`node scripts/selfcheck.mjs` PASS 7 checks
- 环境备注：本机 Node v26.0.0 超出 Angular 21 官方支持范围（^20.19 || ^22.12 || ^24），npm 报 EBADENGINE 警告但构建/测试/开发均正常；建议后续切换 Node 24 LTS 消除警告
- @angular/animations 需与 @angular/core 精确同版本（21.2.22），否则 npm peer 精确匹配报 eresolve；Angular 22 起该包废弃，Clarity 升级时一并替换

## 回退

删除 `web/` 目录即可，无外部影响。注意：删除文件属红线操作，需用户确认。
