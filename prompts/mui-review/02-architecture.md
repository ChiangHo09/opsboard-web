# 02-架构与代码质量（React / Next.js）

> **所属**：`00-main` 调度域之一　**维度**：I L O Q
> **铁律摘要（本域最高优先级）**：遵循主文档铁律 #4（安全）、#5（单向数据流 + 可追踪副作用），并遵守 Next.js 服务端/客户端边界约束。本文件可被单独加载独立工作；与主文档冲突时以主文档为准。

---

## I. 代码质量与规范

### I-1 编码风格（React / Next.js）
- [ ] **项目结构**：`app/` 路由约定清晰（route group、`(group)`、layout / page / loading / error / not-found），`components/`、`lib/`、`hooks/`、`theme/` 职责分明；RSC 优先，交互组件就近标 `'use client'`。
- [ ] **命名**：组件 `PascalCase.tsx`、Hook `useXxx`、工具 `kebab-case` 或 `camelCase`；文件与默认导出组件同名。
- [ ] **`'use client'` 边界**：交互组件（含 hooks、state、`onClick`、`useEffect`、`useTheme`）须标 `'use client'`；Server Component 不能直接用 MUI 运行时主题（`useTheme`/`sx` 求值需客户端）；跨边界只传可序列化 props。
- [ ] **Next.js 约定**：`page.tsx`（默认 RSC）、`layout.tsx`、`loading.tsx`、`error.tsx`、`not-found.tsx`、`generateMetadata`、`fetch` 缓存策略正确使用；`Link` 包裹 MUI 组件用客户端包装器。
- [ ] **MUI 集成**：根布局用 `AppRouterCacheProvider` + `ThemeProvider` + `CssBaseline`；字体优化用 `next/font` + `var(--font-*)；`enableCssLayer` 与其他样式方案共存。

### I-2 TypeScript 规范
- [ ] 🚫 禁止 `any` / `as any`：用 `unknown` + 类型守卫、`satisfies`、泛型；`@typescript-eslint/no-explicit-any` 开启。
- [ ] 类型严谨：`strict: true`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`；`interface`（对外契约）vs `type`（联合/工具类型）合理使用。
- [ ] Props / 状态类型化；MUI 类型用 `SxProps<Theme>`、`Theme`、`PaletteOptions`、Slot 类型；`useTheme()` 返回值类型安全。
- [ ] 模块扩充（theme 自定义令牌）类型完整（见 `01` A）。

### I-3 代码复用
- [ ] 重复逻辑抽 **自定义 Hook** / **工具函数** / **Higher-Order Something**；纯逻辑用无副作用函数。
- [ ] 横切行为（鉴权、埋点、数据获取）用 Hook / Provider 组合复用，而非复制粘贴。
- [ ] 模板复用：合理抽象公共组件（见 D），避免过度抽象。

### I-4 复杂度控制
- [ ] 函数/组件不过长（建议 ≤50–80 行）、嵌套不过深（≤3 层）；用早返回 / 卫语句 / 策略表拆分。
- [ ] **单一职责**：组件只负责渲染 + 交互，数据获取/变换下沉到 Hook / `lib/`；Smart/Dumb 分离。
- [ ] 避免巨型 `page.tsx`：拆分 Section 组件、数据加载函数。

---

## L. 可维护性与可读性

- [ ] **目录结构**：`app/`（路由）、`components/`（共享 UI）、`features/`（业务模块）、`lib/`（纯逻辑）、`hooks/`、`theme/`、`types/` 边界清晰，无循环依赖。
- [ ] **注释与文档**：复杂逻辑、公共组件 API、Hook 用法有 JSDoc；README 说明架构与本地开发。
- [ ] **命名语义**：变量/组件/Hook/文件命名直观，避免缩写歧义。
- [ ] **死代码**：无未使用文件 / 导入 / 废弃 API（`no-unused-vars`、`unused-imports`）；定期清理实验性代码。
- [ ] **魔法值集中**：常量 / 枚举集中在 `lib/constants.ts`，不散落字面量。

---

## O. 状态管理与数据流

- [ ] **单向数据流**：父子通过 props 下行、回调上行；🔴 禁止跨组件随意改写对方状态、避免"双向绑定"陷阱。
- [ ] **状态管理选型合理**：
  - 局部 UI 状态 → `useState` / `useReducer`；
  - 跨组件 / 服务端缓存 → **TanStack Query (React Query)** / SWR；
  - 全局客户端状态 → **Redux Toolkit** / **Zustand** / **Jotai** / **Recoil**（按规模取舍，避免过度工程化）；
  - URL 状态 → `useSearchParams` / `nuqs`。
- [ ] **Redux Toolkit**：`createSlice` + `createAsyncThunk`；Reducer 纯函数、副作用在 thunk / RTK Query；Selector 派生、用 `reselect` 缓存；🔴 禁止直接 mutation（immer 之外）。
- [ ] **Server / Client 状态分离**：RSC 取数优先（无 useEffect 瀑布）；客户端只持有交互态；🔴 禁止把服务端数据再塞进全局 Store 造成双源真理。
- [ ] **副作用隔离**：`useEffect` / 事件处理器集中、可追踪；清理函数齐全；避免在渲染中发起副作用。
- [ ] **不可变更新**：状态更新不可变（spread / immer）；MUI 主题嵌套更新同理。
- [ ] **与 MUI 主题的关系**：主题/令牌作为"只读设计上下文"通过 `ThemeProvider` 注入，业务不绕过它直接改样式（呼应 `01` 铁律）。

---

## Q. 代码规范工具

- [ ] **ESLint**：`eslint-config-next` + `typescript-eslint` + `eslint-plugin-react` / `react-hooks`；规则含 `no-explicit-any`、`react-hooks/exhaustive-deps`、`@next/next`（Next 特有最佳实践）。
- [ ] **Prettier**：与 ESLint 配合（`eslint-config-prettier` 关闭冲突规则），统一格式化。
- [ ] **Stylelint**：SCSS/CSS 规则（若用 CSS Modules / globals.css）。
- [ ] **TypeScript**：`strict`、`tsconfig` 路径别名（`@/*`）一致。
- [ ] **Git Hooks + CI**：husky + lint-staged（提交前 lint/format）、CI 跑 `next lint` + `tsc --noEmit` + `build`。
- [ ] **自定义规则（加分）**：强制 `trackBy` / `key`、禁裸色值、禁 `dangerouslySetInnerHTML`、禁 `any`、强制 MUI `slots` 迁移等。

---

## 扫描信号（自动化优先）

| 信号 | 模式（示意） | 对应规则 |
|---|---|---|
| `any` / `as any` | `:\s*any\b`、`:\s*any\[\]`、`as any` | I-2 |
| 缺失 `'use client'` | 含 `useState`/`useEffect`/`useTheme`/`onClick` 的文件无 `'use client'` | I-1 |
| 订阅/副作用泄漏 | `useEffect` 无清理（addEventListener/setInterval/订阅） | O |
| 直接 mutation | `state.x =`、`push(` 于 state | O |
| 超大函数/嵌套 | 函数行数 / 嵌套深度超阈值（AST） | I-4 |
| 死代码 | 未使用导入/导出、不可达分支 | L |
| 裸色值（见 01） | `#hex` 等 | 01 铁律 |

---

## 参考资料

- **React / Next**：React 官方文档、`next.js` 文档（App Router、Data Fetching、`error.tsx`、`'use client'`）、`eslint-config-next`
- **状态**：Redux Toolkit、Zustand、Jotai、Recoil、TanStack Query、SWR、React Context + Reducer
- **规范**：TypeScript `strict`、`typescript-eslint`、React Hooks 规则
- **工具**：ESLint、Prettier、Stylelint、husky、lint-staged
- **设计**：MUI `useTheme`、`ThemeProvider`、`styled`、`sx`（见 `01`）

官方文档与本文件冲突时**以官方为准**。
