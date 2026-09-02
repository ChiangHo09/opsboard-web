# T01：应用基础设施（路由 / 拦截器 / 环境注入 / Auth 状态 / 错误 / 日志）

> 对应 `MIGRATION_PLAN.md` 2.1.1~2.1.6 · 前置 T00 · 预估 2 人日

## 状态

- [x] 2.1.1 路由表（R-01~R-12 + 懒加载 + 守卫）
  - 证据：app.routes.ts 12 条路由全部 loadComponent 懒加载（/login、/app/* 10 个子路由含 settings/:tab?、兜底 **），authGuard + permissionGuard 挂 /app 父级；页面为占位组件（PlaceholderPageComponent + route data.title），t04~t08 替换指向；单测覆盖守卫重定向/放行/子路由映射；done:2026-09-02
- [x] 2.1.2 HTTP 拦截器（token 注入 / 刷新 / 401）
  - 证据：authInterceptor（Bearer 注入、401 → AuthService.refreshOnce 单飞 → 重放、认证端点与锁屏态跳过）+ errorInterceptor（HTTP 层错误 → ApiError + 分流通知、401 与锁屏态静默）；HttpContextToken SKIP_TOKEN_REFRESH / SKIP_ERROR_HANDLING 传递请求级标记；ApiClient 对位 client.ts 解包 ApiResponse + 业务码分流；单测覆盖 token 注入/刷新重放/并发单飞/刷新失败清会话/409000 分流/锁屏静默；done:2026-09-02
- [x] 2.1.3 环境注入
  - 证据：src/environments/environment.ts（production/apiUrl '/api'，InjectionToken ENVIRONMENT 可测注入）+ proxy.conf.json 代理 /api → http://localhost:8080（对位 react-web next.config.js rewrites）；done:2026-09-02
- [x] 2.1.4 Auth 状态服务
  - 证据：AuthService（NgSignals：user/permissions/isSessionLocked/isLoading + isAuthenticated computed；hasPermission 仅 *:* 通配符；login/loadCurrentUser/logout/triggerSessionTimeout/initialize）；IdleTimeoutService（5 类活动事件 + 5s 轮询 + 可见性切回立即检查，60 分钟超时锁定）；sessionLocked 持久化 sessionStorage 防 F5 绕过；锁定态 getMe 401 不登出（Bug 1 契约）；单测 7 项全过；done:2026-09-02
- [x] 2.1.5 错误边界
  - 证据：GlobalErrorHandler（未捕获异常 → 日志 + 通知，不白屏）注册于 app.config；根组件实现锁定时卸载整棵应用树（isSessionLocked ? overlay : router-outlet）；done:2026-09-02
- [x] 2.1.6 日志服务
  - 证据：LoggerService 四级（debug/info/warn/error）开发输出、生产静默；eslint no-console 全局 error、仅 core/logging 豁免（保证 Logger 是唯一 console 出口）；done:2026-09-02

## 前置依赖

T00 完成（工作区 + Clarity 可用）。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| 12 条路由可导航，未登录跳 `/login` | 手动访问受保护路由被重定向 |
| 请求自动带 Bearer token，401 自动刷新重放 | 对 `/api/auth/me` 发真实请求验证 |
| 刷新并发去重 | 模拟 3 个并发 401 只触发 1 次 refresh |
| 权限守卫按 ROUTE_PERMISSION_MAP 拦截 | 无权限路由跳转并提示 |
| 全局错误兜底 | 抛出异常不白屏，有统一错误界面 |

## 实施步骤

### 1. 环境注入（2.1.3）

- `src/environments/environment.ts`：`apiUrl: '/api'`（开发环境经 devserver proxy 转发后端端口，`proxy.conf.json` 参考后端实际监听地址）
- react-web 通过 `NEXT_PUBLIC_API_BASE_URL` 注入，Angular 改为 `environment.apiUrl`，生产构建可再用替换脚本切换

### 2. HTTP 拦截器（2.1.2）——核心任务

逐行为对齐 `react-web/src/api/client.ts`，以下契约不可丢：

- **token 注入**：`Authorization: Bearer <accessToken>`，除 `/auth/login`、`/auth/challenge` 外全部附加
- **401 处理**：拦截 401 → 调 `POST /auth/refresh` → 成功后重放原请求；刷新失败 → 广播会话过期事件
- **并发去重**：refresh 必须单飞（复刻 client.ts 的 `refreshPromise` 单例模式），避免多请求并发触发多次刷新
- **锁屏契约**：锁定操作调 `POST /auth/lock`；refresh token 携带 `session_version` claim，服务端按版本吊销旧会话（H1 方案 B 修复后的行为，禁止引入已删除的加密逻辑）
- **全局错误事件**：client.ts 的 `API_ERROR_EVENT` → Angular 改为错误分流进 `NotificationService`（t03 提供）或全局 `ErrorHandler`
- 实现：函数式拦截器 `authInterceptor` + `errorInterceptor`（`HttpInterceptorFn`）

### 3. 路由表（2.1.1）

- `app.routes.ts`：R-01 `/login`、R-02 `/app/dashboard`、R-03 `/app/servers`、R-04 `/app/customers`、R-05 `/app/projects`、R-06 `/app/tickets`、R-07 `/app/maintenance`、R-08 `/app/changelog`、R-09 `/app/settings`（含 7 个子路由）、R-10 `/app/stats`、R-11 `/app/labs`、R-12 兜底 `**`
- 全部 `loadComponent` 懒加载
- `authGuard`（canActivate）+ `permissionGuard`（对照总纲 3.4 `ROUTE_PERMISSION_MAP`）
- 路由权限映射从 `react-web/src/constants/permissions.ts` 平移，权限常量字符串逐字一致（实际格式为 `menu:dashboard`、`menu:servers`、`settings:user`、`settings:rbac`、`version_log:view` 等——见 react-web/src/constants/permissions.ts，与后端 RBAC code 一致）

### 4. Auth 状态服务（2.1.4）

- `AuthService` + NgSignals：`user`、`permissions`、`isSessionLocked` signals
- `hasPermission(p)`：**只保留 `*:*` 通配符逻辑**（安全契约：服务端已移除 `system:manage` 语义，前端不复活）
- 会话超时：`INACTIVITY_TIMEOUT`、事件监听刷新（对照 `AuthContext.tsx`）、`SESSION_LOCKED_KEY` 存储策略保持 sessionStorage
- `SessionExpiredOverlay` 的「卸载整棵应用树」渲染策略在根组件层实现

### 5. 错误边界（2.1.5）

- 全局 `ErrorHandler` 实现：未捕获异常 → 日志服务 + 通知服务
- 路由级错误组件（ErrorBoundary 语义），在 `app` 布局下提供

### 6. 日志服务（2.1.6）

- `LoggerService`：开发环境输出 console，**生产环境静默**（M3/M9 契约：生产不输出敏感信息）
- 统一导出 debug/info/warn/error 四级

## 隐性契约

- refresh token 的 `session_version` 吊销机制（见上，实现时对照后端 `api/auth/v1` 路由确认字段名）
- 拦截器跳过登录/challenge 请求，避免死循环
- 权限仅用于前端 UX，后端才是真正防线——守卫只做跳转保护，不做安全依赖

## 证据

- 验证命令输出（2026-09-02）：`npx ng build` 通过（app-shell / placeholder 独立 lazy chunk，initial 1.29 MB）；`npx ng test` 9 files / 30 tests 全过（拦截器/守卫/AuthService 关键路径全覆盖）
- 实现文件清单：core/http/（api-error.ts、api-client.service.ts、auth.interceptor.ts、error.interceptor.ts）、core/auth/（auth.service.ts、auth.guard.ts、auth.service.spec、idle-timeout.service.ts、permissions.ts、session-expired-overlay.component.ts）、core/error/global-error.handler.ts、core/logging/logger.service.ts、core/layout/app-shell.component.ts、core/notify/notification.service.ts（最小 signal 存储，UI 呈现由 t03 补全）、shared/models/api.ts 与 user.ts（t02 提前部分，拦截器硬依赖 ErrorCode/ApiResponse）
- 环境备注：Node v26 非 Angular 21 官方支持版本（EBADENGINE 警告，构建测试正常）

## 回退

本任务只新增 `web/src/app` 内基础设施文件，不影响 `web/` 之外任何内容；出错按文件回退即可。
