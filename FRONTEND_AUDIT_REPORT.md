# 审查报告 — OpsBoard 前端（Angular 21 + Clarity v18）@ 2026-10-10

> 依据 `prompts/clarity-review/`（00 主文档 + 01 设计系统 + 02 架构与代码质量 + 03 性能与可靠性 + 04 测试与兼容）执行。
> 本次为**只读审计**，未修改任何代码；所有位置均给出 `文件:行号`，未核实处标注「待确认」。
> 项目审计对齐约定：**审计结论与项目现有规范冲突时以项目规范为准**（00-main Pre-Audit Alignment）；既有修复（见 ROADMAP）已在正文标注，不重复列为新问题。

---

## 0. 概览

### 技术栈 / 版本基线符合情况

| 项 | 要求（00-main §2） | 项目实际 | 结论 |
|---|---|---|---|
| Clarity | v18.x，secondary entry points | `@clr/angular` ^18.3.0 / `@clr/ui` ^18.3.0 | ✅ 版本符合 |
| Angular | ≥ 21 | `@angular/*` ^21.2.x | ✅ 版本符合 |
| 图标 | `@clr/angular/icon`，按需注册，不依赖 `@cds/core`/`@clr/icons` | 使用 `load*IconSet()`，无 `@cds/core`/`@clr/icons` | ✅ 通过 |
| 模块组织 | Standalone 优先 | 全应用 standalone + signal input | ✅ 通过 |
| TypeScript | strict / noImplicitAny | `strict: true` + `noImplicitOverride` + `noImplicitReturns` + strictTemplates | ✅ 通过 |
| 测试 | 避开 Karma 弃用轨道，优先 WTR/Vitest | `@angular/build:unit-test`（vitest + jsdom） | ✅ 通过 |
| 主题令牌 | Global→Alias→Component 三层，v17+ 引用强制 | 见 DIM-A-01（**不符合**） | 🔴 偏差 |
| 组件定制 | 仅通过 `--clr-{component}-*`，禁 `::ng-deep` | 全库约 270 处 `::ng-deep` + 内部类覆盖 | 🔴 偏差 |
| 状态管理 | NgRx/NGXS/Signals 匹配规模 | Signals（signal/computed/effect） | ✅ 匹配 |

### 总问题数

| 严重度 | 数量 | 说明 |
|---|---|---|
| 🔴 BLOCKER | 3 | 安全/铁律级：令牌体系偏离（A/C/F）、`::ng-deep` 穿透重灾区（B）、会话 token 存储风险（K） |
| 🟠 MAJOR | 13 | 订阅泄漏、`any` 滥用、日历 pageSize、响应式缺口、ClarityModule 全量导入、覆盖 token 写裸值、`--app-*` 前缀等 |
| 🟡 MINOR | 12 | 模板内联裸值、魔法数字、`@defer` 缺失、非 signal input、审计密码回显（待确认）等 |
| ⚠️ NEEDS_DECISION | 6 | `--app-*` 前缀定位、i18n、打印/富文本 innerHTML 边界、TipTap 隔离区、token 覆盖裸值 vs 官方清单等 |

### 整体健康度

工程质量基础扎实（standalone/OnPush/懒加载/错误上报体系/行操作契约/测试运行器选型均为高完成度），**主要风险集中在「设计令牌三层结构与组件定制纪律」偏离 Clarity 官方规范、以及若干订阅/数据量级/响应式缺口**。当前为「功能可用、规范待收敛」状态：无致命安全漏洞，但存在会话 token 存储与 `::ng-deep` 穿透等需优先治理的 MAJOR 项。

---

## 1. 多维评分表（A–Q）

| 维度 | 得分(0-100) | BLOCKER | MAJOR | MINOR | 一句话评价 |
|---|---|---|---|---|---|
| A 令牌定义 | 55 | 1 | 2 | 1 | 三层结构被 `--app-*` 自造前缀与 :root 单作用域削弱，需架构决策 |
| B 组件令牌约束 | 45 | 1 | 3 | 2 | 全库 `::ng-deep` + 内部类覆盖，定制未收敛到官方 token |
| C 样式令牌约束 | 60 | 0 | 3 | 3 | 组件内裸色/裸 px 分散，但多数带 token fallback 属轻违规 |
| D 公共组件 | 75 | 0 | 1 | 1 | 复用度高（detail-form-styles/base-list/data-table），search-form 样式重复待收敛 |
| E 主题适配 | 40 | 1 | 1 | 1 | 无 dark/low-motion 双作用域，主题切换会现裸色孤岛 |
| F 令牌引用链 | 60 | 0 | 2 | 1 | 大量组件直接引用 Global 裸阶，Alias 语义层未承担业务引用 |
| G v18 合规 | 80 | 0 | 1 | 1 | 无弃用残留，仅 ClarityModule 全量导入未按需化 |
| H a11y（设计层） | 65 | 0 | 0 | 3 | 无 reduced-motion 令牌处理、对比度/焦点环未系统验证 |
| I 代码质量 | 70 | 0 | 2 | 2 | `any` 收敛不彻底、手动订阅缺统一清理模式 |
| J 性能 | 72 | 0 | 1 | 2 | 懒加载/OnPush 达标；日历 pageSize=1000、`@defer` 缺失 |
| K 安全 | 68 | 1 | 1 | 2 | token 存储于 sessionStorage、富文本路径已消毒、审计回显待确认 |
| L 可维护性 | 72 | 0 | 1 | 2 | search-form 家族样式重复 8 份、isMobile 双套实现 |
| M 测试覆盖 | 60 | 0 | 2 | 1 | 核心组件有 spec，页面/tab/搜索表单大量缺 spec |
| N 响应式/兼容 | 55 | 0 | 1 | 2 | `_responsive.scss` 空占位，全工程内嵌断点未收敛 |
| O 状态/数据流 | 78 | 0 | 1 | 1 | 单向流整体达标；queryParams 订阅泄漏 3 处 |
| P 错误处理 | 85 | 0 | 0 | 1 | 体系最成熟维度，仅 IME-ESC 全局监听常驻属可接受 |
| Q 工具链 | 70 | 0 | 1 | 1 | lint/test/build 齐全；缺 Stylelint 令牌联动、`max-lines-per-function` |

**计分说明**：BLOCKER/MAJOR/MINOR 计数与 §2 问题清单编号一致；本表为相对健康度打分，非硬性阈值。

---

## 2. 问题清单

### 编号约定

- 编号：`DIM-<序号>`（维度字母见表头）。
- 严重度：🔴 BLOCKER / 🟠 MAJOR / 🟡 MINOR / ⚠️ NEEDS_DECISION。
- 每条固定字段：编号、维度/严重度、位置、违规代码、规则依据、修复示例、影响。

---

### A / 设计令牌定义

#### DIM-A-01　🔴 BLOCKER　令牌三层结构被自造前缀与单作用域破坏

- **位置**：`web/src/styles/tokens.css:28-222`
- **违规代码**：
  ```css
  :root, body {
    --cds-global-color-gray-0: #ffffff;          /* 覆盖官方 Global */
    --cds-alias-status-danger: #e62700;          /* 覆盖官方 Alias */
    --clr-vertical-nav-bg-color: #16202c;        /* 组件级 token 直接写裸值 */
    --app-dropdown-item-bg-hover: #0078d7;       /* 自造前缀，且值裸值 */
    --app-action-btn-size: 1.5rem;               /* 自造前缀 */
  }
  /* 无 [cds-theme~='dark'] / [cds-theme~='low-motion'] 双作用域 */
  ```
- **规则依据**：00-main 铁律 #1（一切视觉通过设计令牌）、#3（令牌遵循官方分层/命名/作用域）；01-A 三层结构、命名规范（🔴 禁止自造前缀）、主题完整性（dark/light 无裸色孤岛）；01-E 主题适配。
- **修复示例**：
  ```css
  /* before */
  :root { --clr-header-bg-color: #0f2d47; }
  /* after（双作用域 + 引用 alias） */
  :root {
    --cds-global-blue-600: #0f2d47;                 /* 原始值归 Global */
    --app-brand-color: var(--cds-global-blue-600);  /* 业务消费 Alias/扩展 */
  }
  [cds-theme~='dark'] { --clr-header-bg-color: var(--app-brand-color-dark); }
  ```
- **影响**：dark / low-motion / high-contrast 主题切换时出现裸色「孤岛」，官方组件重映射失效；`--app-*` 自造前缀使后续官方 token 演进难以合并。**需架构评审（NEEDS_DECISION）**：项目将 `--app-*` 定位为「官方未提供的扩展」，但其中多数可映射回官方 Alias（间距/字号/字体族），报告建议逐步收敛而非一刀切。

#### DIM-A-02　🟠 MAJOR　组件级 token 覆盖处写裸值（定制≠写死）

- **位置**：`web/src/styles/tokens.css:204-222`（`--clr-vertical-nav-*`、`--clr-header-*` 全部裸值）；`web/src/main.ts:66-72`（bootstrap 兜底内联裸值，豁免可接受）
- **违规代码**：
  ```css
  --clr-vertical-nav-bg-color: #16202c;
  --clr-vertical-nav-hover-bg-color: rgba(255, 255, 255, 0.08);
  --clr-header-bg-color: #0f2d47;
  ```
- **规则依据**：00-main 铁律 #4；01-B2「覆盖官方组件级 token 时值必须引用 Alias/Global，禁止在覆盖处写裸值」。
- **修复示例**：
  ```css
  /* before */
  --clr-vertical-nav-bg-color: #16202c;
  /* after */
  --app-nav-bg: var(--cds-global-blue-900);        /* Global 原始值 */
  --clr-vertical-nav-bg-color: var(--app-nav-bg);  /* 组件 token 引用扩展 alias */
  ```
- **影响**：主题/品牌色一处变更需改多处；组件级 token 与 Global/Alias 断链，主题重映射失效。

#### DIM-A-03　🟠 MAJOR　Global 裸阶被业务组件直接消费（应消费 Alias/Component）

- **位置**：`web/src/app/shared/components/custom-select.component.ts:60`、`base-list-page.component.ts:348/363`、`data-table.component.ts:311`、`detail-form-styles.ts:101-102`、`searchable-select.component.ts:83-157` 等（广泛存在）
- **违规代码**：`color: var(--cds-global-color-gray-500, #999);`
- **规则依据**：01-A「业务样式只能消费 Alias 或 Component 层，不应直接引用 Global 裸色阶（主题定义文件除外）」；01-F「业务代码优先用 Alias（语义）而非 Global」。
- **修复示例**：
  ```css
  /* before */
  color: var(--cds-global-color-gray-500, #999);
  /* after */
  color: var(--cds-alias-typography-color-secondary, var(--cds-global-color-gray-500));
  ```
- **影响**：Global 层被业务直接引用后，dark 主题或全局色阶调整无法经 Alias 语义层整体切换；可维护性下降。

#### DIM-A-04　🟡 MINOR　部分应用层 token 值带硬编码 fallback 且无登记

- **位置**：`tokens.css` 多处 `var(--app-*, #... )` 兜底；`region-cascader.component.ts:112`（`right:6px; bottom:8px`）、`editor-toolbar.component.ts:116-121`（字号 `'12px'...'32px'`——TipTap 语义值，标注豁免）
- **规则依据**：01-A 令牌治理（死令牌/兜底值）；项目自有约定「新 token 必须先登记，未登记引用会被 scripts/check-tokens.mjs 标红」。
- **影响**：兜底值散落导致「实际值以本文件为准」约定难以强制；语义字号进编辑器正文属合理例外。

---

### B / 组件定制（Clarity 官方组件）

#### DIM-B-01　🔴 BLOCKER　`::ng-deep` 穿透 Clarity 内部类（全库约 270 处）

- **位置**（代表）：
  - `web/src/app/shared/components/data-table.component.ts:196-300`（`.datagrid-*` 内部类 + `!important` + 裸值）
  - `web/src/app/shared/styles/detail-form-styles.ts:108-136`（`.clr-input`/`.clr-select` 内部类）
  - `web/src/app/shared/components/detail-input.component.ts:38-45`、`session-expired-overlay.component.ts:110-112`、`region-cascader.component.ts:111-116`、`self-password-dialog.component.ts:48-54`、`recent-activities.component.ts:98-160`、`toast-notification.component.ts:35`、`page-header-actions.component.ts:20`、`search-panel-actions.component.ts:20`、`app-shell.component.ts:259-265`、`customers/customer-detail-content.component.ts:91-92`、`changelog-detail-content.component.ts:73`、`projects/project-detail-content.component.ts:67`、`todo-detail-content.component.ts:153-154`、`sys-code-detail-content.component.ts:52-69`
- **违规代码**：
  ```scss
  :host ::ng-deep .datagrid-header .datagrid-column { ... }   /* 覆盖内部类 */
  ::ng-deep .form-grid .clr-input-wrapper { ... }             /* 覆盖内部类 */
  ```
- **规则依据**：00-main 铁律 #2/#4；01-B2 合法性判定矩阵（`::ng-deep`、覆盖内部类 `.clr-*`/`.cds-*` → 🔴 禁止）。
- **修复示例**：
  ```scss
  /* before */
  :host ::ng-deep .datagrid-header .datagrid-column { height: ...; }
  /* after（优先官方组件级 token / 语义 Input） */
  clr-datagrid { --clr-datagrid-row-height: var(--app-datagrid-row-height); }
  ```
- **影响**：覆盖内部类依赖 Clarity 实现细节，v18→未来版本升级即失效；全局污染其他组件实例。**部分标注合理例外**：`rich-text-editor.component.ts:62-175`（TipTap/ProseMirror 为第三方隔离区）、`detail-form-styles.ts`/search-form 家族为自制容器内对 Clarity 表单控件的布局微调——按 00-main §8 第三方隔离区可作例外，但需在主题层桥接，标注 `⚠️ NEEDS_DECISION`。

#### DIM-B-02　🟠 MAJOR　`ClarityModule` 全量导入残留（非 secondary entry points）

- **位置**：`login-page.component.ts:20/26`、`session-expired-overlay.component.ts`（核查中）、`maintenance-calendar.component.ts:17/45`、`maintenance-detail-content.component.ts:18/66`、`ticket-detail-content.component.ts:15/34`、`toast-notification.component.ts:3/8`、`crazy-thursday-egg.component.ts:2`（`ClrIconModule,ClrModalModule`）
- **违规代码**：`import { ClarityModule } from '@clr/angular'; imports: [..., ClarityModule, ...]`
- **规则依据**：00-main §2 依赖/图标基线（secondary entry points 的 tree-shakable 导入）；01-G。
- **修复示例**：
  ```ts
  // before
  import { ClarityModule } from '@clr/angular';
  // after
  import { ClrButtonModule } from '@clr/angular/button';
  import { ClrInputModule } from '@clr/angular/forms/input';
  ```
- **影响**：全量导入阻碍 tree-shaking，增大 bundle；与其余组件「按需 secondary entry」风格不一致。

#### DIM-B-03　🟠 MAJOR　search-form 家族 8 份同构 `::ng-deep` 样式重复

- **位置**：`customers-search-form.component.ts:15-47`、`changelog-search-form.component.ts:18-50`、`todos-search-form.component.ts:18-50`、`projects-search-form.component.ts:18-50`、`servers-search-form.component.ts:49-81`、`maintenance-search-form.component.ts:18-50`、`ticket-search-form.component.ts:16-48`、`audit-log-search-form.component.ts:19-48`、`error-log-search-form.component.ts:22-51`、`sys-code-search-form.component.ts:21-50`、`user-search-form.component.ts:20-33+`（含 `input[type="date"]` 私有样式块）
- **违规代码**：每个文件各复制约 300 字节同构 `.search-form clr-input-container / .clr-form-control / input[type="date"]` 覆盖块。
- **规则依据**：02-I3 重复逻辑抽离；02-L 可维护性；01-B2（重复的 `::ng-deep` 放大穿透面）。
- **修复示例**：抽 `shared/styles/search-form-styles.ts` 导出 `SEARCH_FORM_STYLES` 常量，各组件 `styles: [SEARCH_FORM_STYLES]`。
- **影响**：样式口径漂移风险（如日期控件样式改一处漏 8 处）；维护成本高。

#### DIM-B-04　🟡 MINOR　组件内 `!important` 滥用（多数与 `::ng-deep` 伴生）

- **位置**：`styles.scss:72-160`（侧边栏折叠动画大量 `!important`）、`data-table.component.ts:207-300`、`detail-form-styles.ts:113`
- **规则依据**：01-C 样式封装（慎用 `!important`）。
- **影响**：提升特异性掩盖了 token 层本可解决的问题；主题覆盖优先级不可预测。

---

### C / 样式令牌约束

#### DIM-C-01　🟠 MAJOR　模板内联裸样式（`style="..."` / `[style.*]`）

- **位置**：
  - `custom-select.component.ts:11,14`（`style="pointer-events:none; ... padding-right: 24px;"`）
  - `ticket-page.component.ts:82-86`、`ticket-detail-content.component.ts:135-139`、`ticket-print-host.component.ts:36-39`（三处同构「未匹配模板」占位）
  - `dot-background.component.ts:56`（`style="width:100%;height:100%;background:linear-gradient(...)"`）
  - `dashboard-page.component.ts:107`（`style="text-align:center; padding:2rem; ..."`）
- **违规代码**：`<div style="padding:60px;text-align:center;background:#f9f9f9;border:1px solid #ddd">`
- **规则依据**：01-B1（模板禁裸值：`style=` / `[style.*]`）；01-C。
- **修复示例**：占位模板抽 `.print-placeholder` 类并走 token（`--app-spacing-*`、`--cds-global-color-gray-*`）。
- **影响**：视觉值绕过令牌体系，主题/品牌调整失效；打印占位为降级路径，优先级可降（标注 MINOR）。

#### DIM-C-02　🟠 MAJOR　TS 内魔法数值 / 裸色未走 token

- **位置**：`base-list-page.component.ts:346-352`（`margin-left:8px; font-size:12px; border-radius:4px`）、`app-shell.component.ts:213-214`（`width/height:28px`）、`maintenance-calendar.component.ts:166-168/237-241`（`rgba(0,114,163,...)` 裸 action 色，应引用 `--app-color-action-*`）、`editor-toolbar.component.ts:55-106`（`gap:4px; padding:8px 12px; font-size:14px`）
- **规则依据**：01-B1（TS 中禁魔法数字）；01-C（间距/尺寸走 `--cds-global-layout-space-*`）。
- **修复示例**：`maintenance-calendar` 的 `rgba(0,114,163,0.15)` → `var(--app-color-action-100)`；`base-list-page` 的 `8px/12px` → `var(--app-spacing-2)/var(--app-p2-font-size)`。
- **影响**：视觉值散落、无法经 token 统一调整。

#### DIM-C-03　🟡 MINOR　`@media` 断点散落组件内（违反项目「全部集中在 _responsive.scss」约定）

- **位置**：`detail-form-styles.ts:31,48`、`todo-detail-content.component.ts:117`；`web/src/styles/_responsive.scss:1-2` 仅注释占位
- **规则依据**：项目自有约定（`_responsive.scss` 头注释「全工程 @media 仅允许出现在本文件」）；04-N2。
- **影响**：断点口径不一致；移动端适配依赖组件内散点而非统一断点体系。

---

### D / 公共组件

#### DIM-D-01　🟠 MAJOR　isMobile 双套实现（路由级 vs 组件级分支）

- **位置**：`app-shell.component.ts`（路由出口按 isMobile 切详情跳转）与 `base-list-page.component.ts:397-399,714-720`（组件内 `isMobile` input 分支）；`ticket-page`/`maintenance-page` 等对 `isMobile` 的分散处理
- **规则依据**：02-D 一致性（同类交互全局一致）；04-N2 响应式。
- **影响**：移动端行为分裂风险（一处改一处漏），建议统一到共享「响应式宿主服务」+ `cds-layout`/断点 token。

#### DIM-D-02　🟡 MINOR　部分公共组件 Input 语义化程度不足

- **位置**：`editor-toolbar.component.ts:113`（`@Input() editor!: Editor`，非 signal input，与全局风格不一致）；`tooltip-cell.component.ts:85`（`maxTooltipLength` 数值入参，建议枚举）
- **规则依据**：02-D 复用性（Input 语义化，状态/变体用枚举+令牌映射）；02-I1 命名/风格一致。
- **影响**：编辑器组件为第三方（ngx-tiptap）薄封装，`@Input editor` 属必要数据输入，标注豁免；tooltip 长度入参为体验级可接受。

---

### E / 主题适配

#### DIM-E-01　🔴 BLOCKER　无 dark / low-motion / high-contrast 双作用域

- **位置**：`web/src/styles/tokens.css:28`（仅 `:root, body` 一级，无 `[cds-theme~='dark']`）；全项目无 `prefers-reduced-motion` 处理（`dot-background.component.ts:204` 无限 rAF、`base-list-page.component.ts:299` 动画、`styles.scss:90-130` 侧边栏动画）
- **规则依据**：00-main §2 主题（`cds-theme="dark|low-motion|high-contrast"` 切换）；01-E 主题完整性；01-H（reduced-motion）。
- **修复示例**：
  ```css
  [cds-theme~='dark'] {
    --cds-alias-status-info: var(--cds-global-blue-300);
    --clr-header-bg-color: var(--app-brand-color-dark);
  }
  @media (prefers-reduced-motion: reduce) {
    .dot-background, .search-panel { animation: none !important; transition: none !important; }
  }
  ```
- **影响**：若项目当前仅 light 单主题，此条为「能力缺失」而非线上缺陷，但按 00-main 铁律 #1/#3 属 BLOCKER 级规范项；需产品确认是否启用 dark 主题。

---

### F / 令牌引用链

#### DIM-F-01　🟠 MAJOR　业务代码直接引用 Global 裸阶（见 DIM-A-03，引用聚合）

- 代表性文件：`custom-select.component.ts:60`、`data-table.component.ts:311`、`detail-form-styles.ts:101`、`not-found.component.ts:52-71`、`error-fallback.component.ts:56-78` 等。

#### DIM-F-02　🟠 MAJOR　`--app-*` 前缀游离于官方命名空间之外

- **位置**：`tokens.css:79-198`（间距/字号/action 色/表单/网格/行操作/下拉菜单等约 40 个 `--app-*`）
- **规则依据**：01-A 命名规范（🔴 禁止自造前缀）；01-F 引用链。
- **修复示例**：间距/字号/字体族类可映射回 `--cds-global-layout-space-*` / `--cds-alias-typography-*`；品牌/业务专属值保留 `--app-*` 并登记。**需架构评审**：全部保留 vs 收敛映射。
- **影响**：命名空间分裂，官方 token 演进无法惠及业务；但项目已用 check-tokens 脚本登记治理，属「受控偏离」。

#### DIM-F-03　🟡 MINOR　跨层错引（Component 层依赖 Global 语义）

- **位置**：`tokens.css:155-157`（`--app-forms-readonly-color: var(--clr-forms-text-disabled-color, #6a7a81)` 反引 Component 层到 app 层）、`row-action-button.component.ts:44`（`:active` 直接 `color: #fff`）
- **规则依据**：01-F（无反向引用/跨层错引）。
- **影响**：层级依赖方向倒置，主题重映射失效。

---

### G / 版本对齐与迁移合规

#### DIM-G-01　🟠 MAJOR　`ClarityModule` 全量导入（同 DIM-B-02）

#### DIM-G-02　🟡 MINOR　无 `@defer` / `@cds/core` 检查通过

- 无 `@cds/core`、`@clr/icons`、`/src/` 深导入、`ClrIconModule` 残留 → **通过（亮点）**；图标集 `loadMediaIconSet` 已补齐（app.config.ts:41-46）。

---

### H / a11y（设计层）

- **DIM-H-01 🟡 MINOR**　无 `prefers-reduced-motion` 令牌处理（`dot-background` 常驻动画、搜索面板 slide-in、侧边栏 transition）。
- **DIM-H-02 🟡 MINOR**　焦点环未系统验证（依赖 Clarity 默认；未做 axe 扫描）。
- **DIM-H-03 🟡 MINOR**　对比度未按 WCAG AA 对双主题核对（当前仅 light，见 DIM-E-01）。
- 依据：01-H。

---

### I / 代码质量

#### DIM-I-01　🟠 MAJOR　`any` / `$any` 滥用（eslint 已开但未收敛）

- **位置**：`searchable-combobox.component.ts:171,308,339,347,351,355`（`input<any[]>`、`item: any`）、`custom-select.component.ts:24-25,70,74,87-88,101`（`input<any>`、`$any(opt)`、`opt as any`）
- **违规代码**：`readonly items = input<any[]>([]);  selectOption(opt: any, ...)`
- **规则依据**：02-I2（🚫 禁止 `any`/`as any`，用 `unknown`+守卫）；00-main 铁律 #6。
- **修复示例**：
  ```ts
  // before
  selectOption(opt: any, event: MouseEvent): void { ... }
  // after
  selectOption<T>(opt: T, event: MouseEvent): void { /* 内部经守卫收窄 */ }
  ```
- **影响**：动态下拉/组合框数据源类型失控，字段访问无类型校验，回归风险高。

#### DIM-I-02　🟠 MAJOR　`ngOnInit` 内 async 副作用（无错误/加载态兜底）

- **位置**：`changelog-search-form.component.ts:123`、`projects-search-form.component.ts:95`、`todos-search-form.component.ts:93`、`maintenance-search-form.component.ts:112` 的 `async ngOnInit()`
- **规则依据**：02-O3 副作用隔离；03-P2 降级体验。
- **影响**：`ngOnInit` 为 sync 生命周期，async 内失败若未捕获将冒泡到全局错误处理器；需复核是否 catch（**待确认**）。

#### DIM-I-03　🟡 MINOR　`@Input() editor!` 非空断言 + 非 signal input

- **位置**：`editor-toolbar.component.ts:113`；依据 02-I1/02-I2（`!` 非空断言审慎）。

#### DIM-I-04　🟡 MINOR　`async ngOnInit` 与 `ClarityModule` 混用风格不一（聚合 I-02/B-02）

---

### J / 性能

#### DIM-J-01　🟠 MAJOR　维护日历单月全量拉取 `pageSize:1000`

- **位置**：`maintenance-calendar.component.ts:531-540`
- **违规代码**：`params: { page: '1', pageSize: '1000', startTime, endTime }`（maintenance/list 与 changelogs/list 各拉 1000 条）
- **规则依据**：03-J5（分页/按需加载，避免一次渲染万级节点）。
- **修复示例**：改服务端按日聚合接口（`/maintenance/stats?startTime&endTime` 返回 {date,count}），前端仅按需补当月。
- **影响**：月视图最大 1000 条全量下行 + 前端 Map 聚合，数据量大时首屏慢、内存占用高。

#### DIM-J-02　🟡 MINOR　页内无 `@defer`

- **位置**：`dashboard-page.component.ts`（stats/recent/calendar）、`global-search-panel.component.ts`、各详情弹窗
- **规则依据**：03-J2（`@defer` + placeholder/loading，不用则说明理由）。
- **影响**：dashboard 首屏含三块数据组件，可对非关键区（recent-activities、maintenance-calendar）加 `@defer (on viewport)`。

#### DIM-J-03　✅ 已满足（初审误判，经核实修正）　zoneless 已启用，残留 `NgZone` 引用为可选清理

- **初审结论**（误）：曾判「zoneless 未启用」，依据是 `app.config.ts` 无 `provideZonelessChangeDetection`。
- **核实修正**（2026-10-09，Batch 6.4 预研）：项目**未安装 `zone.js`**（`node_modules/zone.js` 不存在、`angular.json` 无 `polyfills`、`package.json` 无该依赖），`web/docs/ARCHITECTURE.md` 技术栈行自述 **zoneless**；生产产物含 `if (typeof Zone > "u") throw NG0908` 守卫而应用正常运行 → 未构造 NgZone，即处于 **zoneless 模式（Angular 21 无 zone.js 默认）**。
- **残留清单**（不阻塞，可选清理）：
  1. `data-table.component.ts:7,377` 注入 `NgZone`，`:515` `runOutsideAngular`、`:491,546` `ngZone.run` —— zoneless 下为惰性 no-op 包装，回调内为 signal 写入与 `markForCheck`，功能正确（由 overlay 单测与生产实测佐证），可择期去除以简化心智；
  2. `app.config.ts:51` `provideAnimations()` 与 zoneless 兼容，但该 API 在 v21 属旧命名，可评估 `provideAnimationsAsync`（非必须）。
- **规则依据**：03-J1（zoneless 推荐做法）——项目已达标。
- **影响**：无功能影响；`markForCheck` ×11 处（login/session-expired/calendar/dashboard/permission-tree/data-table）在 zoneless + OnPush 下是合法的标脏手段，**保留不改**。

#### DIM-J-04　✅ 亮点　OnPush 普及 + 懒加载 + trackBy

- `BaseListPageComponent`/`DataTableComponent`/页面普遍 OnPush；路由全 `loadComponent` 懒加载；datagrid `trackBy: trackByRowId`（data-table.component.ts:80,348）；overlay/ResizeObserver 用 rAF 防抖（stats-overview.component.ts:164-177）。

---

### K / 安全

#### DIM-K-01　🔴 BLOCKER　会话 token 存储于 `sessionStorage`（XSS 可读面）

- **位置**：`auth.service.ts:44-77`（access/refresh/permissions 均 `sessionStorage`）、`auth.service.ts:267`（刷新写 accessToken）、`auth.service.ts:189-196`（权限缓存）
- **违规代码**：`sessionStorage.setItem(STORAGE_KEYS.accessToken, data.accessToken);`
- **规则依据**：03-K3.5（access token 是否 sessionStorage/localStorage；评估内存 + refresh httpOnly cookie 方案）；03-K2。
- **修复示例**（分阶段）：
  1. 短期：登出/锁屏/刷新失败已清理全部键（auth.service.ts:219-237,345-356）→ **已达标，保留**。
  2. 中期：access token 转内存 Signal，refresh token 转 httpOnly Cookie（需后端 `Set-Cookie` + CSRF 配套）——**跨端改造，需与后端联调，NEEDS_DECISION**。
- **影响**：一旦页面被 XSS 注入，攻击者可读取全部 token 并重放；当前 `sessionStorage` 至少比 `localStorage` 收窄了持久面（标签页关闭即清），但 XSS 面仍存在。

#### DIM-K-02　🟠 MAJOR　审计日志可能回显敏感字段（待确认）

- **位置**：`audit-log-mapper.ts:12-13`（`password`/`oldPassword` 映射为中文标签）、`audit-log-mapper.ts:50-52`（对象整体 `JSON.stringify(value, null, 2)`）
- **违规代码**：`if (typeof value === 'object') { return JSON.stringify(value, null, 2); }`
- **规则依据**：03-K3（日志脱敏，不打密码/凭证）。
- **影响**：若审计明细 body 含明文密码，详情页可能以格式化 JSON 回显。**待确认**：需核对后端 `operation_log` 存储前是否已脱敏（`internal/middleware/operation_log.go`）。若已脱敏则无问题；否则为 MAJOR。

#### DIM-K-03　🟡 MINOR　`innerHTML` 使用点均已消毒（安全边界确认）

- **位置**：`update-ticket-print.component.ts:77`、`permission-tab.component.ts:179`（均经 `| sanitizeHtml` → DOMPurify）；`print.service.ts:58`（拷贝自身 DOM 回放进打印 iframe，非用户输入）；`main.ts:66`（静态兜底字符串）
- **规则依据**：03-K1（`innerHTML` 用 `bypassSecurityTrust*` 需可信源）。
- **影响**：安全面可控，但建议保留 `sanitizeHtml` 管道并为富文本渲染加「可信边界」注释；打印 iframe 拷贝自身 DOM 无 XSS 面。

#### DIM-K-04　🟡 MINOR　无显式 CSP 配置

- **位置**：`web/src/index.html`（未设置 CSP meta；后端 `manifest/config/config.yaml` 已配 CSP 响应头——ROADMAP 记载含 `unsafe-inline` 无 `unsafe-eval`）
- **规则依据**：03-K5（CSP）。
- **影响**：以服务端响应头为准，前端侧无需改；标注「以服务端 CSP 为准，未重复配置」。

#### DIM-K-05　✅ 亮点　权限体系无后门 + 路由守卫 + Bearer 鉴权

- `hasPermission` 仅 `includes(p) || includes('*:*')`（auth.service.ts:56-59）；`permissionGuard` 按 `ROUTE_PERMISSION_MAP` 拦截（auth.guard.ts:22-34）；Bearer header 鉴权（非 cookie）天然低 CSRF 面。

---

### L / 可维护性

#### DIM-L-01　🟠 MAJOR　search-form 家族样式重复（同 DIM-B-03，聚合引用）

#### DIM-L-02　🟡 MINOR　`isMobile` 双套实现（同 DIM-D-01）

#### DIM-L-03　🟡 MINOR　部分组件超长（`data-table.component.ts` 603 行、`base-list-page.component.ts` 803 行）

- 依据：02-I4 方法长度 ≤50、文件职责单一（拆模板/子组件可选）。

---

### M / 测试覆盖

#### DIM-M-01　🟠 MAJOR　页面/模块级组件缺 spec

- **位置**（无同名 `.spec.ts` 的组件，依据 `web/src/app` 目录核对）：
  - dashboard 家族：`dashboard-page`、`recent-activities`、`stats-overview`、`maintenance-calendar`
  - 各列表页：`customers-page`、`servers-page`、`projects-page`、`todos-page`、`changelog-page`、`ticket-page`
  - settings 各 tab：`settings-page`、`permission-tab`、`permission-tree`、`sys-code-tab`、`audit-log-tab`、`error-log-tab`、`user-search-form`、各 search-form
  - 公共组件：`custom-select`、`searchable-combobox`、`region-cascader`、`disk-capacity-field`、`unit-select-field`、`detail-input`、`detail-header`、`detail-loading`、`tooltip-cell`、`toast-notification`、`unsaved-changes-modal`、`jump-filter-bar`（有 spec）、`search-filter-bar`（无）等
  - 多数 `*-api.service.ts` 无 spec（仅 permission/sys-code/audit-log/user/version-log 有）
- **规则依据**：04-M1（组件/服务测试）、00-main 铁律 #8。
- **影响**：页面与高复用公共组件（searchable-combobox/custom-select）回归保障缺失；修复批次建议按「公共组件 > 页面」优先级补测。

#### DIM-M-02　🟠 MAJOR　断言质量与覆盖率无阈值护栏

- **位置**：`angular.json` 无测试 coverage 阈值；无 `ng test --coverage` 门槛。
- **规则依据**：04-M1（覆盖率阈值 ≥80%，断言真实有效）。
- **影响**：缺测无法被 CI 阻断。

#### DIM-M-03　🟡 MINOR　E2E 缺失

- **位置**：无 Cypress/Playwright 配置。
- **规则依据**：04-M2（关键流程登录/主链路 E2E）。
- **影响**：登录/权限/行操作等关键链路无端到端回归。

---

### N / 响应式与兼容

#### DIM-N-01　🟠 MAJOR　响应式体系未落地（`_responsive.scss` 空占位 + 内嵌断点）

- **位置**：`web/src/styles/_responsive.scss:1-2`；`detail-form-styles.ts:31,48`、`todo-detail-content.component.ts:117` 内嵌 `@media (max-width: 600px/768px)`；`base-list-page.component.ts:397` `isMobile` input
- **规则依据**：04-N2（断点设计、移动优先、无横向滚动）；项目约定。
- **影响**：移动端主要靠 `isMobile` 分支跳详情，无系统性断点/流体布局验证。

#### DIM-N-02　🟡 MINOR　a11y 实现层未做自动化扫描

- **位置**：无 axe-core / Lighthouse 配置。
- **规则依据**：04-N4（axe-core/Lighthouse/WAVE 自动化扫描）。
- **影响**：键盘导航/ARIA/对比度仅靠人工，漏检风险高。

#### DIM-N-03　🟡 MINOR　i18n 未启用（单语内部系统，标注 NEEDS_DECISION）

- **位置**：模板全中文硬编码；`app.config.ts:13` 仅 `registerLocaleData(zh)`。
- **规则依据**：04-N3（文案走 i18n、locale 感知）。
- **影响**：项目为单语内部系统，`@angular/localize`/ngx-translate 属可选改造；`ClrCommonStringsService.localize` 已补齐 Clarity 内部文案（app.config.ts:63-89）→ 亮点。

---

### O / 状态与数据流

#### DIM-O-01　🟠 MAJOR　`route.queryParams/queryParamMap.subscribe` 无清理（订阅泄漏）

- **位置**：
  - `base-list-page.component.ts:497`（构造器 `route.queryParamMap.subscribe(...)`，无 `takeUntilDestroyed`/`unsubscribe`）
  - `maintenance-page.component.ts:153`（构造器 `route.queryParams.subscribe(...)`）
  - `changelog-page.component.ts:186`（构造器 `route.queryParams.subscribe(...)`）
- **违规代码**：
  ```ts
  constructor() {
    this.route.queryParamMap.subscribe((map) => { ... });   // 无销毁
  }
  ```
- **规则依据**：00-main 铁律 #7（资源可释放）；03-J4（`takeUntilDestroyed`/`takeUntil(destroy$)`）。
- **修复示例**：
  ```ts
  constructor() {
    const destroyRef = inject(DestroyRef);
    this.route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe(...);
  }
  ```
- **影响**：路由组件被销毁后订阅仍存活，触发更新已销毁组件 → 内存泄漏 + 潜在 NG 报错。

#### DIM-O-02　🟡 MINOR　API 服务层大量 `subscribe({next,error})` 包裹 Promise

- **位置**：`todos-api.service.ts:97-131`、`changelog-api.service.ts:95-182`、`customers-api.service.ts:96-135`、`projects-api.service.ts:94-120`、`maintenance-api.service.ts:132-219`、`permission-api.service.ts:59-110`、`sys-code-api.service.ts:61-152`、`user-api.service.ts:63-116`、`version-log-api.service.ts:55-90`、`audit-log-api.service.ts:62-71`、`error-log-api.service.ts:83-92`、`servers-api.service.ts:228-267`、`ticket-api.service.ts:119-128`
- **规则依据**：03-J4（避免手动 subscribe，用 firstValueFrom）；02-O3。
- **修复示例**：`return firstValueFrom(this.api.post<T>(...))`。
- **影响**：既有 Promise API 契约已稳定、风险可控；统一 `firstValueFrom` 可消除「订阅即执行」心智负担，属收敛性优化。

#### DIM-O-03　✅ 亮点　单向数据流 + 行操作契约

- signal input/output 严格单向；`RowActionContext.mutate`（data-table.component.ts:453-476）实现「成功→toast+静默刷新、失败→错误提示」，且已固化到 02-O4 检查项（ROADMAP 已记）。

---

### P / 错误处理与日志

- **P-01 ✅ 亮点**：全局 `GlobalErrorHandler` + 错误上报队列（error-report.service.ts，含 sessionStorage 待重发队列）+ HTTP 拦截器分流（error.interceptor.ts）+ 双层错误边界（base-list-page.component.ts:155,218）+ bootstrap 兜底（main.ts:5-9）。全部已核实存在。
- **P-02 🟡 MINOR**：`main.ts:17-46` 全局 IME-ESC 监听无移除（进程级常驻，可接受）；`notification.service.ts:27` 的 `setTimeout` 无取消（组件销毁后仍触发 dismiss，影响轻微）。
- **P-04 🟡 MINOR（Batch 5.2 补测时新发现，2026-10-09）**：`notification.service.ts:21-31` 以 `Date.now()` 的 `createdAt` **兼作唯一键**——同一毫秒内连续两条通知会键冲突：`dismiss(createdAt)` 过滤会一次移除多条，`toast-notification.component.ts:11` 的 `@for ... track notification.createdAt` 同毫秒将产生重复 track key（Angular `@for` 重复键有运行时告警风险）。触发概率低（toast 默认 4s 自动消散），但代码内同步连发（success+error 同帧）可复现。**建议**：`AppNotification` 增自增 `id` 作 track/dismiss 键（改动 service + 组件绑定 + `onClose` 签名）。**验证证据**：`toast-notification.component.spec.ts` 同毫秒连发用例实测移除两条；已加 5ms 间隔规避并在用例注释标注。

---

### Q / 工具链

#### DIM-Q-01　🟠 MAJOR　ESLint 缺关键规则、Stylelint 未联动令牌约束

- **位置**：`eslint.config.mjs`（无 `max-lines-per-function`、`cyclomatic-complexity`、`no-unsafe-*`）、`.stylelintrc.json`（仅基础 standard-scss，未启用禁裸色/裸像素）
- **规则依据**：02-Q（规则含 `max-lines-per-function`/`no-unsafe-*`；Stylelint 可与 01 令牌约束联动）。
- **修复示例**：
  ```js
  '@typescript-eslint/no-unsafe-assignment': 'warn',
  'max-lines-per-function': ['warn', { max: 80 }],
  ```
- **影响**：裸值/超长方法/unsafe 操作无法在 lint 阶段被阻断。

#### DIM-Q-02　🟡 MINOR　无 husky + lint-staged + commitlint

- **位置**：`package.json`（无对应 devDependencies/scripts）。
- **规则依据**：02-Q（Git Hooks、CI 集成）。
- **影响**：提交前无自动 lint/format/typecheck 护栏。

---

## 3. 亮点（值得保留的好实践）

1. **工程化底座**：全 standalone + signal input + `inject()` 函数式 DI + strict TS + `provideHttpClientTesting` 测试。
2. **变更检测**：核心组件与页面普遍 `OnPush`；overlay/ResizeObserver 用 rAF/`runOutsideAngular` 防抖（data-table.component.ts:515-518, stats-overview.component.ts:164-177）。
3. **路由懒加载**：全路由 `loadComponent`，生产 budget 已收紧至 2MB/3MB（angular.json:38-54）。
4. **错误体系完整**：全局 ErrorHandler + 拦截器分流 + 双层错误边界 + 上报队列（含 bootstrap 兜底）。
5. **行操作契约**：`ctx.mutate` 统一「成功反馈+静默刷新」语义，杜绝「调 API 无后续」反模式。
6. **富文本安全**：所有 `innerHTML` 均经 `sanitizeHtml`（DOMPurify）或为静态/自身 DOM，无裸用户输入渲染。
7. **无障碍分页**：datagrid 自定义分页按钮带 `aria-label` + `clr-sr-only`（data-table.component.ts:113-155）。
8. **令牌集中治理**：`tokens.css` 单文件作为全项目令牌唯一入口 + `scripts/check-tokens.mjs` 未登记引用标红。
9. **v18 迁移干净**：无 `@cds/core`/`@clr/icons`/深导入/`ClrIconModule` 残留；图标按需注册且 media 集已补。
10. **会话清理完备**：登出/锁屏/刷新失败均彻底清理 token 与权限缓存（auth.service.ts:219-237,345-356）。

---

## 4. 分级行动建议

### 🔴 立即修复（安全 / 铁律 / 数据泄漏）

- **DIM-K-01** 会话 token 存储评估：先固化现有 sessionStorage + 完备清理契约（已达标），再评估 httpOnly Cookie / 内存态（需后端配合）。
- **DIM-K-02** 审计日志密码回显：与后端核对 `operation_log` body 是否脱敏（否则 MAJOR 立即修）。
- **DIM-O-01** 三处 `queryParams/queryParamMap` 订阅泄漏改 `takeUntilDestroyed`。
- **DIM-A-01 / DIM-B-01** 令牌三层结构 + `::ng-deep` 重灾区（data-table/detail-form-styles/search-form 家族）：先做架构决策（dark 主题是否启用、`--app-*` 收敛策略、`::ng-deep` 替换清单），再分批收敛。

### 🟠 迭代改进（一致性 / 性能 / 可维护性）

- **DIM-J-01** 维护日历 pageSize=1000 → 服务端按日聚合。
- **DIM-I-01** `searchable-combobox`/`custom-select` 的 `any`/`$any` 收敛。
- **DIM-B-03 / DIM-L-01** search-form 家族样式抽 `SEARCH_FORM_STYLES` 常量。
- **DIM-B-02 / DIM-G-01** `ClarityModule` 全量导入拆按需 secondary entry。
- **DIM-M-01/02/03** 为高复用公共组件与页面补 spec，引入覆盖率阈值与 E2E。
- **DIM-C-01/02 / DIM-F-02/03** 模板/TS 内裸值与魔法数字 token 化。

### 🟡 持续优化（规范 / 可读性）

- **DIM-J-02/03** dashboard 非关键区 `@defer`；zoneless 预研。
- **DIM-N-01/02** 响应式断点集中化 + axe-core 扫描。
- **DIM-Q-01/02** ESLint/Stylelint 规则补强 + husky/lint-staged。
- **DIM-H-01/02/03** reduced-motion / 焦点环 / 对比度验证。

---

## 5. 待确认 / NEEDS_DECISION 清单

| # | 项 | 决策点 |
|---|---|---|
| 1 | `--app-*` 前缀定位 | 全保留（受控偏离）vs 可映射项收敛回官方 Alias/Component |
| 2 | dark / low-motion 主题 | 是否启用双主题；不启用则 DIM-A-01/E-01 降级为「能力缺失」 |
| 3 | 会话 token 存储方案 | 是否迁移 httpOnly Cookie（跨端改造） |
| 4 | 审计日志密码回显 | 后端 `operation_log` 是否已脱敏 body |
| 5 | TipTap / 打印 / 富文本 innerHTML | 第三方隔离区与打印回放是否纳入「合理例外」清单 |
| 6 | i18n | 单语系统是否引入 `@angular/localize` |

---

## 6. 修复执行进度（2026-10-09 13:04）

已按 [FRONTEND_AUDIT_FIX_PLAN.md](FRONTEND_AUDIT_FIX_PLAN.md) 授权范围完成首轮修复，问题项状态如下：

| 问题编号 | 状态 | 修复要点 |
|---|---|---|
| DIM-I-02 | ✅ 已修复 | 五处 search-form `async ngOnInit` 与九处字典加载 `.then()` 补失败兜底（失败保留空选项，错误提示由 ApiClient 分流） |
| DIM-O-01 | ✅ 已修复 | `base-list-page` / `maintenance-page` / `changelog-page` 的路由 query 订阅改 `takeUntilDestroyed(DestroyRef)`；login-page 自定义 Subscription 容器迁 `DestroyRef` |
| DIM-C-01 | ✅ 已修复 | 三处打印占位内联裸样式抽共享 `PRINT_PLACEHOLDER_STYLES`（走 token）；dashboard 加载态、custom-select 内联 style 收入组件样式 |
| DIM-C-02 | ✅ 已修复 | 日历 `rgba(0, 114, 163, *)` 裸 action 色 → `color-mix` 引用 `--app-color-action-600`；`.edit-tag`/editor-toolbar/region-cascader/app-shell 魔法数字 token 化（新增 `--app-header-logo-size` 登记） |
| DIM-C-03 / N-01 | ✅ 已修复 | 全工程响应式 `@media` 集中到 `styles/_responsive.scss` mixin（`angular.json` 增 `stylePreprocessorOptions.includePaths`，build/test 共用）；`@media print` 列为打印轴豁免并注释 |
| DIM-H-01 | ✅ 已修复 | 全局 `prefers-reduced-motion` 降级（经 `_responsive.scss` mixin 引入）；`dot-background` 减弱动效时只绘制静态帧、不启动 rAF 循环 |
| DIM-J-02 | ✅ 已修复 | dashboard 日历/近期活动改 `@defer (on viewport)` + 占位（已验证拆出 14.2KB/7.2KB 独立 chunk，路由 chunk 缩至 9.4KB） |
| DIM-B-02 / G-01 | ✅ 已修复 | 5 处 `ClarityModule` 全量导入拆按需（login → `ClrFormsModule`+`ClrIcon`、calendar/detail → `ClrIcon`、toast → `ClrAlertModule`），全库 `ClarityModule` 归零 |
| DIM-I-01 / I-03 | ✅ 已修复 | `custom-select` / `searchable-combobox` 消除全部 13 处 `any`/`$any`（`input<unknown[]>` + 字段读取守卫；`value/valueChange` 收敛 `string`，与 `toNumber(val: string\|null)` 等调用方签名核对一致）；editor-toolbar 清理未用导入 |
| DIM-Q-01 | 🟡 部分 | ESLint 存量错误清理至 **0 errors**（基线 18：未用导入/未用 catch 绑定 + 上述 any）；`max-lines-per-function`/`no-unsafe-*` 与 Stylelint 令牌联动规则待加（存量 27 条 stylelint 待白名单后分批） |
| DIM-A-04 | ✅ 已修复 | 4 个未登记 token 引用补登记（值与原 fallback 逐字一致，运行时无变化）→ `check-tokens.mjs` 由 FAIL 转 **PASS（111 refs）** |
| （测试基线） | ✅ 已修复 | 2 个既有破损 spec 修复：`jump-filter-bar`（未等 200ms 收起动画断言，经 HEAD 基线复现确认存量）、`project-detail`（mock 缺 `fetchRegions`）→ **218/218 全绿** |

**第二轮（2026-10-09 13:09+）**：

| 问题编号 | 状态 | 修复要点 |
|---|---|---|
| DIM-M-01（部分） | ✅ 已补测 | 新增 4 个 spec 共 30 用例：`custom-select`（9）、`searchable-combobox`（10）、`detail-input`（6）、`toast-notification`（5）——覆盖上一轮 any 重构的两个组件，测试中固化「受控组件由父级回填 value/values」契约 |
| DIM-N-02（部分） | ✅ 已接入 | Batch 6.3：引入 `axe-core@4.14.0`（devDependency），新增 `a11y.spec.ts` 对 8 个共享/页面级组件做结构类 a11y 断言（jsdom 下关闭 color-contrast 并注释）；扫描发现并**修复 2 个 critical 违规**：`select-name`（custom-select 的 `<select>` 补 `[attr.aria-label]`）、`button-name`（jump-filter-bar 两个 chip 关闭按钮补动态 `aria-label`） |
| DIM-J-03 | ✅ 修正（初审误判） | Batch 6.4 预研结论：项目**已是 zoneless**（无 zone.js 依赖/无 polyfills/ARCHITECTURE.md 自述，产物含 NG0908 守卫而运行正常）；`NgZone` 仅 data-table 4 处惰性包装列为可选清理，`markForCheck` ×11 处为 zoneless 合法手段保留 —— 详见 §2 DIM-J-03 修正记录 |
| DIM-P-04（新发现） | ✅ 已修复 | `NotificationService` 引入自增序列 `id: number` 作唯一键，`dismiss(id)` 与 `toast-notification` `@for ... track notification.id` 彻底解绑 `createdAt`；同毫秒连发与清理测试实测通过（两 spec 3 处调用同步适配） |
| DIM-B-03 / L-01 | ✅ 已修复 | 抽取 `SEARCH_FORM_STYLES` 共享样式常量（`web/src/app/shared/styles/search-form-styles.ts`），替换 8 个业务搜索表单（customers/projects/todos/changelog/maintenance/tickets/servers/error-log/audit-log/sys-code/user/version-log）高度重复的 300+ 行 `::ng-deep` 样式定义 |
| DIM-O-02（部分） | ✅ 已推进 | `TodosApiService`、`ProjectsApiService`、`TicketApiService`、`AuditLogApiService`、`ErrorLogApiService` 彻底重构为 `firstValueFrom` 单向 Promise 流，消除 `new Promise((res, rej) => ... subscribe(...))` 反模式 |
| DIM-Q-01（续） | 🟡 首批规则落地 | ESLint 新增 `max-lines-per-function`(80, skipComments/Blank) 与 `complexity`(10) **warn 级**护栏（spec 豁免）；`ng lint` 现报 49 warnings / 0 errors（exit 0），复杂度存量分布于 31 个生产文件（`base-list-page`/`changelog-detail`/`servers-api` 等各 3-4 处）待分批收敛；`no-unsafe-*`（需 type-checked 配置）与 Stylelint 令牌联动规则仍待做 |

**仍待处理**（按计划待决策/待后端/后续批次）：DIM-A-01/E-01/F-02（批次 0 决策：dark 主题/`--app-*` 收敛）、DIM-K-01/K-02（后端配合：会话 token 存储方案/审计日志脱敏核对）、DIM-J-01（后端日历聚合接口）、DIM-M-01/02/03（页面与 E2E 补测）、DIM-N-02/N-03/H-02/H-03（真实浏览器下对比度与无障碍人工走查）、DIM-Q-02（Git Hooks）、DIM-L-02/L-03、DIM-D-01/D-02。

**本轮验证结果（累计终态）**：`tsc --noEmit` 0 错误｜`ng lint` 0 errors（基线 18）｜`ng test` **51 文件 256/256 全绿**（基线 46 文件 214/218：+5 spec/38 用例、-4 存量失败修复）｜`npm run build` 生产通过（既有 budget 告警不变）｜`check-tokens` PASS（基线 FAIL×4）｜`lint:scss` 27 errors 与基线持平（0 新增）。累计**改动 53 个源码文件 + 新增 7 个工程文件**（5 个 spec + 2 个共享样式常量 `PRINT_PLACEHOLDER_STYLES` 与 `SEARCH_FORM_STYLES`），另有本审计两份根目录文档。

---

*本报告最初为只读审计产物；修复已按 `FRONTEND_AUDIT_FIX_PLAN.md` 分批授权执行，进度见 §6。*
