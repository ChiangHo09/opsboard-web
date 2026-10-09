# 01-设计系统（Clarity 令牌 / 主题 / 组件 / 样式 / 公共组件）

> **所属**：`00-main` 调度域之一　**维度**：A B C D E F G H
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
- [ ] **Input API 设计**：涉及视觉的 `@Input()` 应枚举语义值（`'sm'|'md'|'lg'`、`status`），映射到令牌，**禁止**调用方传裸像素 / 裸色值。
- [ ] **v18 迁移残留**：Angular 项目无 `@cds/core` 依赖、无 `ClrIconModule`（改用 standalone `ClrIcon`）、无 `/src/` 深导入、无 `modal-*` 旧写法。

**正例**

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

### B2. 定制 Clarity 官方组件：允许定制，但必须通过设计令牌定义 ★核心

**背景**：业务上**不可避免**需要调整官方组件（Button / Accordion / Datagrid / Spinner 等）的尺寸、颜色、间距。**这是允许的**——前提是走 Clarity 官方为**每个组件暴露的组件级 CSS 自定义属性（即组件级 Design Token）**，而**不是**去改源码或内部结构。

**核心规则**：

- [ ] **唯一合法路径——覆盖组件级 Token**：在自己的主题 / 样式作用域内，重写 `--clr-{component}-{property}-{modifier}`（如 `--clr-btn-bg-color`、`--clr-accordion-header-background-color`、`--clr-spinner-default-size`）。这些是 Clarity **官方公开、承诺稳定**的定制入口（注：个别 token 在源码中被标注 "overrideable but not advertised!"，如 `--clr-btn-appearance-*`，审查时以官方组件文档「Styles / CSS Custom Properties」清单为准）。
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

- [ ] **合法性判定矩阵**（遇到"定制官方组件"代码时逐项核对）：

| 方式 | 是否允许 | 说明 |
|---|---|---|
| 覆盖官方组件级 token（`--clr-{component}-*`） | ✅ **唯一推荐** | 在自有样式作用域内重写，值引用 Alias/Global |
| 通过官方 `@Input()` / API（如 `size`、`status`） | ✅ 允许 | 语义化入参 |
| 改 `node_modules` 内 Clarity 源码 | 🔴 **禁止** | 升级即丢失、不可维护 |
| patch-package / fork Clarity 仓库 | 🔴 **禁止** | 同上，且背离令牌体系 |
| `::ng-deep` / `>>> ` 穿透到组件内部 | 🔴 **禁止** | ViewEncapsulation 穿透，官方不支持 |
| 覆盖 Clarity 内部类名（`.clr-*` / `.cds-*` / `.spinner`） | 🔴 **禁止** | 内部结构属实现细节，版本间会变 |
| 复制官方组件源码改造出自有组件 | 🔴 **禁止** | 失去升级能力，属"直接修改" |
| 在覆盖处写裸值（`#hex` / `px` 魔数） | 🔴 **禁止** | 即便走 token 覆盖，值也必须令牌化 |

- [ ] **作用域约束**：覆盖官方 token 时应**限定在自有组件/页面的宿主选择器下**（如 `:host { --clr-btn-bg-color: ... }` 或具名容器），避免全局污染影响其他官方组件实例；确需全局改，应在**主题文件**中统一重映射。
- [ ] **不破坏结构与可访问性**：仅改视觉令牌，**不改 DOM 结构、事件、ARIA**；若官方组件能力不足，应**组合/封装**而非改造（见维度 D）。
- [ ] **版本锁定意识**：所用 `--clr-*` token 名称须与 Clarity v18 官方文档一一核对；升级前 diff token 变更清单，禁止依赖未文档化的内部变量。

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
```

---

## C. 所有样式是否通过设计令牌约束（不允许直接定义样式）

- [ ] **颜色**：只用 `--cds-alias-*` / `--clr-*`，禁止 `#hex` / `rgb()` / `hsl()` 裸值（主题源文件除外）。
- [ ] **间距 / 尺寸**：只用 `--cds-global-layout-space-*` / `--cds-global-space-*`，禁止 `12px`、`1rem` 魔数。
- [ ] **排版**：用 typography 令牌（`--cds-alias-typography-*`）或 Clarity type 属性（`[cds-text]`，`@clr/ui` 自带），禁止裸字号。
- [ ] **圆角 / 边框 / 阴影 / elevation**：用 `--cds-alias-object-border-radius-100/200/300`、`--cds-alias-object-border-width-*`、`--cds-alias-object-shadow-*`。
- [ ] **动效**：时长 / 缓动用 `--cds-global-animation-*`，并尊重 `low-motion` 主题。
- [ ] **响应式**：用语义令牌 / Clarity layout（`cds-layout` 微语法，`@clr/ui` 自带），禁止组件内硬编码固定 `px` 宽高。
- [ ] **样式封装**：合理 `ViewEncapsulation`；慎用 `::ng-deep` / `!important`；无全局污染。
- [ ] **SCSS 架构**：沿用 Clarity 两层体系（`_variables.*.scss` 构建期 + `_properties.*.scss` 运行时），不在组件中重复定义令牌常量。

---

## D. 公共组件设计是否合理（复用性与扩展性）

- [ ] **抽象层级合理**：区分基础 / 复合 / 业务组件；不把一次性 UI 误抽成公共组件，也不让相同结构被复制粘贴。
- [ ] **单一职责**：一个组件一类职责，通过组合满足多变需求。
- [ ] **复用性**：API 最小完备；用 **Content Projection（`ng-content` / `<ng-template>`）** 暴露可变区域，而非堆叠 boolean Input；横切行为用**指令组合**复用。
- [ ] **扩展性**：支持令牌覆盖；预留 `InjectionToken` / 配置接口；状态/变体用**枚举 + 令牌映射**扩展，新增变体不改组件内部。
- [ ] **一致性**：同类交互全局一致（按钮、弹窗、表单校验、空状态、加载态），复用既有组件。
- [ ] **可访问性（a11y，设计层）**：见 H。

**正例**

```html
<!-- ✅ 用 ng-content 暴露可变区域，而非堆叠 boolean Input -->
<app-card>
  <ng-container card-header>标题</ng-container>
  <ng-container card-body>内容</ng-container>
</app-card>
```

**反例**

```html
<!-- 🔴 布尔组合爆炸，扩展性差 -->
<app-card [showHeader]="true" [showFooter]="false" [bordered]="true" [shadowed]="true" ...>
```

---

## E. 主题与多主题适配（Theme Readiness）

- 所有视觉值随 `cds-theme` 切换（light / dark / low-motion / high-contrast），无裸值孤岛。
- status / container / interaction / utility / type color 各司其职。
- 自定义主题改动经过全系统审计（换字体需复核换行 / 布局）。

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

## G. 版本对齐与迁移合规（v18）

- Angular 项目无 `@cds/core`、`@clr/icons`（Web Components 产品线，引入会带来 lit 运行时）；图标导入 `@clr/angular/icon`。
- 用 secondary entry points 的 tree-shakable 导入，无 `/src/` 深导入。
- 图标按需注册：用 `loadCoreIconSet()` / `load*IconSet()` 或 `ClarityIcons.addIcons(...)`（v18 推荐 `addIcons` 而非 `addAliases`），检查是否全量导入图标导致包体膨胀。
- 无已废弃 API / 已移除 CSS 类名 / 旧版 schematics 残留（`ClrIconModule` / `ClrIconCustomTag` / `CdsIconCustomTag` 已于 v18 标记废弃，v19 移除）。

---

## H. 可访问性（a11y，设计层）

> 键盘导航 / ARIA / 语义标签等**实现层**见 `04`；本域聚焦**设计令牌层**。

- **颜色对比度**：文本 / 图形对比度符合 WCAG（AA），通过 alias 保证双主题下均达标。
- **焦点环**：focus 态由令牌统一定义，不被 `outline: none` 抹除。
- **reduced-motion**：动效时长令牌在 `low-motion` 主题下归零 / 缩减，尊重 `prefers-reduced-motion`。
- **不依赖颜色单独传达信息**：状态配合图标 / 文字 / 下划线（Use of Color）。
- **密度适配**：compact / comfortable 两种密度下令牌可切换。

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
| **改源码迹象** | `node_modules/@clr`、`patch-package`、`postinstall` 改 Clarity | **铁律 #4 ①** |
| **覆盖官方 token 却写裸值** | `--clr-btn-*:\s*#[0-9a-f]`、`--clr-.*:\s*\d+px` | **铁律 #4（定制≠写死）** |
| **按钮 token 误拼**（`--clr-button-*` 不存在） | `--clr-button-` | **铁律 #3（命名规范）** |
| **复制改造官方组件** | 文件含 Clarity 内部类名 + 自建组件壳（需人工复核） | **铁律 #4 ④** |

---

## 参考资料

Clarity 官方：**Tokens**、**Theming**、**Theme Builder**、**Update to v18**，以及**各组件的「Styles / CSS Custom Properties」文档**（每个官方组件都列出其可覆盖的 `--clr-{component}-*` 属性，此为 B2 定制入口的权威清单）。

关键原则：

- *"From v17, references to design tokens are now mandatory."*
- *"Customize component styles by overriding component-level tokens."* —— **这是定制官方组件的唯一推荐方式**（对应铁律 #4）。
- 组件级属性命名 `--clr-{component}-{property}-{modifier}`。
- **禁止**改 `node_modules` 源码、patch-package、fork、复制源码改造——官方组件被视为黑盒，仅通过其公开 token / API 交互。

> 重要：本文件 B2 所述的"合法性判定矩阵"是对官方 guidance 的工程化落地。若官方某组件**确实未暴露所需 token**（即无法通过令牌达成定制），属**合理例外**，审查报告中应标记为 `⚠️ NEEDS_DECISION（需架构评审）` 而非直接放行，并记录 issue 跟踪，等待官方支持或评估替代方案——**仍不允许转为"直接修改源码"**。

官方文档与本文件冲突时**以官方为准**。
