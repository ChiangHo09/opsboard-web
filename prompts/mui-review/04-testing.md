# 04-测试与兼容验证（测试 / 响应式 / 跨浏览器 / a11y）

> **所属**：`00-main` 调度域之一　**维度**：M N（+H 实现层）
> **铁律摘要（本域最高优先级）**：遵循主文档铁律 #3（令牌/主题在双主题下一致）、#4（安全）。本文件可被单独加载独立工作；与主文档冲突时以主文档为准。

---

## M. 测试覆盖

### M-1 单元测试（组件 / Hook / 工具）
- [ ] **框架**：Jest + **React Testing Library（RTL）** + **jest-dom**；MUI 组件测试用 `@testing-library/react` + `ThemeProvider` 包裹（必要时提供测试主题）。
- [ ] **组件测试**：渲染 + 断言语义（role/text），**优先查询 `getByRole` / `getByLabelText` / `getByText`**，🔴 禁止过度依赖 `data-testid` / 类名（`.MuiButton-root`）。
- [ ] **Hook 测试**：`@testing-library/react` 的 `renderHook`；自定义 Hook 逻辑分支全覆盖。
- [ ] **工具 / 纯函数**：Vitest/Jest 单元测试，边界与异常分支覆盖。
- [ ] **断言有效**：断言真正反映行为（🔴 禁止 `expect(true).toBe(true)` 式无效断言）；mock 隔离外部依赖（MSW 模拟网络）。
- [ ] **MUI 交互**：`userEvent`（优于 `fireEvent`）模拟点击/键盘；Portal（Dialog/Popover/Menu）用 `within(screen.getByRole('dialog'))` 查询。
- [ ] **覆盖率**：行/分支覆盖率达标（如 70%+，按团队约定）；🔴 覆盖率注水（只跑不断言）不可接受。

### M-2 端到端测试（E2E）
- [ ] **框架**：**Playwright**（推荐，Next.js 官方示例多用）或 Cypress；🔴 注意 Protractor 已废弃，勿在新项目使用。
- [ ] **关键流程覆盖**：登录 / 鉴权、核心业务链路、表单提交、错误态、路由守卫、暗色主题切换。
- [ ] **稳定性**：无 flaky；用 `getByRole` / `getByTestId`（语义优先）；等待网络空闲而非固定 sleep。
- [ ] **多浏览器 / 设备**：Playwright 项目矩阵（Chromium / Firefox / WebKit）+ 视口尺寸（移动/平板/桌面）。

### M-3 测试质量
- [ ] 边界值、异常分支、空状态、加载态、并发/竞态均有用例。
- [ ] 快照测试克制使用（MUI 类名不稳定，🔴 禁止对含 `.Mui*` 类名的 DOM 做脆弱快照）。
- [ ] 测试与实现解耦：测行为不测内部结构。

---

## N. 响应式与兼容性

### N-1 跨浏览器 / 设备
- [ ] **兼容性处理**：目标浏览器矩阵明确（`browserslist`）；用标准 API + 特性检测（🔴 禁止嗅探 UA）；Polyfill 按需（Next.js 默认现代浏览器）。
- [ ] **无私有 API 依赖**：避免 `-webkit-*` 独占、过时实验 API；CSS `@layer`（与 MUI `enableCssLayer` 配合）规范使用。
- [ ] **MUI 主题断点**：用 `theme.breakpoints` / `useMediaQuery` 响应式，禁止组件内硬编码固定 `px` 宽高。

### N-2 响应式布局
- [ ] **断点设计**：mobile-first，明确 xs/sm/md/lg/xl 断点；MUI Grid / Stack / Box `sx` 响应式语法（`{ xs: 12, md: 6 }`）。
- [ ] **移动端适配**：触摸目标 ≥ 44×44、`safe-area-inset`、横向滚动约束、字体缩放不破版。
- [ ] **图片 / 表格响应式**：`next/image` sizes、DataGrid 横向滚动 / 卡片化。

### N-3 无障碍（a11y，实现层）
> 设计令牌层（对比度 / focus / reduced-motion）见 `01` H；本域聚焦**实现**。

- [ ] **语义化标签**：用 `<main>`/`<nav>`/`<section>`/`<header>`/`<footer>`；MUI 组件保留其语义（🔴 禁止用 `<Box component="div">` 替换原生语义）。
- [ ] **ARIA**：`aria-label` / `aria-labelledby` / `aria-describedby` / `role` 正确使用；动态区域 `aria-live`；Dialog 用 MUI 内置（自带 focus trap），🔴 禁止自建失焦弹层。
- [ ] **键盘导航**：所有交互可 Tab 到达、Enter/Space 激活；焦点顺序合理；MUI v9 的 Roving TabIndex（Stepper / Tabs / MenuList / Menu）保留，🔴 禁止 `tabIndex={-1}` 误伤可达性。
- [ ] **Focus 管理**：focus trap（Dialog/Popover）、focus 返回、可见 focus 环（不被 `outline:none` 抹除，呼应 `01` H）。
- [ ] **表单可访问性**：`<label>` 关联、`aria-invalid` / `aria-describedby` 报错、`helperText` 与 Input 连接。
- [ ] **非颜色依赖**：状态配合图标 / 文字 / 下划线（Use of Color）；图片 `alt`、装饰图 `aria-hidden`。
- [ ] **i18n / RTL**：文案走 `next-intl` / `react-intl`；RTL 用 MUI `direction="rtl"` + `theme.direction`；令牌/间距支持双向。
- [ ] **reduced-motion**：尊重 `prefers-reduced-motion`（动效令牌归零，见 `01` H）。
- [ ] **自动化检测**：Playwright + `@axe-core/playwright`（axe）跑 a11y 规则；CI 卡点。

---

## 扫描信号（自动化优先）

| 信号 | 模式（示意） | 对应规则 |
|---|---|---|
| 脆弱类名查询 | `querySelector('.MuiButton')`、`getByClassName` | M-1 |
| 无效断言 / 空测试 | `expect(true).toBe(true)`、`.test(...)` 无 assertion | M-3 |
| 固定 sleep | `waitForTimeout(\d+)`、`cy.wait(\d+)`（需人工复核） | M-2 |
| 硬编码宽高 / 断点 | `\d+px` 固定宽高（业务样式） | N-1、01 |
| 可访问性隐患 | `tabIndex={-1}`、`aria-hidden="true"` 误用、`outline:\s*none` | N-3 |
| 缺失 alt / label | `<img>` 无 alt、Input 无 label 关联（需 AST 复核） | N-3 |
| 快照含 MUI 类 | `toMatchSnapshot` 于含 `.Mui*` 的渲染 | M-3 |

---

## 参考资料

- **测试**：Jest、React Testing Library、jest-dom、`userEvent`、`renderHook`、MSW、Playwright、Cypress、Vitest
- **响应式**：MUI `useMediaQuery`、`theme.breakpoints`、Grid / Stack / Box 响应式、`next/image`
- **a11y**：WCAG 2.1/2.2、WAI-ARIA、`prefers-reduced-motion`、axe / `@axe-core/playwright`、MUI v9 键盘导航（Roving TabIndex）、`direction="rtl"`
- **i18n**：`next-intl`、react-intl、MUI `theme.direction`

官方文档与本文件冲突时**以官方为准**。
