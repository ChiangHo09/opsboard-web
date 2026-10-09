# 02-架构与代码质量（规范 / TypeScript / 复用 / 复杂度 / 状态管理 / 工具链）

> **所属**：`00-main` 调度域之一　**维度**：I L O Q
> **铁律摘要（本域最高优先级）**：
> 4. 禁止安全隐患（见 `03`）；本域补充：
> 5. 单向数据流 + 可追踪副作用：状态变更可预测，副作用集中管理。
> 6. 类型即契约：禁止 `any` / `as any` 绕过类型检查。
>
> 本文件可被单独加载独立工作；与主文档冲突时以主文档铁律为准。

---

## I. 代码质量与规范

### I-1 编码风格（Angular Style Guide）

- [ ] **命名**：类名 `PascalCase`，文件 `kebab-case`，选择器带**项目前缀**（如 `app-`、`clr-` 除外），组件 `.component.ts`、服务 `.service.ts、指令 `.directive.ts`、管道 `.pipe.ts`。
- [ ] **文件结构**：按 feature module 组织，`core/`（单例服务）、`shared/`（复用）、`features/`（业务）边界清晰。
- [ ] **模块组织**：Angular ≥ 21 优先 **Standalone Components**，按需 `imports`；`NgModule` 仅用于聚合场景。
- [ ] **组件规范**：一个文件一个组件；`public` / `private` 可见性明确；`OnInit` / `OnDestroy` 等生命周期实现对应接口。
- [ ] **DI 规范（Angular ≥ 14 推荐写法）**：优先 `inject()` 函数式注入，服务用 `providedIn: 'root'` / `providedIn: 'any'`；审慎使用 `useFactory` / `useValue`，按需用 `EnvironmentInjector` 与路由级 providers；避免在构造函数里堆积参数注入。
- [ ] **`tsconfig` 严格模式**：`strict: true`、`noImplicitAny`、`strictNullChecks`、`noImplicitReturns`。

### I-2 TypeScript 规范

- [ ] 🚫 **禁止 `any` / `as any`**：用 `unknown` + 类型守卫收窄；确有动态数据用 `unknown` 而非 `any`。
- [ ] **类型严谨**：函数参数 / 返回值显式标注；避免隐式 `any`；泛型在复用处合理使用。
- [ ] **`interface` vs `type`**：对外契约 / 可扩展用 `interface`，联合 / 交叉 / 映射用 `type`，团队统一约定。
- [ ] **只读与不可变**：`readonly`、`as const`、只读数组 `readonly T[]`，尤其在状态与 props 传递中。
- [ ] **非空断言审慎**：`!` 非空断言需有充分理由，禁止滥用掩盖空值问题。

**正例**

```ts
// ✅ unknown + 类型守卫
function parse(input: unknown): User {
  if (typeof input === 'object' && input !== null && 'id' in input) {
    return input as User; // 收窄后断言，可控
  }
  throw new Error('Invalid user');
}
```

**反例**

```ts
// 🔴 用 any 绕过类型检查
const data: any = response;
(data as any).doAnything(); // 失去类型安全
```

### I-3 代码复用

- [ ] **重复逻辑抽离**：跨组件重复 → Service；模板格式化 → Pipe；DOM 行为 → Directive；纯逻辑 → utils。
- [ ] **纯函数工具**：无副作用、可测试的纯函数集中到 `utils/`。
- [ ] **组合优于继承**：横切行为用**指令 / 组合函数**复用，而非继承树。
- [ ] **模板复用**：`ng-template` / 微语法避免模板重复。
- [ ] **新控制流（v17+ 优先）**：`@if` / `@else`、`@for (item of items; track item.id)`、`@switch`；🚫 避免旧 `*ngIf` / `*ngFor`（新写法 tree-shakable 且不引入 NgModule）；`@empty` 处理空列表。

### I-4 复杂度控制

- [ ] **方法长度**：单个方法建议 ≤ 50 行，超出即拆分。
- [ ] **嵌套深度**：≤ 3 层，善用**卫语句（early return）**降嵌套。
- [ ] **单一职责（SRP）**：组件只管视图，逻辑下沉 Service / Store；一个类只承担一类职责。
- [ ] **Smart / Dumb 拆分**：容器组件管数据与副作用，展示组件纯 `@Input` / `@Output`。

**正例**

```ts
// ✅ 卫语句降嵌套
load(id: string): void {
  if (!id) return;
  if (this.cache.has(id)) { this.apply(this.cache.get(id)!); return; }
  this.fetch(id).subscribe(...);
}
```

**反例**

```ts
// 🔴 深层嵌套 + 多重职责
if (user) {
  if (user.active) {
    if (user.role === 'admin') {
      if (this.hasPermission(user)) { /* ... */ }
    }
  }
}
```

---

## L. 可维护性与可读性

- [ ] **目录结构**：`core/` / `shared/` / `features/` 边界清晰，无循环依赖（可用 `madge` / ESLint `no-cycle` 检测）。
- [ ] **注释与文档**：复杂逻辑、公共 API、非显然的业务规则有 JSDoc / 注释；README 说明模块职责。
- [ ] **命名语义**：变量 / 组件 / 服务命名直观反映意图，避免缩写与泛化名（`data`、`handle`、`util`）。
- [ ] **死代码**：删除未用文件、未用 import、废弃 API（启用 `noUnusedLocals` / `noUnusedParameters`）；标记 `@deprecated` 的逐步移除。
- [ ] **Magic Number / String**：集中定义为常量 / 枚举 / 令牌。

---

## O. 状态管理与数据流

### O-1 单向数据流

- [ ] `@Input` 向下传数据，`@Output`（`EventEmitter`）向上通信；🚫 禁止跨组件直接修改对方状态。
- [ ] 不可变更新：状态变更产生新引用，避免直接 mutate。

### O-2 状态管理选型

- [ ] 选型合理匹配规模：局部 UI 状态用组件变量 / Signals；跨组件共享用 Service + `BehaviorSubject` / Signals；全局复杂状态用 **NgRx / NGXS**。🚫 避免过度工程化（小项目强上 NgRx）。
- [ ] **NgRx 规范**：Reducer 为**纯函数**；Effect 处理**副作用**；Selector 派生**记忆化**数据；Action 语义清晰。
- [ ] **Signals**：派生用 `computed`，副作用用 `effect`（v19+ 也可用 `effect` 的 `injector` 作用域）；动态派生用 `linkedSignal`；服务端 / 异步数据用 `resource` / `rxResource`（v19+）；`signal.set/.update/.mutate` 语义清晰，避免直接 `mutate` 嵌套对象破坏可预测性；避免与 RxJS 混用造成心智负担。

### O-3 副作用隔离

- [ ] 业务逻辑集中在 Service / Effect / Store，组件不直接写 HTTP / 复杂流转。
- [ ] 副作用可追踪、可测试、可重试；避免在模板表达式里产生副作用。

**正例**

```ts
// ✅ 单向数据流 + 不可变更新
add(item: Item): void {
  this.items.update(list => [...list, item]); // Signal
}
```

**反例**

```ts
// 🔴 直接 mutate + 跨组件改状态
this.items.push(item);          // 违反不可变
otherComponent.data = newValue; // 违反单向流
```

### O-4 行操作契约（列表模块）

- [ ] **基类列表范式**：新增列表模块的行内写操作（状态切换、删除等）必须走行操作上下文的 `ctx.mutate`：成功自动 toast（`successMessage`）+ 静默刷新列表，失败自动错误提示（`errorMessage` 缺省「操作失败」），调用方不手写刷新与反馈代码。
- [ ] **独立列表范式**：未走 `BaseListPageComponent` 的独立列表（如 permission-tab）行内写操作必须「成功后本地 signal 更新 + 反馈」：成功 `notification.success(...)` + 本地 signal 更新，失败经 `handleAsyncError` 错误提示。
- [ ] 🚫 **禁止「调 API 后无后续动作」**：写操作成功后无 toast、无刷新、无本地更新，界面与数据不一致。
- [ ] 🚫 **禁止静默 `catch` 吞错**：`catch` 空处理或仅 `console.log`，失败对用户无感知。
- [ ] 🚫 **禁止行级操作触发全表 loading 遮罩**：行内写操作只允许行级反馈 + 静默刷新，不得整表 loading 闪烁。

**反例**

```ts
// 🔴 调 API 后无后续动作 + 静默 catch 吞错
this.api.toggleStatus(row.id).subscribe({ next: () => {}, error: () => {} });
```

---

## Q. 代码规范工具

- [ ] **ESLint**：`@angular-eslint`、`typescript-eslint`，规则含 `no-explicit-any`、`max-lines-per-function`、`cyclomatic-complexity`、`no-unsafe-*`。
- [ ] **Prettier**：与 ESLint 分工（Prettier 管格式，ESLint 管质量），解决冲突用 `eslint-config-prettier`。
- [ ] **Stylelint**：SCSS / CSS 规范，禁用裸色值、裸像素等（可与 `01` 的令牌约束联动）。
- [ ] **Git Hooks**：`husky` + `lint-staged` + `commitlint`，提交前校验。
- [ ] **CI 集成**：lint / format / test 进入流水线，阻断不合规合入。
- [ ] **自定义规则（加分）**：强制 `trackBy`、禁裸色值、禁 `innerHTML` 等工程规则。

**推荐 `package.json` scripts**

```json
{
  "scripts": {
    "lint": "ng lint && stylelint \"src/**/*.scss\"",
    "format": "prettier --write \"src/**/*.{ts,html,scss}\"",
    "audit": "npm audit"
  }
}
```

---

## 扫描信号（自动化优先）

| 信号 | 模式（示意） |
|---|---|
| `any` 滥用 | `: any\b`、`as any`、`any[]` |
| 超长 / 高复杂度 | AST：方法行数 > 50、圈复杂度 > 10 |
| 死代码 | 未用 import / 未用变量（`noUnusedLocals`） |
| 循环依赖 | `madge --circular`、`import/no-cycle` |
| 不规范提交 | 缺 lint-staged / husky / CI |

---

## 参考资料

- **质量**：[Angular Style Guide](https://angular.dev/style-guide)、TypeScript `strict`
- **状态**：NgRx、NGXS、Akita、Signals 官方文档
- **工具**：ESLint、Prettier、Stylelint、Husky、lint-staged、commitlint
- **架构**：Smart / Dumb Components、Clean Architecture for Angular

官方文档与本文件冲突时**以官方为准**。
