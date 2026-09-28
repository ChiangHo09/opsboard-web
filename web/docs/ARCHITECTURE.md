# 架构设计（web/）

> 本文档是 `MIGRATION_PLAN.md` 第 4 章「目标架构」的浓缩版，迁移过程中与总纲同步维护。

## 技术栈

| 项                  | 版本                               | 说明                                                      |
| ------------------- | ---------------------------------- | --------------------------------------------------------- |
| Angular             | ^21.2                              | standalone 组件、zoneless、signals、Vitest                |
| TypeScript          | ~5.9                               | Angular 21 要求 `>=5.9 <6.0`                              |
| Clarity             | @clr/angular ^18.3 + @clr/ui ^18.3 | 不装 @clr/icons 与 @cds/core                              |
| Angular CDK         | ^21.2                              | Clarity v18 弹层类组件依赖                                |
| @angular/animations | 21.2.22（锁定）                    | Clarity v18 运行时依赖；Angular 22 起废弃，后续升级时替换 |
| 测试                | Vitest（Angular 21 默认）          | Karma 已弃用                                              |

## 目录树与分层

```
web/src/app/
├── core/                  # 单例服务（不导入 shared/features）
│   ├── http/              # 函数式拦截器：authInterceptor / errorInterceptor
│   ├── auth/              # AuthService、authGuard、permissionGuard
│   ├── error/             # 全局 ErrorHandler、路由级错误组件
│   ├── logging/           # LoggerService（生产静默）
│   └── layout/            # App Shell 布局（V6 静态扫描锚点，目录必须存在）
├── shared/                # 可复用资源（可导入 core 的类型/工具，不导入 features）
│   ├── components/        # native / wrap / custom 三层组件
│   ├── directives/
│   ├── pipes/             # sanitizeHtml（DOMPurify）/ goNullTime / chipClass
│   ├── models/            # API 类型（与后端契约逐字段一致，禁止改字段名）
│   └── utils/             # formatters / session / error-handler / audit-log-mapper
├── features/              # 业务域（依赖方向：features → shared；HTTP 走 core 拦截器）
│   ├── auth/ dashboard/ changelog/ tickets/ servers/ customers/
│   ├── projects/ maintenance/ stats/ labs/ settings/
├── app.component.ts
├── app.routes.ts          # 12 条路由，全部 loadComponent 懒加载
└── app.config.ts          # provideRouter / provideHttpClient / ErrorHandler / 环境
```

## 分层规则（ARCH-）

- 依赖方向：`features → shared → core`，禁止反向（ARCH-01/02）
- 单例服务进 `core/`，可复用 UI 进 `shared/`，业务域进 `features/`
- 组件：standalone + OnPush + signal 输入（COMP-03/04/05）
- 状态管理：NgSignals 优先（ARCH-03）；服务端状态经各 feature 的 service signal 化，不引入完整 NgRx
- HTTP：统一走 `authInterceptor`（token 注入/401 刷新重放/单飞）与 `errorInterceptor`（错误分流）（ARCH-04）
- 守卫：Functional Guard（ARCH-05）

## 通用模式

- **标签页页头操作按钮（Action Hoisting）**：外层 tabs 页面组件 `implements TabActionsContext` 并在 `providers` 写 `{ provide: TAB_ACTIONS_CONTEXT, useExisting: <HostComponent> }`，页面页头放 `<h2 class="page-title">` + `<app-page-header-actions>` 内用 `*ngTemplateOutlet` 渲染已注册模板；各 tab 组件只写 `<ng-template appTabActions>…按钮…</ng-template>`（`TabActionsDirective` 自动注册/注销）。`BaseListPageComponent` 传 `[hoistActionsToPageHeader]="true"` 即走同一通道，无 context 时自动回退页内标题栏。实现见 `shared/components/tab-actions.directive.ts`、参照 `features/settings/settings-page.component.ts`。

## 列表模块行操作范式

行内写操作（状态切换、删除等）成功后必须「自动更新 + 反馈」，失败必须错误提示，按列表形态二选一：

- **基类列表范式**（`BaseListPageComponent` + `app-data-table` 行操作模板）：写操作走行操作上下文 `RowActionContext<T>` 的 `ctx.mutate`，成功自动 toast + 静默刷新（无全表遮罩），失败自动错误提示（`errorMessage` 缺省「操作失败」），调用方不写刷新与反馈代码
- **独立列表范式**（未走基类的独立列表，如 `features/settings/tabs/permission-tab`）：成功后本地 signal 更新 + `notification.success(...)` 反馈，失败经 `handleAsyncError` 错误提示

最小示例（基类列表）：

```ts
ctx.mutate(() => api.writeOp(row.id), { successMessage: '已更新', errorMessage: '操作失败' });
```

反模式清单：

- 忘记刷新：调 API 成功后无 toast、无刷新或本地更新，界面与数据不一致
- 静默吞错：`catch` 空处理或仅 `console.log`，失败对用户无感知
- 全表 loading 闪烁：行级操作触发整表 loading 遮罩，只允许行级反馈 + 静默刷新

## 样式与移动端预留（STYLE- / V6）

- 只消费 Clarity Design Token（`--clr-*`），禁止硬编码颜色/字号/魔法断点
- `@media` 仅允许出现在 `src/styles/_responsive.scss`（自检脚本 Check 6 扫描 src 下所有 scss）
- 布局统一走 `core/layout` App Shell；业务组件不控制整体布局
- 组件预留移动端扩展位：源码注释打标 `// mobile: pending`

## 环境与联调

- `src/environments/environment.ts`：`apiUrl: '/api'`
- 开发联调：`ng serve --proxy-config proxy.conf.json`，代理到 Go 后端 `http://localhost:8080`
- 生产：构建产物由 GoFrame 静态资源路径服务（切换细节见 migr/t10）

## 验证命令

```bash
npx ng build                 # 全量构建
npx ng test --coverage       # Vitest + 覆盖率（行覆盖 ≥70%，关键路径 ≥90%）
npx ng lint                  # ESLint（angular-eslint）
npm run lint:scss            # Stylelint
npm run format:check         # Prettier
node scripts/selfcheck.mjs   # 迁移文档自检（校验根目录 MIGRATION_PLAN.md）
```
