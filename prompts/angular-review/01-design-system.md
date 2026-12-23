# 01-设计系统（Clarity 令牌 / 主题 / 组件 / 样式 / 公共组件）

> **所属**：`00-main` 调度域之一　**维度**：A B C D E F G H
> **基线版本**：**Clarity v18 GA + Angular ≥ 21**（所有 API、令牌、迁移核对项均以此版本为准）。
> **权威参照源（本地 skill）**：`clarity-angular` skill 随 `@clr/angular` 安装包一同发布，与本项目的实际 Clarity 版本严格一致 —— `web/node_modules/@clr/angular/ai/skills/clarity-angular/SKILL.md` + `references/clr-*.md`（逐组件用法/API）；`web/node_modules/@clr/ui/STYLES.md`（逐组件 CSS 类与 `--clr-*` 令牌清单）；`web/node_modules/@clr/ui/clr-ui.css`（令牌存在性核对）。审查判定时**优先以本地 skill 为准**，在线文档仅作补充。
> **铁律摘要（本域最高优先级）**：
> 1. 一切视觉表现必须通过设计令牌表达，禁止硬编码裸值。
> 2. 一切 Clarity 组件必须通过其公开的令牌 / API 定制，禁止穿透封装改内部样式。
> 3. 令牌必须遵循 Clarity 官方的分层、命名与作用域规范。
> 4. **（定制官方组件的唯一合法路径）** 允许定制 Clarity 官方组件的视觉表现，但**只能通过覆盖官方为每个组件暴露的「组件级 Design Token」（`--clr-{component}-*`）来实现**；且覆盖值必须引用 Alias / Global 令牌，**绝不允许**：① 直接修改 `node_modules` 内的 Clarity 源码或使用 patch-package / fork；② `::ng-deep` 穿透到组件内部；③ 覆盖 Clarity 内部类名（`.clr-*` / `.cds-*`）；④ 复制官方组件源码改造；⑤ 在覆盖处直接写裸值（`#hex` / `px` 魔数）。**即：可以定制，但「定制」本身也必须由设计令牌定义，不允许任何形式的「直接修改 / 直接写死」。**
>
> 本文件可被单独加载独立工作；与主文档冲突时以主文档铁律为准。

---

## A. 设计令牌定义是否合理、准确、规范

**规则**：令牌是设计的唯一真相源（Single Source of Truth），必须分层、命名规范、语义清晰、可被主题重映射。

- [ ] **三层结构正确**：`Global`（原始值，如色阶、间距刻度）→ `Alias`（语义映射，如 `--cds-alias-status-danger`）→ `Component`（组件级覆盖，如 `--clr-btn-bg-color`、`--clr-accordion-header-background-color`）。业务样式**只能消费 Alias 或 Component 层**，不应直接引用 Global 裸色值（主题定义文件除外）。
- [ ] **命名规范**：
  - Global：`--cds-global-{category}-{role}-{scale}`
  - Alias：`--cds-alias-{role}-{variant}`
  - Component：`--clr-{component}-{property}-{modifier}`
  - 🔴 禁止自造前缀（如 `--app-color-*`、`--my-primary`）绕过官方体系。
- [ ] **令牌存在性（skill 核对法）**：业务代码中出现的 `--cds-global-*` / `--cds-alias-*` / `--clr-*` 名称必须是 `web/node_modules/@clr/ui/clr-ui.css` 中实际存在的令牌；🚫 臆造不存在的令牌名（如虚构 `--cds-global-brand-*`）。核对方式：在 `clr-ui.css` 中 grep 该令牌名，未命中即判违规。
- [ ] **自有命名前缀**：自有组件选择器、CSS 类名、令牌 🚫 使用 `clr-` / `cds-` / `appfx-` 前缀（官方保留命名空间），应使用项目前缀（如 `app-`）。
- [ ] **值与语义准确**：色值、间距、字号、圆角、阴影、动效时长须与 Figma 逐项一致；Alias 在 light/dark 下指向正确的 Global。
- [ ] **主题完整性**：自定义主题必须重映射**全部**相关 alias，否则 dark/light 切换出现裸色「孤岛」。
- [ ] **令牌治理**：无死令牌；公开/内部令牌界限清晰；废弃令牌走 deprecation；具备 `:root` 与 `[cds-theme~='dark']` 双作用域。
- [ ] **令牌粒度**：既不过度令牌化，也不粒度不足（频繁复用的视觉值应升格为令牌）。

**正例**

```scss
// ✅ 业务侧：只消费 Alias / Component 层
.card { background: var(--cds-alias-status-info); }
.btn { padding: var(--cds-global-layout-space-4); }

// ✅ 主题源文件：此处允许定义 Global 裸值
:root { --cds-global-blue-500: #0069d2; }
[cds-theme~='dark'] { --cds-alias-status-info: var(--cds-global-blue-400); }
```

**反例**

```scss
// 🔴 业务样式直接写裸色 / 裸像素
.card { background: #0069d2; padding: 16px; }

// 🔴 自造前缀绕过官方体系
:root { --app-primary-color: #0069d2; }
```

---

## B. 所有组件是否通过设计令牌约束

> 本节分两部分：**B1 约束「自制组件」**，**B2 规范「定制 Clarity 官方组件」**。两者共同遵守同一条底线——**任何视觉值都必须由设计令牌定义，不存在「可以直接改」的例外。**

### B1. 自制组件：不允许直接定义组件属性

- [ ] **模板中禁裸值**：无 `[style.color]="'#fff'"`、`[style.width.px]="120"`、`style="..."` 等硬编码，应通过令牌绑定的 class 或组件级令牌变量传入。
- [ ] **TS 中禁魔法数字**：组件类不出现 `width = 320`、`fontSize = '14px'`，应抽取为令牌引用。
- [ ] **Input API 设计（signal-based）**：自建组件一律采用 Angular signal-based inputs，用 `input()` 接收语义枚举（`'sm'|'md'|'lg'`、`status`），用 `model()` 承接需要双向绑定的状态；在组件内部将语义值映射到设计令牌（class 或组件级令牌变量），**禁止**调用方传裸像素 / 裸色值，**禁止**新代码使用 `@Input()` / `@Output()` 装饰器。
- [ ] **v18 迁移残留**：Angular 项目无 `@cds/core` 依赖、无 `ClrIconModule`（改用 standalone `ClrIcon`）、无 `/src/` 深导入、无 `modal-*` 旧写法。

**正例**

```ts
// ✅ signal-based input / model：语义枚举 + 令牌映射
readonly size = input<'sm' | 'md' | 'lg'>('md');
readonly status = input<'info' | 'success' | 'warning' | 'danger'>('info');
readonly bordered = model(false);

// 内部：语义值 → 令牌 / class（不接受外部裸值）
protected readonly hostClass = computed(() => `card--${this.size()}`);
```

```html
<!-- ✅ 语义 Input + 令牌映射 -->
<clr-button size="sm" status="danger">删除</clr-button>

<!-- ✅ 自定义样式走组件级令牌 -->
<div class="card" style="--clr-card-bg-color: var(--cds-alias-object-container-background)"></div>
```

**反例**

```html
<!-- 🔴 裸值 + 穿透内部类 -->
<div style="color: #fff; width: 120px" class="spinner"></div>
```

```ts
// 🔴 旧式装饰器 Input + 裸值直传
@Input() size = '32px';
@Input() bgColor = '#0069d2';
```

### B2. 定制 Clarity 官方组件：允许定制，但必须通过设计令牌定义 ★核心

**背景**：业务上**不可避免**需要调整官方组件（Button / Accordion / Datagrid / Spinner 等）的尺寸、颜色、间距。**这是允许的**——前提是走 Clarity 官方为**每个组件暴露的组件级 CSS 自定义属性（即组件级 Design Token）**，而**不是**去改源码或内部结构。

**核心规则**：

- [ ] **唯一合法路径——覆盖组件级 Token**：在自己的主题 / 样式作用域内，重写 `--clr-{component}-{property}-{modifier}`（如 `--clr-btn-bg-color`、`--clr-accordion-header-background-color`、`--clr-spinner-default-size`）。这些是 Clarity **官方公开、承诺稳定**的定制入口。**权威清单（本地核对优先）**：`web/node_modules/@clr/ui/STYLES.md` 按组件分节（`# Button`、`# Layout` 等），逐一列出该组件的 CSS 类与 `--clr-*` CSS 自定义属性 —— 这是判定「某个组件 token 是否存在、是否可覆盖」的第一依据；在线组件文档「Styles / CSS Custom Properties」仅作补充（注：个别 token 在源码中被标注 "overrideable but not advertised!"，如 `--clr-btn-appearance-*`，以 STYLES.md / 官方文档清单为准）。
- [ ] **🔴 覆盖值也必须走令牌链**：即便是覆盖官方 token，其值**必须引用 Alias / Global**，禁止在覆盖处写裸值。这是"通过设计令牌定义"的关键——**定制 ≠ 写死**。

```scss
// ✅ 正确：在自有主题文件中，用 Alias 重映射官方组件 token
//    注意：按钮组件 token 前缀是 --clr-btn-*（非 --clr-button-*），
//    主色 alias 是 --cds-alias-primary（非 --cds-alias-status-primary）
.btn { // 作用于官方组件的选择器上下文（Angular clr-button 宿主也带 .btn 类）
  --clr-btn-bg-color: var(--cds-alias-primary);              // ← 引用 alias，非裸值
  --clr-btn-border-color: var(--cds-alias-primary);
  --clr-btn-horizontal-padding: var(--cds-global-layout-space-4);
}

// 🔴 错误：覆盖处直接写裸值 —— 仍属违规（违反铁律 #1、#4）
.btn { --clr-btn-bg-color: #0069d2; }                         // ← 裸值，禁止
```

- [ ] **CDK Overlay 架构定制注意事项（v18 起）**：Clarity v18 中所有 popover 类浮层——包括 **Dropdown、Signpost、Tooltip、Datagrid 列过滤器**等——均改由 **Angular CDK Overlay** 渲染，浮层 DOM 挂载在 `<body>` 下而非父容器内部。因此：
  - 🔴 **禁止假定浮层 DOM 嵌套在父容器内**去写父子选择器 / 后代选择器样式（如 `.my-page .dropdown-menu { ... }`、`:host .clr-popover { ... }`），此类选择器在 CDK Overlay 架构下**永不命中**，属无效样式。
  - ✅ 定制浮层视觉仍走组件级 token 覆盖，或通过 CDK Overlay 官方定制入口（如 overlay panel class / `cdk-overlay-*` 容器样式作用域）实现，且覆盖值同样必须引用 Alias / Global。
  - **Popovers 触发器指令已将 anchor 重命名为 origin**：使用 `clrPopoverOrigin` 替代旧的 `clrPopoverAnchor`；审查中出现 `clrPopoverAnchor` 一律判为 v18 迁移残留。

- [ ] **合法性判定矩阵**（遇到"定制官方组件"代码时逐项核对）：

| 方式 | 是否允许 | 说明 |
|---|---|---|
| 覆盖官方组件级 token（`--clr-{component}-*`） | ✅ **唯一推荐** | 在自有样式作用域内重写，值引用 Alias/Global |
| 通过官方 `@Input()` / signal `input()` API（如 `size`、`status`） | ✅ 允许 | 语义化入参 |
| 改 `node_modules` 内 Clarity 源码 | 🔴 **禁止** | 升级即丢失、不可维护 |
| patch-package / fork Clarity 仓库 | 🔴 **禁止** | 同上，且背离令牌体系 |
| `::ng-deep` / `>>> ` 穿透到组件内部 | 🔴 **禁止** | ViewEncapsulation 穿透，官方不支持 |
| 覆盖 Clarity 内部类名（`.clr-*` / `.cds-*` / `.spinner`） | 🔴 **禁止** | 内部结构属实现细节，版本间会变 |
| 假定浮层在父容器内写父子选择器（CDK Overlay 已挂 `<body>`） | 🔴 **禁止** | 选择器不命中，属无效样式 |
| 复制官方组件源码改造出自有组件 | 🔴 **禁止** | 失去升级能力，属"直接修改" |
| 在覆盖处写裸值（`#hex` / `px` 魔数） | 🔴 **禁止** | 即便走 token 覆盖，值也必须令牌化 |

- [ ] **作用域约束**：覆盖官方 token 时应**限定在自有组件/页面的宿主选择器下**（如 `:host { --clr-btn-bg-color: ... }` 或具名容器），避免全局污染影响其他官方组件实例；确需全局改，应在**主题文件**中统一重映射。
- [ ] **不破坏结构与可访问性**：仅改视觉令牌，**不改 DOM 结构、事件、ARIA**；若官方组件能力不足，应**组合/封装**而非改造（见维度 D）。
- [ ] **版本锁定意识**：所用 `--clr-*` token 名称须与本地 `@clr/ui/STYLES.md` / Clarity v18 官方文档一一核对；升级前 diff token 变更清单，禁止依赖未文档化的内部变量。

**正例（完整合法定制流程）**

```scss
// styles/_theme.scss —— 自有主题文件，全局重映射官方组件 token
:root {
  // 仅覆盖需要的组件级 token，值一律引用 alias/global
  --clr-btn-bg-color: var(--cds-alias-primary);
  --clr-btn-border-color: var(--cds-alias-primary);
  --clr-accordion-header-background-color: var(--cds-alias-object-container-background);
}
[cds-theme~='dark'] {
  --clr-btn-bg-color: var(--cds-alias-primary-tint);
}
```

```html
<!-- 模板照常使用官方组件，无需任何 style/ngStyle 裸值 -->
<clr-button status="primary">保存</clr-button>
<clr-accordion>...</clr-accordion>
```

**反例（各类违规）**

```scss
// 🔴 ① 改 node_modules / patch-package —— 审查报告中列为 BLOCKER
// 🔴 ② ::ng-deep 穿透内部类
:host ::ng-deep .clr-accordion-panel { padding: 20px; }   // 裸像素 + 穿透

// 🔴 ③ 全局覆盖内部类名 + 裸值
.spinner { color: #ff0000; width: 48px !important; }

// 🔴 ④ 覆盖 token 但写裸值（最常见的"伪定制"）
.btn { --clr-btn-bg-color: #0069d2; }

// 🔴 ⑤ 假定浮层在父容器内（v18 已由 CDK Overlay 挂到 <body>，永不命中）
.my-page .dropdown-menu { background: var(--cds-alias-object-container-background); }
```

---

## C. 所有样式是否通过设计令牌约束（不允许直接定义样式）

- [ ] **颜色**：只用 `--cds-alias-*` / `--clr-*`，禁止 `#hex` / `rgb()` / `hsl()` 裸值（主题源文件除外）。
- [ ] **间距 / 尺寸**：只用 `--cds-global-layout-space-*` / `--cds-global-space-*`，禁止 `12px`、`1rem` 魔数。
- [ ] **排版**：用 typography 令牌（`--cds-alias-typography-*`）或 Clarity type 属性（`[cds-text]`，`@clr/ui` 自带），禁止裸字号；heading 变体须为 `[cds-text*='headline']`（`heading` 已废弃），header 层级限 header-1~3。
- [ ] **圆角 / 边框 / 阴影 / elevation**：用 `--cds-alias-object-border-radius-100/200/300`、`--cds-alias-object-border-width-*`、`--cds-alias-object-shadow-*`。
- [ ] **动效**：时长 / 缓动用 `--cds-global-animation-*`，并尊重 `low-motion` 主题。Clarity 组件动画由 CSS 与 Web Animations API 驱动，🚫 额外引入 `@angular/animations` provider 驱动 Clarity 动画；知晓 `provideNoopAnimations()` 会关闭 Clarity 组件动画（引入前确认非误用）。
- [ ] **响应式**：用语义令牌 / Clarity layout（`cds-layout` 微语法，`@clr/ui` 自带），禁止组件内硬编码固定 `px` 宽高。
- [ ] **样式封装**：合理 `ViewEncapsulation`；慎用 `::ng-deep` / `!important`；无全局污染；不为挂载到 `<body>` 的 CDK Overlay 浮层写父容器后代选择器。
- [ ] **SCSS 架构**：沿用 Clarity 两层体系（`_variables.*.scss` 构建期 + `_properties.*.scss` 运行时），不在组件中重复定义令牌常量；不引用已移除的 `$clr-altFont`。

---

## D. 公共组件设计是否合理（复用性与扩展性）

- [ ] **抽象层级合理**：区分基础 / 复合 / 业务组件；不把一次性 UI 误抽成公共组件，也不让相同结构被复制粘贴。
- [ ] **单一职责**：一个组件一类职责，通过组合满足多变需求。
- [ ] **复用性**：API 最小完备；用 **Content Projection（`ng-content` / `<ng-template>`）** 暴露可变区域，而非堆叠 boolean Input；横切行为用**指令组合**复用。
- [ ] **signal-based Input / Model API**：公共组件的对外 API 统一用 `input()` 接收语义枚举（size / status / variant 等），用 `model()` 承接需要父子同步的状态（如 `open`、`value`）；组件内部通过 `computed()` 将语义值映射到设计令牌或 class。语义枚举是**唯一契约**，禁止暴露裸像素 / 裸色值参数，禁止新组件使用 `@Input()` / `@Output()`。
- [ ] **扩展性**：支持令牌覆盖；预留 `InjectionToken` / 配置接口；状态/变体用**枚举 + 令牌映射**扩展，新增变体不改组件内部。
- [ ] **一致性**：同类交互全局一致（按钮、弹层、表单校验、空状态、加载态），复用既有组件。
- [ ] **可访问性（a11y，设计层）**：见 H。

**正例**

```html
<!-- ✅ 用 ng-content 暴露可变区域，而非堆叠 boolean Input -->
<app-card>
  <ng-container card-header>标题</ng-container>
  <ng-container card-body>内容</ng-container>
</app-card>
```

```ts
// ✅ 公共组件 API：语义枚举 input + 可同步 model + 令牌映射
readonly variant = input<'filled' | 'outlined' | 'ghost'>('filled');
readonly status = input<'neutral' | 'info' | 'success' | 'warning' | 'danger'>('neutral');
readonly expanded = model(false);

protected readonly tokenClass = computed(() => `chip--${this.variant()}-${this.status()}`);
```

**反例**

```html
<!-- 🔴 布尔组合爆炸，扩展性差 -->
<app-card [showHeader]="true" [showFooter]="false" [bordered]="true" [shadowed]="true" ...>
```

```ts
// 🔴 公共组件直接暴露裸值参数，调用方可绕开令牌体系
@Input() backgroundColor = '#fff';
@Input() width = '120px';
```

---

## E. 主题与多主题适配（Theme Readiness）

- 所有视觉值随 `cds-theme` 切换（light / dark / low-motion / high-contrast），无裸值孤岛。`cds-theme` 应置于 `<body>`（light 为默认，`cds-theme="dark"` 开启暗色）；🚫 自行按主题手写颜色分支（令牌随 `cds-theme` 属性自动切换，逐主题写色值属铁律 #1 违规）。
- status / container / interaction / utility / type color 各司其职。
- 自定义主题改动经过全系统审计（换字体需复核换行 / 布局）。
- 密度仅 **regular（默认）与 compact** 两档（v18 已移除多余 density），密度令牌切换不得引入第三档自造密度值。

---

## F. 令牌引用链与语义化

- 业务代码**优先用 Alias（语义）**而非 Global（裸色阶）；只有主题 / 令牌定义层才直接写 Global。
- 无反向引用 / 跨层错引（Component 层写死 Global 致主题失效）。
- 命名体现**用途而非外观**：

```
--color-danger        ✅   （语义）
--color-red           ⚠️   （中等，偏外观）
--color-ff0000        🔴   （裸值，禁止）
```

---

## G. 版本对齐与迁移合规（Clarity v18 GA + Angular ≥ 21）

完整核对以下 Clarity v18 GA 迁移项，任一残留判为迁移不合规：

- [ ] **移除 `@cds/core` 与 `@clr/icons`**：所有特性由 `@clr/angular` 与 `@clr/ui` 直接提供。图标标签正确写法为 **`<clr-icon shape="...">`**（组件 `ClrIcon`，standalone 直接导入类）；`cds-icon` 是同一组件的别名且 **v19 将移除**，触碰该代码时应替换为 `clr-icon`；shape 动态绑定必须用 `[shape]`，🚫 `[attr.shape]`（组件会把 shape input 回写 attribute，attr 绑定会渲染 unknown 占位图标）；🚫 `ClrIconModule` / `ClrIconCustomTag` / `CdsIconCustomTag`（均已废弃）。
- [ ] **图标注册与体积**：每个 shape 使用前必须已注册（`ClarityIcons.addIcons(cogIcon, homeIcon, ...)`，单个 shape 导入优先），🚫 未经注册的 shape（渲染为 unknown 图标）；🚫 `loadCoreIconSet()` 等全量集合导入导致包体膨胀（确有需要时人工复核）；🚫 用 `<img>` / 图标字体 / 内联 `<svg>` 替代库内图标；方向用 `direction` input、尺寸用 `size` input，🚫 CSS `transform: rotate()` / 宽高裁剪。
- [ ] **Clarity 组件导入与绑定规范**：模块化组件经 NgModule 导入（`imports: [ClrDatagridModule]`），🚫 直接导入组件类；standalone 组件直接导入类（`ClrIcon` / `ClrBadge` / `ClrLabel` / `ClrIfExpanded` / `ClrIfActive` / `ClrIfOpen`）。官方组件绑定保持模板 input / output（如 `[clrDgLoading]`、`(clrDgRefresh)`、`[(clrModalOpen)]`），🚫 包装成 signal input、🚫 臆造不存在的 `clr-*` 输入 —— 拿不准时先查本地组件指南 `web/node_modules/@clr/angular/ai/skills/clarity-angular/references/clr-*.md` 核对公开 API。
- [ ] **Secondary entrypoints**：禁止 `/src/` 深导入，必须使用官方 secondary entrypoints，如 `@clr/angular/accordion`、`@clr/angular/stepper`、`@clr/angular/popover/common`。
- [ ] **Datagrid**：
  - 废弃 `clrDgSingleSelected`，统一为 `clrDgSelected` + `clrDgSelectionType="none"|"single"|"multi"`；
  - `SelectionType` 枚举由数字改为**字符串字面量**；
  - `clrDgItemsTrackBy` 在 `ClrDatagrid` 上重命名为 `clrDgItemsIdentityFn`。
- [ ] **Badge**：`clrBadgeColor` 重命名为 `clrColor`。
- [ ] **Wizard**：`(clrWizardCurrentPageChanged)` 重命名为 `(clrWizardCurrentPageChange)`；wizard 模板内部 `modal-*` CSS 类名已**全部替换**为 `clr-wizard-*`（如 `modal-content-wrapper` → `clr-wizard-content-wrapper` 等，以官方对照表为准）。
- [ ] **Density**：移除了多余 density，仅保留 **regular（默认）与 compact**。
- [ ] **Typography**：`[cds-text*='heading']` 已废弃，必须使用 `[cds-text*='headline']`；`$clr-altFont` SCSS 变量已移除；header-4 至 header-8 样式已移除，应使用 header-1~3。
- [ ] **历史内部导出**：移除了所有带 `Ç` 前缀的历史内部导出，禁止引用任何 `Ç` 开头的标识符。
- [ ] **Popovers**：触发器指令 anchor 已重命名为 origin（`clrPopoverOrigin` 替代 `clrPopoverAnchor`）；浮层由 CDK Overlay 渲染于 `<body>` 下（见 B2）。
- [ ] 无已废弃 API / 已移除 CSS 类名 / 旧版 schematics 残留。

---

## H. 可访问性（a11y，设计层）

> 键盘导航 / ARIA / 语义标签等**实现层**见 `04`；本域聚焦**设计令牌层**。

- **颜色对比度**：文本 / 图形对比度符合 WCAG（AA），通过 alias 保证双主题下均达标。
- **焦点环**：focus 态由令牌统一定义，不被 `outline: none` 抹除。
- **reduced-motion**：动效时长令牌在 `low-motion` 主题下归零 / 缩减，尊重 `prefers-reduced-motion`。
- **不依赖颜色单独传达信息**：状态配合图标 / 文字 / 下划线（Use of Color）。
- **密度适配**：regular / compact 两档密度下令牌可切换。

---

## 扫描信号（自动化优先）

以下可用正则 / AST 先行匹配，再由人工复核：

| 信号 | 模式（示意） | 对应规则 |
|---|---|---|
| 裸色值 | `#[0-9a-fA-F]{3,8}`、`rgb\(`、`hsl\(` | 铁律 #1 |
| 裸像素 / 魔数 | `\d+px`、`\d+rem` 出现在业务样式 | 铁律 #1 |
| 穿透封装 | `::ng-deep`、`>>>`、`!important`、覆盖 `.clr-*` / `.cds-*` | 铁律 #2、#4 |
| 模板裸值 | `style=`、`\[style\.`、`ngStyle` | 铁律 #1 |
| v18 残留 | Angular 项目中 `@cds/core`、`@clr/icons` 依赖、`ClrIconModule`、`/src/` 深导入 | G |
| 图标旧标签 / 错误绑定 | `<cds-icon`、`[attr.shape]`、`ClrIconCustomTag`、`CdsIconCustomTag` | G（v18：`<clr-icon>` + `[shape]`） |
| 图标全量导入 | `loadCoreIconSet\(`、`loadEssentialIconSet\(`、`load\w+IconSet\(`（需复核包体） | G（优先 `ClarityIcons.addIcons` 单 shape） |
| 臆造令牌（需人工复核） | 新出现的 `--cds-global-*` / `--cds-alias-*` / `--clr-*` 名称，对照 `web/node_modules/@clr/ui/clr-ui.css` grep 核对存在性 | A |
| Badge 旧属性 | `clrBadgeColor` | G（v18：已改为 `clrColor`） |
| Datagrid 单选旧写法 | `clrDgSingleSelected` | G（v18：`clrDgSelected` + `clrDgSelectionType`） |
| Popover anchor 旧名 | `clrPopoverAnchor` | G（v18：已改为 `clrPopoverOrigin`） |
| 排版 heading 旧值 | `cds-text="heading"`、`\[cds-text\*='heading'\]` | G（v18：已改为 `headline`） |
| header 层级越界 | `header-[4-8]`、`header-4` … `header-8` | G（v18：仅 header-1~3） |
| wizard 旧 modal 类名 | `modal-content-wrapper`、wizard 内 `modal-*` 类 | G（v18：已改为 `clr-wizard-*`） |
| 旧式装饰器 Input | `@Input\(\)` / `@Output\(\)` 出现在自建 / 公共组件新代码 | B1、D（signal-based API） |
| **改源码迹象** | `node_modules/@clr`、`patch-package`、`postinstall` 改 Clarity | **铁律 #4 ①** |
| **覆盖官方 token 却写裸值** | `--clr-btn-*:\s*#[0-9a-f]`、`--clr-.*:\s*\d+px` | **铁律 #4（定制≠写死）** |
| **按钮 token 误拼**（`--clr-button-*` 不存在） | `--clr-button-` | **铁律 #3（命名规范）** |
| **浮层父子选择器（CDK Overlay 挂 body）** | `\.my-[^ ]+ \.(dropdown-menu|popover|tooltip)` 类后代选择器（需人工复核） | **B2（CDK Overlay 架构）** |
| **复制改造官方组件** | 文件含 Clarity 内部类名 + 自建组件壳（需人工复核） | **铁律 #4 ④** |

---

## 参考资料

Clarity 官方：**本地 `clarity-angular` skill**（`web/node_modules/@clr/angular/ai/skills/clarity-angular/SKILL.md` + `references/clr-*.md`，逐组件公开 API 与用法规则，**第一优先级**）、`web/node_modules/@clr/ui/STYLES.md`（逐组件 CSS 类与 `--clr-*` 令牌清单）、`web/node_modules/@clr/ui/clr-ui.css`（令牌存在性）、官方在线 **Tokens**、**Theming**、**Theme Builder**、**Update to v18**（补充）。

关键原则：

- *"From v17, references to design tokens are now mandatory."*
- *"Customize component styles by overriding component-level tokens."* —— **这是定制官方组件的唯一推荐方式**（对应铁律 #4）。
- 组件级属性命名 `--clr-{component}-{property}-{modifier}`。
- **禁止**改 `node_modules` 源码、patch-package、fork、复制源码改造——官方组件被视为黑盒，仅通过其公开 token / API 交互。
- 本文件基线为 **Clarity v18 GA + Angular ≥ 21**；API 名称、迁移项与 token 清单均以该版本官方文档为准，升级大版本时须重新核对 G 节清单。

> 重要：本文件 B2 所述的"合法性判定矩阵"是对官方 guidance 的工程化落地。若官方某组件**确实未暴露所需 token**（即无法通过令牌达成定制），属**合理例外**，审查报告中应标记为 `⚠️ NEEDS_DECISION（需架构评审）` 而非直接放行，并记录 issue 跟踪，等待官方支持或评估替代方案——**仍不允许转为"直接修改源码"**。

官方文档与本文件冲突时**以官方为准**。
