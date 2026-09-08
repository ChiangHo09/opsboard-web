# 01-设计令牌与主题（MUI 令牌 / 主题 / 组件 / 样式 / 公共组件）

> **所属**：`00-main` 调度域之一　**维度**：A B C D E F G H
> **铁律摘要（本域最高优先级）**：
> 1. 一切视觉表现必须通过设计令牌表达，禁止硬编码裸值。
> 2. 一切 MUI 组件必须通过其公开的令牌 / API 定制，禁止穿透封装改内部样式。
> 3. 令牌必须遵循 MUI 官方的分层、命名与作用域规范（`cssVariables` → `--mui-*`、`theme.vars`、theme 输入 + 模块扩充）。
> 4. **（定制官方组件的唯一合法路径）** 允许定制 MUI 官方组件的视觉表现，但**只能通过 MUI 官方暴露的定制入口**实现：`theme.components.MuiXxx.styleOverrides`、`slots` / `slotProps`（v9 插槽 API）、注册的 `variants`、`sx` 引用主题值（`'primary.main'` / `theme.vars.*`）、`styled()` + `useTheme`。**绝不允许**：① 直接修改 `node_modules` 内的 MUI 源码或使用 patch-package / fork；② 覆盖内部类名（`.MuiButton-root` 等）配 `!important`；③ 复制 MUI 组件源码改造；④ 在 `sx` / `styleOverrides` / 覆盖处直接写裸值（`#hex` / `px` 魔数）。**即：可以定制，但「定制」本身也必须由设计令牌定义，不允许任何形式的「直接修改 / 直接写死」。**
>
> 本文件可被单独加载独立工作；与主文档冲突时以主文档铁律为准。

---

## A. 设计令牌定义是否合理、准确、规范

**规则**：令牌是设计的唯一真相源（Single Source of Truth）。MUI 中令牌即 `createTheme` 的输入项（palette / typography / spacing / shape / shadows / transitions / breakpoints / zIndex）+ 启用 `cssVariables` 后由主题自动生成的 CSS 变量（`--mui-{path}`）。必须分层、命名规范、语义清晰、可被主题重映射。

- [ ] **已启用 CSS 变量**：`createTheme({ cssVariables: true })`（或 `CssVarsProvider` + `extendTheme`）。🔴 未启用却自称"有设计令牌"属不完整——`cssVariables` 是规范化令牌落地的关键开关。
- [ ] **三层/两路结构正确**：
  - **定义层（JS）**：`createTheme` 输入（palette、typography…）——唯一写原始色值之处；
  - **暴露层（CSS）**：`cssVariables: true` 自动生成 `--mui-{path}`（如 `--mui-palette-primary-main`、`--mui-spacing`、`--mui-shape-borderRadius`、`--mui-shadows-1`）；
  - **消费层**：业务侧用 `theme.vars.*`（推荐、类型安全）或 `var(--mui-*)`。
  - 业务代码**禁止**直接写 `#hex` / `rgb()`，应通过 `--mui-*` / `theme.vars`。
- [ ] **命名规范**：
  - 官方变量扁平化前缀 `--mui-{token-path}`（如 `--mui-palette-primary-light`、`--mui-typography-fontFamily`）；
  - 🔴 禁止自造前缀（如 `--app-primary`、`--my-color`）绕过官方体系；如需自定义令牌，**扩展 theme 输入**（见下条），由 `cssVariables` 统一生成，而非在 CSS 里另起炉灶。
- [ ] **自定义令牌走 theme 输入 + 模块扩充**：新增语义令牌（如 `gradient`、`border.subtle`）应加到 `createTheme` 输入（置于 `colorSchemes.light/dark.palette` 下可自动生成双主题变量），并用 TypeScript **模块扩充**声明类型：
  ```ts
  declare module '@mui/material/styles' {
    interface Palette { gradient: string; border: { subtle: string } }
    interface PaletteOptions { gradient?: string; border?: { subtle: string } }
  }
  ```
  🔴 禁止在散落的 CSS 文件里 `#define` 一堆互不关联的变量冒充"设计令牌"。
- [ ] **值与语义准确**：色值、间距、字号、圆角、阴影、动效时长须与 Figma 逐项一致；light/dark 下指向正确的 token。
- [ ] **主题完整性**：`colorSchemes: { light, dark }` 均须定义，自定义令牌在双主题下都有取值，否则暗色切换出现裸色「孤岛」。
- [ ] **令牌治理**：无死令牌；公开/内部界限清晰；废弃令牌走 deprecation；`colorSchemeSelector`（media / class / data 属性）作用域明确。
- [ ] **令牌粒度**：既不过度令牌化，也不粒度不足（频繁复用的视觉值应升格为令牌）。
- [ ] **派生颜色用 channel tokens / `color-mix()`（v9）**：半透明色用 `palette.primary.mainChannel`（`'25 118 210'` 形式）+ `rgba()`，或用 v9 的 `color-mix()`；🔴 禁止手写 `rgba(25,118,210,0.12)` 裸值。

**正例**

```ts
// theme/index.ts —— createTheme 输入即令牌定义层（此处允许写原始值）
'use client';
import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  cssVariables: { cssVarPrefix: 'mui' }, // 生成 --mui-*（默认可省略）
  palette: {
    primary: { main: '#1976d2' },
    // 自定义语义令牌（会自动成为 --mui-palette-gradient 等变量）
    gradient: 'linear-gradient(to left, var(--mui-palette-primary-main), var(--mui-palette-primary-dark))',
    border: { subtle: 'var(--mui-palette-grey-200)' },
  },
  spacing: 8,
  shape: { borderRadius: 8 },
});
export default theme;
```

```tsx
// ✅ 业务侧消费：theme.vars（类型安全，推荐）
const StyledCard = styled('div')(({ theme }) => ({
  backgroundColor: theme.vars.palette.background.paper,
  padding: theme.spacing(2),                       // calc(2 * var(--mui-spacing))
  borderRadius: theme.vars.shape.borderRadius,
  border: `1px solid ${theme.vars.palette.border.subtle}`,
}));

// ✅ 纯 CSS / globals.css 中：直接 var(--mui-*)
// .external { background-color: var(--mui-palette-grey-50); }
```

**反例**

```tsx
// 🔴 业务组件直接写裸色 / 裸像素
<Button sx={{ bgcolor: '#1976d2', px: '16px' }}>保存</Button>

// 🔴 自造前缀绕过官方体系
:root { --app-primary: #1976d2; }
```

---

## B. 所有组件是否通过设计令牌约束

> 本节分两部分：**B1 约束「自制组件」**，**B2 规范「定制 MUI 官方组件」**。两者共同遵守同一条底线——**任何视觉值都必须由设计令牌定义，不存在「可以直接改」的例外。**

### B1. 自制组件：不允许直接定义组件属性

- [ ] **JSX 中禁裸值**：无 `style={{ color: '#fff' }}`、`sx={{ width: 120 }}` 写裸像素/裸色，应通过主题值（`'primary.main'`、`theme.vars.*`、`theme.spacing(n)`）或组件级令牌传入。
- [ ] **TS 中禁魔法数字**：组件内不出现 `const width = 320`、`fontSize = '14px'`，应抽取为令牌引用。
- [ ] **Props API 设计**：涉及视觉的 prop 应枚举语义值（`'sm'|'md'|'lg'`、`color`、`variant`），映射到主题令牌，**禁止**调用方传裸像素 / 裸色值。
- [ ] **v9 迁移残留**：无 `component=` / `componentsProps=`（改用 `slots` / `slotProps`）、无 `GridLegacy`、无 `MuiTouchRipple` 主题覆盖（改 `MuiButtonBase`）、无旧版 codemod 未处理项。

**正例**

```tsx
// ✅ 语义 prop + 主题映射
<Button color="primary" size="small">保存</Button>

// ✅ 自定义尺寸走 theme.spacing
<Box sx={{ p: 2, bgcolor: 'background.paper' }}>...</Box>
```

**反例**

```tsx
// 🔴 裸值 + 硬编码宽高
<div style={{ color: '#fff', width: 120 }}>...</div>
```

### B2. 定制 MUI 官方组件：允许定制，但必须通过设计令牌定义 ★核心

**背景**：业务上**不可避免**需要调整官方组件（Button / Accordion / DataGrid / Chip / Tooltip 等）的尺寸、颜色、间距。**这是允许的**——前提是走 MUI 官方为**每个组件暴露的定制入口**，而**不是**去改源码或内部结构。MUI v9 的定制入口主要是：`theme.components.MuiXxx.styleOverrides`、`slots` / `slotProps`（v9 插槽 API）、注册的 `variants`、`sx`（引用主题值）、`styled()` + `useTheme`。

**核心规则**：

- [ ] **优先——`theme.components.MuiXxx.styleOverrides`**：在 createTheme 中全局统一覆盖，值**必须引用 `theme.vars.*` / `theme.spacing` / 主题值**，禁止裸值。这是"通过设计令牌定义"的关键——**定制 ≠ 写死**。

```ts
// ✅ 正确：在 theme 中，用主题值重映射官方组件样式
createTheme({
  components: {
    MuiButton: {
      styleOverrides: {
        root: ({ theme, ownerState }) => ({
          borderRadius: theme.vars.shape.borderRadius,       // ← 引用令牌
          textTransform: 'none',
          ...(ownerState.variant === 'contained' && {
            backgroundColor: theme.vars.palette.primary.main,
          }),
        }),
      },
    },
    MuiChip: {
      styleOverrides: {
        root: ({ theme, ownerState }) => ({
          // 半透明用 channel token（v9），仍非裸 rgba
          ...(ownerState.color === 'primary' && {
            backgroundColor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
          }),
        }),
      },
    },
  },
});
```

```tsx
// 🔴 错误：styleOverrides 里写裸值 —— 仍属违规（违反铁律 #1、#4）
createTheme({ components: { MuiButton: { styleOverrides: { root: { backgroundColor: '#1976d2' } } } } });
```

- [ ] **v9 插槽 API——`slots` / `slotProps`**：需要替换/注入子结构时用 `slots`（映射组件）+ `slotProps`（传 props），**替代 v5/v6 的 `component` / `componentsProps`**（已废弃/移除）。自定义插槽样式仍须引用主题值。
- [ ] **`variants`——注册语义变体**：跨多处复用的"品牌变体"应在 `theme.components.MuiXxx.variants` 注册（如 Button 的 `dashboard`），模板只写 `variant="dashboard"`，**禁止**在页面里到处写一大段 `sx`。
- [ ] **`sx`——一次性微调**：`sx` 可接受主题感知值（`{ color: 'primary.main', p: 2, mb: 1 }`），**推荐**用主题键而非裸值；🔴 禁止 `sx={{ bgcolor: '#1976d2', width: 120 }}`。
- [ ] **`styled()` + `useTheme`**：封装自有包装组件时用 `styled()` 消费 `theme.vars`，保持令牌化。
- [ ] **🔴 覆盖值也必须走令牌链**：即便是覆盖官方组件，**其值必须引用主题令牌**，禁止在覆盖处写裸值（见上方合法性矩阵的"伪定制"行）。

**合法性判定矩阵**（遇到"定制官方组件"代码时逐项核对）：

| 方式 | 是否允许 | 说明 |
|---|---|---|
| `theme.components.MuiXxx.styleOverrides`（值引用 `theme.vars` / 主题值） | ✅ **唯一推荐（全局）** | 在 createTheme 中统一重映射，值令牌化 |
| `slots` / `slotProps`（v9 插槽 API） | ✅ **推荐（结构定制）** | 替代废弃的 `component` / `componentsProps` |
| `theme.components.MuiXxx.variants`（注册语义变体） | ✅ 允许 | 跨处复用的品牌变体，模板只传 `variant=` |
| `sx` 引用主题值（`'primary.main'`、`p:2`、`theme.vars.*`） | ✅ 允许 | 一次性微调；**禁止裸值** |
| `styled()` + `useTheme` / `theme.vars` | ✅ 允许 | 自有包装组件 |
| 改 `node_modules` 内 MUI 源码 | 🔴 **禁止** | 升级即丢失、不可维护 |
| patch-package / fork MUI 仓库 | 🔴 **禁止** | 同上，且背离令牌体系 |
| 覆盖内部类名（`.MuiButton-root` 等）+ `!important` | 🔴 **禁止** | 内部结构属实现细节，版本间会变；应改用 `styleOverrides` |
| `dangerouslySetInnerHTML` / 直接操作 MUI DOM 内部结构 | 🔴 **禁止** | 破坏封装与 a11y |
| 复制 MUI 组件源码改造出自有组件 | 🔴 **禁止** | 失去升级能力，属"直接修改" |
| `styleOverrides` / `sx` / `styled` 里写裸值（`#hex` / `px` 魔数） | 🔴 **禁止** | 即便走官方入口，值也必须令牌化（最常见的"伪定制"） |
| 仍用废弃的 `component` / `componentsProps` | 🔴 **禁止（v9）** | 破坏性变更，须迁至 `slots` / `slotProps` |

- [ ] **作用域约束**：全局通用覆盖放 `createTheme.components`；仅某页面/区块需要的差异，用**局部 `ThemeProvider`** 或 `styled()` 包装限定作用域，避免污染其他实例。
- [ ] **不破坏结构与可访问性**：仅改视觉，不改 DOM 结构、事件、ARIA；若官方组件能力不足，应**组合/封装**（见维度 D），而非改造内部结构。
- [ ] **版本锁定意识**：所用插槽名、`styleOverrides` 类名、`variants` 须与 MUI v9 官方 API 文档一一核对；升级前 diff breaking changes，禁止依赖未文档化的内部变量。

**正例（完整合法定制流程）**

```ts
// theme/index.ts —— 全局统一重映射官方组件，值一律令牌化
createTheme({
  cssVariables: true,
  palette: { primary: { main: '#1976d2' } },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: theme.vars.shape.borderRadius,
          backgroundColor: theme.vars.palette.primary.main,
        }),
      },
      // 注册语义变体，模板用 variant="dashboard"
      variants: [{ props: { variant: 'dashboard' }, style: ({ theme }) => ({ ... }) }],
    },
    MuiAccordion: {
      styleOverrides: { root: ({ theme }) => ({ backgroundColor: theme.vars.palette.background.paper }) },
    },
  },
});
```

```tsx
// 模板照常使用官方组件，无需任何 style/sx 裸值
<Button variant="dashboard" color="primary">保存</Button>
<Accordion>...</Accordion>
```

**反例（各类违规）**

```ts
// 🔴 ① 改 node_modules / patch-package —— 审查报告中列为 BLOCKER
// 🔴 ② 覆盖内部类名 + !important
'.MuiAccordion-root': { padding: '20px !important' },

// 🔴 ③ styleOverrides 里写裸值（最常见的"伪定制"）
createTheme({ components: { MuiButton: { styleOverrides: { root: { backgroundColor: '#1976d2' } } } } });

// 🔴 ④ sx 写裸值
<Button sx={{ bgcolor: '#1976d2', width: 120 }}>保存</Button>

// 🔴 ⑤ v9 仍用废弃 API
<Accordion TransitionComponent={Fade} componentsProps={{ transition: {...} }} />
```

---

## C. 所有样式是否通过设计令牌约束（不允许直接定义样式）

- [ ] **颜色**：只用 `theme.vars.palette.*` / `var(--mui-palette-*)` / 主题键（`'primary.main'`），禁止 `#hex` / `rgb()` / `hsl()` 裸值（theme 定义层除外）。
- [ ] **间距 / 尺寸**：用 `theme.spacing(n)` / `p:2` / `--mui-spacing`，禁止 `12px`、`1rem` 魔数。
- [ ] **排版**：用 `theme.typography` / `typography.*` 令牌，禁止裸字号。
- [ ] **圆角 / 边框 / 阴影**：用 `theme.shape.borderRadius` / `--mui-shape-*`、`theme.shadows` / `--mui-shadows-*`；🔴 禁止手写 `box-shadow` 裸值。
- [ ] **动效**：时长 / 缓动用 `theme.transitions` / `--mui-transition-*`，并尊重 `prefers-reduced-motion`（见 H）。
- [ ] **响应式**：用 MUI `useMediaQuery` / `theme.breakpoints` / `sx` 响应式语法，禁止组件内硬编码固定 `px` 宽高。
- [ ] **样式方案**：优先 `sx` / `styled()` / `useTheme`；与 Tailwind/CSS Modules 共存时用 `enableCssLayer: true`（Next.js 集成选项），避免样式优先级战争。
- [ ] **无 `!important` 战争 / 全局污染**：慎用 `!important`；不随意覆盖 `.Mui*` 全局类。

---

## D. 公共组件设计是否合理（复用性与扩展性）

- [ ] **抽象层级合理**：区分基础 / 复合 / 业务组件；不把一次性 UI 误抽成公共组件，也不让相同结构被复制粘贴。
- [ ] **单一职责**：一个组件一类职责，通过组合满足多变需求。
- [ ] **复用性**：API 最小完备；用 **`children` / `slotProps` / `slots` / render props** 暴露可变区域，而非堆叠 boolean prop；横切行为用**自定义 Hook / HOC** 复用。
- [ ] **扩展性**：支持主题/令牌覆盖；预留配置接口；状态/变体用**枚举 + 主题映射**扩展，新增变体不改组件内部。
- [ ] **一致性**：同类交互全局一致（按钮、弹窗、表单校验、空状态、加载态），复用既有组件。
- [ ] **可访问性（a11y，设计层）**：见 H。
- [ ] **RSC 友好**：公共组件明确 `'use client'` 边界；Server Component 中不使用 hooks/state；props 可序列化。

**正例**

```tsx
// ✅ 用 children / slotProps 暴露可变区域，而非堆叠 boolean prop
<Card>
  <CardHeader title="标题" />
  <CardContent>{children}</CardContent>
</Card>
```

**反例**

```tsx
// 🔴 布尔组合爆炸，扩展性差
<MyCard showHeader showFooter bordered shadowed loading={false} ... />
```

---

## E. 主题与多主题适配（Theme Readiness）

- 启用 `cssVariables: true` + `colorSchemes: { light, dark }`；选择器用 `colorSchemeSelector`（media / class / data 属性）。
- 双主题下**所有**自定义令牌均有取值，无裸值孤岛；暗色定制用 `theme.applyStyles('dark', { ... })`。
- 手动切换模式时用 `useColorScheme`（注意 SSR  hydration 处理，根布局加 `InitColorSchemeScript`）。
- 自定义令牌经 `colorSchemes.light/dark` 定义，自动生成双套 `--mui-*`。
- 主题改动经过全系统审计（换字体需复核换行 / 布局）。

---

## F. 令牌引用链与语义化

- 业务代码**优先用语义令牌**（`palette.primary`、`palette.error`）而非裸色阶（`palette.grey[700]`）；只有 theme 定义层才直接写原始值。
- 无反向引用 / 跨层错引（组件层写死原始色致主题失效）。
- 命名体现**用途而非外观**：

```
palette.error.main          ✅   （语义）
palette.grey[700]           ⚠️   （中性灰，可接受但偏外观）
'#d32f2f'                   🔴   （裸值，禁止）
```

- 自定义令牌通过 theme 输入集中管理，CSS 侧一律 `var(--mui-*)`。

---

## G. 版本对齐与迁移合规（v9）

- 无 `component` / `componentsProps`（改用 `slots` / `slotProps`）；无 `GridLegacy`（改用 `Grid`，`size` 替代 `xs/sm/...`）；无 `MuiTouchRipple` 主题覆盖（改 `MuiButtonBase` + `.MuiTouchRipple-root`）；无已移除的 `disableEscapeKeyDown` 等。
- 已运行官方 codemod（`@mui/codemod`）迁移废弃 props；无 v6/v7 遗留写法。
- 图标导入用 `@mui/icons-material`（注意 v9 移除的 23 个 `*Outline` 重复导出，改 `*Outlined`）。
- 无残留 `@mui/lab` / Joy UI（v9 仓库已移除 Joy）误用。
- 依赖无已知高危 CVE（`npm audit` / `pnpm audit`）。

---

## H. 可访问性（a11y，设计层）

> 键盘导航 / ARIA / 语义标签等**实现层**见 `04`；本域聚焦**设计令牌层**。

- **颜色对比度**：文本 / 图形对比度符合 WCAG（AA），通过 palette 保证双主题下均达标。
- **焦点环**：focus 态由主题统一定义，不被 `outline: none` 抹除；v9 键盘导航改进（Stepper / Tabs / MenuList 的 Roving TabIndex）须保留。
- **reduced-motion**：动效时长令牌在 `prefers-reduced-motion` 下归零 / 缩减，尊重系统设置。
- **不依赖颜色单独传达信息**：状态配合图标 / 文字 / 下划线（Use of Color）。
- **密度适配**：compact / comfortable 两种密度下令牌可切换。

---

## 扫描信号（自动化优先）

以下可用正则 / AST 先行匹配，再由人工复核：

| 信号 | 模式（示意） | 对应规则 |
|---|---|---|
| 裸色值 | `#[0-9a-fA-F]{3,8}`、`rgb\(`、`hsl\(` | 铁律 #1 |
| 裸像素 / 魔数 | `\d+px`、`\d+rem` 出现在业务样式/`sx` | 铁律 #1 |
| `sx` 裸值 | `sx={{[^}]*(?:bgcolor|color):\s*'?#[0-9a-f]` | B2 |
| 覆盖内部类 + `!important` | `.Mui\w+[^}]*!important` | 铁律 #2、B2 矩阵 |
| `styleOverrides` 裸值 | `styleOverrides:[^}]*#[0-9a-f]` | **B2（定制≠写死）** |
| 模板裸值 | `style={{`、`sx={{[^}]*width:\s*\d` | B1 |
| v9 残留 | `component=|componentsProps=`、`GridLegacy`、`MuiTouchRipple` 覆盖、`TransitionComponent=` | G |
| **改源码迹象** | `node_modules/@mui`、`patch-package`、`postinstall` 改 MUI | **铁律 #2 ①** |
| **复制改造官方组件** | 文件含 `.Mui*` 内部结构 + 自建组件壳（需人工复核） | **铁律 #2 ③** |
| 未启用 cssVariables | `createTheme({` 不含 `cssVariables` | A |

---

## 参考资料

MUI 官方：**Theming**、**CSS Theme Variables（Usage / Customization）**、**Color**、**Typography**、**Spacing**、**Shadow**、**Transitions**、**Breakpoints**、**Upgrade to v9**、**Next.js integration**、**AppRouterCacheProvider**，以及**各组件的 API / Styles（CSS class / CSS variables）文档**（每个官方组件都列出其可覆盖的样式与插槽，此为 B2 定制入口的权威清单）。

关键原则：

- *"Enable CSS variables in your theme: `createTheme({ cssVariables: true })`."* —— 规范化令牌落地的开关。
- *"Customize component styles via `theme.components.MuiXxx.styleOverrides` / `slots` / `slotProps` / `variants`."* —— **这是定制官方组件的唯一推荐方式**（对应铁律 #2）。
- v9：*"Main breaking changes are related to removal of deprecated props such as `component` and `componentsProps` ... replacement by `slots` / `slotProps`."*
- 业务侧消费：`theme.vars.palette.primary.main` → `var(--mui-palette-primary-main)`（类型安全，推荐）；纯 CSS 用 `var(--mui-*)`。
- 派生/半透明色：用 channel tokens（`mainChannel`）+ `rgba()` 或 v9 的 `color-mix()`。
- **禁止**改 `node_modules` 源码、patch-package、fork、复制源码改造——官方组件被视为黑盒，仅通过其公开 token / API / 插槽交互。

> 重要：本文件 B2 所述的"合法性判定矩阵"是对官方 guidance 的工程化落地。若官方某组件**确实未暴露所需定制入口**（即无法通过令牌/官方 API 达成），属**合理例外**，审查报告中应标记为 `⚠️ NEEDS_DECISION（需架构评审）` 而非直接放行，并记录 issue 跟踪，等待官方支持或评估替代方案——**仍不允许转为"直接修改源码"**。

官方文档与本文件冲突时**以官方为准**。
