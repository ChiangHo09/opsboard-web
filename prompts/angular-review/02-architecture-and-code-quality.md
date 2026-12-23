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

- [ ] **命名规范**：
  - 类名 `PascalCase`，文件 `kebab-case`，选择器带**项目前缀**（如 `app-`、`clr-` 除外）。
  - 传统角色后缀包括组件 `.component.ts`、服务 `.service.ts`、指令 `.directive.ts`、管道 `.pipe.ts`。
  - Angular v20+ 提倡 "Intent over Role"（意图优先）命名风格（可去除 `.component.ts` / `Component` 等后缀，按意图命名如 `profile.ts`、`auth-store.ts`）。
  - **铁律**：必须优先遵循项目既有命名约定，不得在已有标准后缀的项目中强行去后缀，同一模块内禁止混用。
- [ ] **文件结构**：按 feature module 组织，`core/`（单例服务）、`shared/`（复用）、`features/`（业务）边界清晰。
- [ ] **纯 Standalone 架构**：Angular ≥ 21 必须采用纯 **Standalone Components** 架构（默认 `standalone: true`，按需 `imports`；禁止不必要的 `NgModule` 包装），仅在兼容遗留老旧库时隔离保留 `NgModule`。
- [ ] **原生 `<button>` 显式 `type`**：浏览器默认 `type="submit"`，非表单提交按钮必须显式 `type="button"`；漏写会导致表单外点击按钮意外触发提交。
- [ ] **组件规范与现代 Signal APIs**：
  - 一个文件一个组件；`public` / `private` 可见性明确。
  - 全面推荐使用 Signal-based `input()` / `input.required()`、`output()` 以及双向 `model()`，作为传统装饰器 `@Input()` / `@Output()` 的现代化升级路径。
  - `OnInit` / `OnDestroy` 等生命周期实现对应接口，或采用现代 `DestroyRef` / `takeUntilDestroyed` 处理清理。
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
- [ ] **Smart / Dumb 拆分**：容器组件管数据与副作用，展示组件纯输入输出（优先 Signal-based `input()` / `output()`，或传统 `@Input()` / `@Output()`）。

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

- [ ] 数据流向清晰：`input()` / `@Input` 向下传递数据，`output()` / `@Output` 向上通知事件，双向通信推荐 `model()`；🚫 禁止跨组件直接修改对方内部状态。
- [ ] 不可变更新：状态变更产生新引用，避免直接 mutate 原对象。

### O-2 状态管理选型与 Signals 规范

- [ ] **合理匹配规模**：局部 UI 状态用组件 Signals / 变量；跨组件共享用 Signal Store / Service + Signals / `BehaviorSubject`；全局复杂状态用 **NgRx / NGXS**。🚫 避免过度工程化（小项目强上 NgRx）。
- [ ] **Angular Signals 体系深入规范**：
  - **派生状态**：必须使用 `computed()`，保持纯函数计算、无外部副作用、自动记忆化。
  - **依赖重置的可写状态**：当可写状态依赖源 Signal 变更而需要动态重置（如切换用户时重置选中项）时，使用 `linkedSignal()`。
  - **异步数据获取**：优先使用 `resource()` / `httpResource()`（配合 `provideHttpClient`），将异步加载态与数据流原生纳入 Signal 响应式上下文，替代在组件生命周期中手写 `subscribe` 赋值与手动管理加载状态。
  - **`effect()` 使用边界与反模式**：
    - 🚫 **严禁在 `effect()` 中直接 `set()` / `update()` 其他 Signal**：会导致隐式级联依赖与可能的无限循环渲染；派生值应通过 `computed()` 计算。
    - `effect()` 仅限用于打日志、分析上报、外部非响应式 DOM 交互，或配合 `afterRenderEffect` 处理渲染后副作用。
    - 避免滥用 `untracked()` 掩盖错误的响应式依赖关系。
- [ ] **表单体系选型**：
  - 在 Angular 21/22+ 新项目中，优先推荐 **Signal Forms**，享受细粒度响应式与原生校验体验。
  - 复杂现有项目或遗留模块遵循 **Reactive Forms**，保持表单校验与控件状态的集中管理。
- [ ] **NgRx 规范**：Reducer 为**纯函数**；Effect 处理**副作用**；Selector 派生**记忆化**数据；Action 语义清晰。

### O-3 副作用隔离

- [ ] 业务逻辑集中在 Service / Effect / Store，组件不直接写 HTTP / 复杂流转。
- [ ] 副作用可追踪、可测试、可重试；避免在模板表达式里产生副作用。

**正例**

```ts
// ✅ 单向数据流 + 响应式 Signal 派生与更新
readonly items = signal<Item[]>([]);
readonly itemCount = computed(() => this.items().length);

add(item: Item): void {
  this.items.update(list => [...list, item]);
}
```

**反例**

```ts
// 🔴 反模式：在 effect 中修改 Signal + 直接 mutate 破坏单向流
this.items.push(item); // 违反不可变
effect(() => {
  const list = this.items();
  this.totalCount.set(list.length); // 严禁在 effect 中 set/update 其他 Signal，应使用 computed()
});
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
- [ ] **自定义规则（加分）**：强制 `trackBy` / `@for track`、禁裸色值、禁 `innerHTML` 等工程规则。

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
| `effect()` 中变更 Signal | `effect\([\s\S]*?\.(set|update)\(` |
| 遗留 `NgModule` 包装 | `@NgModule\(`（Angular ≥ 21 纯 Standalone 架构中非兼容性场景） |
| 手写 `subscribe` 替代 `resource` | `ngOnInit\(\)[\s\S]*?\.subscribe\(val => this\.`（纯读数据场景未采用 `httpResource` / `resource`） |
| 超长 / 高复杂度 | AST：方法行数 > 50、圈复杂度 > 10 |
| 死代码 | 未用 import / 未用变量（`noUnusedLocals`） |
| 循环依赖 | `madge --circular`、`import/no-cycle` |
| 不规范提交 | 缺 lint-staged / husky / CI |

---

## 参考资料

- **Angular 官方指南**：
  - [Angular Style Guide](https://angular.dev/style-guide)
  - [Components Guide](https://angular.dev/guide/components)
  - [Signals Guide](https://angular.dev/guide/signals)
  - [Signal Inputs](https://angular.dev/guide/signals/inputs)
  - [Signal Forms](https://angular.dev/guide/forms/signals)
  - [HTTP Client & Resources](https://angular.dev/guide/http)
- **质量**：TypeScript `strict` 模式
- **状态**：Angular Signals、NgRx、NGXS、Akita
- **工具**：ESLint（`@angular-eslint`）、Prettier、Stylelint、Husky、lint-staged、commitlint
- **架构**：Standalone Components、Smart / Dumb Components、Clean Architecture for Angular

官方文档与本文件冲突时**以官方为准**。
