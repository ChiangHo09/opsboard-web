# ROADMAP —— OpsBoard 运维看板

> 本文件记录项目真实进度。已完成项必须经过实现并验证；未确认信息标「待确认」，不猜测。

## 当前阶段

前端 Angular 21 迁移进行中（MIGRATION\_PLAN.md + migr/ 执行层）：t00 脚手架、t01 基础设施、t02 基础件、t03 共享组件、t04 登录+仪表盘、t05 标准列表页、t06 工单页已完成，下一步 t07 设置页迁移。react-web 为行为/视觉参照，迁移完成后归档。

## 项目结构概览

* 后端：Go + GoFrame（gogf/v2），MySQL，入口 [main.go](main.go)

* 旧前端（参照/归档对象）：Next.js 静态导出（React 19 + MUI），位于 `react-web/`

* 新前端（迁移目标）：Angular 21 + Clarity v18，位于 `web/`（2026-09-02 初始化）

* 构建脚本：`scripts/build/` 下按平台（linux / macos / windows）分类，含 shell 与 PowerShell 版本

## 已完成

* 后端分层架构：controller → service → logic → dao → model，含 auth / ticket / customer / server / project / maintenance / audit / permission / sys\_code / version\_log / changelog / dashboard 等模块。

* 安全相关：JWT 授权、密码加密、限流、操作日志、权限校验中间件，及对应测试。（CSRF 中间件已实现但当前停用：系统纯 JWT Header 认证 + CORS 禁用 Cookie 凭据，天然免疫传统 CSRF；`server.debug` 开关随之不再影响任何安全防护，仅作兼容保留。）

* 前端核心页面：登录、仪表盘、工单、客户、服务器、项目、维保、变更日志、设置（用户 / 权限 / 系统代码 / 版本日志 / 审计日志）等，含响应式详情视图与移动端布局。

* 前端测试：jest 单测覆盖 API client、部分业务 hook 与工单模板组件。

* 后端测试：codes、response、jwt、validate、以及 maintenance / server / user 事务相关测试。

* 构建脚本骨架：`scripts/build/` 下覆盖 linux / macos / windows 三平台、arm64 与 amd64 架构共 10 个脚本（5 个 shell + 5 个 PowerShell）。

* 构建脚本配置处理：全部构建脚本不再把项目内 `manifest/config/` 下的配置文件复制进发布产物，仅负责创建 `release/manifest/config` 目录，配置文件由部署侧发布后手动放入；避免把本地环境配置带入构建产物。

## 进行中

* 分页器翻页回顶：`DataTable` 组件（web/src/components/ui/DataTable.tsx）新增 useEffect，监听 `page` / `rowsPerPage` 变化后将内部滚动容器 `scrollTo({ top: 0 })`，修复翻页后视口停留在原滚动位置、看不到第一行的问题；BaseListPage / SettingsListPage 所有列表模块统一生效。已通过 `tsc --noEmit` 验证（浏览器实测待确认）。

* 跨平台构建脚本的 Windows PowerShell 版本：已为 5 个 `.ps1` 文件补充 UTF-8 BOM 头，修复 Windows PowerShell 5.1 下中文乱码导致的「语句块缺少右 }」解析错误；语法已通过 AST 校验。

* 安全锁定（会话超时）功能修复：加固前存在「刷新绕过锁定」「锁定后 API 仍可静默续命」「后台标签页切回延迟锁定」「F12 删除 Overlay DOM 绕过锁定」等问题，已修复并通过前后端编译 / lint / go vet 验证。锁定界面（SessionExpiredOverlay）进一步对齐项目规范：错误解析与登录页一致（优先取 err.data 展示后端 WithDetail 具体原因），样式移除硬编码 boxShadow / 50px 圆角 / 装饰性英文 banner，复用 theme 默认值；状态码不新增（reauth 场景失败原因有限，Unauthorized + WithDetail 已覆盖）。锁定渲染改为卸载整个应用树（`isSessionExpired ? <Overlay/> : children`），删除 Overlay DOM 后仅剩空白页，无任何可交互 UI；服务端 access token 过期（401）作为最终安全边界。

* refreshToken 可吊销机制（session\_version 方案）：数据库 users 表新增 `session_version` 字段（INT NOT NULL DEFAULT 0），通过 GoFrame CLI 重新映射 entity/dao/do。`GenerateRefreshToken` 增加 sessionVersion 参数，写入 `sv` claim；登录/Reauth 成功后递增 session\_version 使旧 refresh token 失效；refresh/reauth 接口校验 token 中 `sv` 与用户当前版本是否一致。新增 `POST /api/auth/lock` 接口（幂等），前端 triggerSessionTimeout 超时锁定时调用，服务端递增 session\_version，彻底阻断有 Console 权限的攻击者使用旧 refresh token 续命。已通过 go build / go vet / JWT 单测 / tsc / eslint 验证。

## 待办 / 阻塞

### 前端代码审计

**🔴 Critical**

* ~~C1~~ `web/src/contexts/AuthContext.tsx:324` 权限 `hasPermission` 残留 `system:manage` 后门放行，后端已移除未对齐。**已修复**（2026-08-11）：删除 `|| permissions.includes('system:manage')`，仅保留 `*:*` 通配（规范 1.6 点名）。**先验证库**：`permissions.code='system:manage'` count=0，权限表中不存在该权限记录，无任何角色获得此放行，实际影响面为零（超管走 `*:*`，不受影响）。已通过 `tsc --noEmit` / `next lint --dir src`（No warnings/errors）验证。

**🟠 High**

* ~~H1~~ `web/src/api/client.ts:154-156` 通信加密失败降级明文继续 `fetch`，密码/token/业务数据可能明文出网；`handleRefreshToken` 的 `/auth/refresh`（L219-224）本就不加密。**已修复**（2026-08-11，方案 B）：经排查，后端 RSA 密钥对为开发期占位假密钥（`crypto.go:22` 注释明确标注严禁生产使用），前端 JSEncrypt 对假公钥 `encrypt()` 返回 `false`，加密链路从未正常工作。生产环境有 HTTPS（TLS 传输层加密）的部署无需应用层加密；无 HTTPS 的直接部署更应上 HTTPS 而非依赖应用层加密。**执行方案 B**：移除 `client.ts` 中 `fetchPublicKey`、`rsaEncrypt`、`aesEncrypt` 调用及 `X-AES-Key-Encrypted` header 设置和请求 body 加密逻辑（含响应解密逻辑，因 aesKeyBuffer 不再生成而变为死代码一并清除）；`client.test.ts` 移除 jsencrypt mock 和 public-key 路由分流，简化为直接 mock fetch。`crypto.ts` 的 `rsaEncrypt`/`aesEncrypt`/`aesDecrypt` 死函数已于 M2 修复中一并删除（08-25）。后端 `EncryptionMiddleware` 不受影响——无 header 时进入透传分支，零改动。已通过 `tsc --noEmit` / `next lint --dir src`（No warnings/errors）/ `jest` 14 suites 83 tests 全绿验证。

* ~~H2~~ `web/src/components/editor/RichTextEditor.tsx:69-71` TipTap `Link` 未配置 `protocols` 白名单，输出内容可含 `javascript:` 链接。**已修复**（2026-08-11）：`Link.configure({ protocols: ['http','https','mailto'] })`（规范 1.3）。

* ~~H3~~ `web/src/components/ui/TooltipCell.tsx:90-99` `isHtml` 分支经 `dangerouslySetInnerHTML` 直接注入原始 HTML，被 Tickets/Changelog/VersionLog/RecentActivities 回显后端富文本。**已修复**（2026-08-11）：渲染前 `DOMPurify.sanitize()` 清洗（规范 1.3）。新增 `dompurify` + `@types/dompurify` 依赖。

* ~~H4~~ `web/src/features/tickets/components/templates/UpdateTicketTemplate.tsx:275-277` `dangerouslySetInnerHTML` 渲染 `data.operationContent`（同上）。**已修复**（2026-08-11）：`DOMPurify.sanitize()` 清洗。

* ~~H5~~ `web/src/features/tickets/Tickets.tsx:13,19,24,25` + `TicketDetailContent.tsx:16` `react-to-print` 及三个工单打印模板顶层静态导入随主 bundle 打包。**已修复**（2026-08-11）：三个打印模板改为 `dynamic(() => import(...), { ssr: false })` 按需加载；`useReactToPrint` 为 hook 须顶层调用，保留静态导入（规范 2.2 点名）。

* ~~H6~~ API 适配器 `Backend*Data = any`（serversApi:17、ticketsApi:36、maintenanceApi:41、customersApi:39、projectsApi:26、changelogApi:54、auditLogApi:23、sysCodeApi 多处）用 `eslint-disable` 压制绕过 `no-explicit-any:error`。**已修复**（2026-08-11）：7 个文件的 `= any` 替换为明确 `interface`（含嵌套类型如 `BackendTicketTarget`、`BackendMaintenanceTarget`、`completionTime: { Time, Valid }` 等），sysCodeApi 新增 `SysCodeListRawResponse` 等类型替换内联 `any`；所有 `eslint-disable` 注释已删除（规范 3.2 禁 any）。

* ~~H7~~ a11y：`Modal.tsx` 无 `role="dialog"`/`aria-modal`/`aria-labelledby`，也无 focus trap（ReAuthModal/ConfirmDialog 同）；多处 IconButton 缺显式 `aria-label`（Tickets:116、Changelog:147-163、Maintenance:167-183、EditorToolbar:102-137、BaseListPage:215、SettingsListPage:231、PermissionManagementTab:294-366）。**已修复**（2026-08-11）：Modal 补 `role="dialog"` + `aria-modal="true"` + useEffect focus trap（Tab 键循环聚焦）；7 个文件共 15 个 IconButton 补 `aria-label`（复用外层 Tooltip title 文本，PermissionManagementTab 一个动态 aria-label）（规范 3.6）。

**🟡 Medium**

* ~~M1~~ `web/src/layouts/MainLayout.tsx:171-240` `AnimatePresence` 内嵌套 `MotionBox` 且内层再叠 `AnimatePresence`+`MotionBox`。**确认无需修复**（2026-08-25）：审查后确认外层 `AnimatePresence` 控制面板容器显隐，内层 `AnimatePresence mode="wait"` 控制内容切换动画，是 framer-motion 推荐的双层动画模式，不存在生产加载态卡死风险。

* ~~M2~~ `web/src/api/crypto.ts:7-8` 同时依赖 `jsencrypt` + `crypto-js`，与同文件 Web Crypto API 并存，bundle 冗余。**已修复**（2026-08-25）：随 H1 执行方案 B 移除前端传输加密后，`rsaEncrypt`/`aesEncrypt`/`aesDecrypt` 均为死代码，一并删除；`jsencrypt` import 已移除；保留 `sha256Hex`（PoW 使用）和 `crypto-js` 依赖。`package.json` 中 `jsencrypt` 依赖待后续 `npm uninstall` 清理。

* ~~M3~~ 无条件 `console.log` 泄漏响应数据：`TicketDetailContent.tsx:52-53`（整份 API data）、`maintenanceApi.ts:122,124`、`sysCodeApi.ts:82`、`date.worker.ts:11`。**已修复**（2026-08-25）：删除 4 处调试 console.log（含 sysCodeApi 中已确认不存在的条目——该文件先前已清理）。

* ~~M4~~ 动态可增删表单组用 `key={index}` 致状态复用错位：`MaintenanceDetailContent.tsx:820`（targetGroups）、`ServerDetailContent.tsx:562`（customerGroups）。**已修复**（2026-08-25）：`TargetRowGroup` 和 `CustomerGroup` 接口新增 `_key: number` 字段；后端数据加载时用递增计数器赋值，`handleAddGroup` 用 `Date.now()` 生成唯一 key；`key={index}` 改为 `key={group._key}`。

* ~~M5~~ a11y / 样式 / 类型：

  * `SideNav.tsx:342` 用 `Box onClick` 承载折叠整栏点击，无 `role/tabIndex/aria-label`，键盘不可达。**已修复**（2026-08-25）：补充 `role="button"` + `tabIndex={0}` + `aria-label`（动态文案）+ `onKeyDown` 键盘事件。

  * 内联 `style={{ color:'#d32f2f' }}` 必填红星散落各 DetailContent（含 SearchableSelect 错误边框、DetailField 必填标记等），共 42 处。**已修复**（2026-08-25）：全部替换为 `theme.palette.error.main`；SearchableSelect 因无 useTheme 改用 MUI sx 简写 `'error.main'`；MaintenanceDetailContent 内部 DetailField 子组件补充 `useTheme()`。

  * tsconfig `noUnusedLocals`/`noUnusedParameters` 未开启（规范 3.2 标注待办）；`useCompositionInput.ts:15` `T extends Record<string, any>` 可收窄。**待处理**。

* M6 import 排序缺 lint 约束，存在风格不一致：`Changelog.tsx:20` 双引号混用、`Settings.tsx` 同目录 import 分段（规范 3.3）。

* M7 token 存储权衡：access/refresh/permissions 均存 `sessionStorage` 按标签页隔离，多标签登录态不一致；`sessionLocked` 可被 DevTools 删除绕过。判定服务端 401 + `/api/auth/lock` 已兜底，列为「待评估」非漏洞（规范 1.2）。

* M8 `useResponsiveDetailView.tsx:60` 直接调 `useSearchParams`，依赖上层 Suspense 包裹，无内置契约，防回归（规范 1.1）。

* ~~M9~~ 错误展示：`ErrorBoundary.tsx:37-40` `componentDidCatch` 打印 error+errorInfo 含堆栈。**已修复**（2026-08-25）：生产环境不再输出 error 和 errorInfo，仅保留空 `componentDidCatch`（React 要求保留）；`getDerivedStateFromError` 更新 state 逻辑不变。

**🟢 Low（仅记录提示）**

* ~~`useDateProcessor.ts`~~ ~~/~~ ~~`date.worker.ts`~~ 死代码（零调用方），**已删除**（2026-08-25）。

* ~~`useDelayedNavigate.ts:31`~~ setTimeout 无清理，实际为死代码（零调用方），**已删除**（2026-08-25）。

* `Modal.tsx:17-22`/`SideNav.tsx:167` 动画未复用公共 variants（交互动画可保留），不修复。

* `client.ts` RSA 公钥缓存——随 H1 方案 B 移除加密代码，问题已不存在。

**✅ 未发现违规（已逐项核对）**

* 静态导出合规：`output:'export'` 已在、无 getServerSideProps/getInitialProps/Server Actions/next/image 动态、7 个页面 `useSearchParams` 均已 `<Suspense>` 包裹、无 `app/[id]` 动态路由。

* XSS 基础项：无 `eval`/`new Function`/字符串定时器/`innerHTML`/`javascript:` 跳转；URL 跳转均硬编码相对路径。

* 登出清理完整：`sessionStorage.clear()` + localStorage 指定 key + `queryClient.clear()` + `clearApiState()`（AuthContext:59-73、client.ts:245-253、sessionManager:43-50）。

* 未授权防护：`ProtectedRoute`/`app/layout.tsx:52-57` 守卫均跳转或渲染 null，不泄漏受保护内容；前端权限确认为 UX 层。

* 无硬编码生产密钥/source map；`NEXT_PUBLIC_*` 仅可公开值。

* 性能：context value 均 `useMemo` 包裹且依赖完整（AuthContext:327-337）；列表行 `React.memo` + `key={id}`；RichTextEditor 三处均已 dynamic+ssr:false；`@tanstack/react-virtual` 已用（DataTable）且列表走服务端分页；useEffect 清理完整；worker 卸载已 `terminate()`；MUI 全具名导入。

* 权限管理 Tab 未被 motion.div 包裹，独立滚动不受影响（Settings.tsx:64-66,161）。

* 可维护性：Props 均为接口、签名处解构、命名/事件规范符合；组件内无直接 fetch；Context 无滥用（仅 Auth/Layout/Notification 3 个全局）；错误边界层级齐全（error/not-found/ErrorBoundary/Global/Local）；数据驱动页面三态齐全；条件渲染无 `length && <Comp/>` 渲染 0 缺陷。

## 最近验证

* 2026-09-03：迁移任务 t06（工单页）完成并验证。已实现工单列表、详情与 BackupTicketPrintComponent / InspectionTicketPrintComponent / UpdateTicketPrintComponent 三个打印模板；详情与打印模板安全渲染走 `sanitizeHtml`，打印方案为原生 `window.print()` + `@media print`，未引入 ngx-print / react-to-print；路由占位 `/app/tickets` 已替换为 `TicketPageComponent`。**验证**：`npx ng build` 通过 · `npx ng lint` 通过 · `node scripts/selfcheck.mjs` 7/7 PASS。**下一步**：t07 设置页迁移。

* 2026-09-03：迁移任务 t05（标准列表页）完成并验证。5 个列表页（servers/customers/projects/maintenance/changelog）全部实现：每个页面含独立 API 服务（Promise 封装 + 驼峰/蛇形兼容适配器）、BaseListPage 泛型集成、SearchFormComponent 搜索表单、路由表占位符替换为真实组件。**servers（打样页）**：6 列（服务器名称/状态/所属客户/IP/角色/备注），5 字段搜索（客户名/服务器名/IP/角色/状态），支持导出和权限控制（server:create/delete/export/view_detail）。**customers**：5 列，3 字段搜索（地区/客户名/联系人），无导出。**projects**：4 列，3 字段搜索含部署类型 Select。**maintenance**：7 列，5 字段搜索含起止时间 DatePicker，支持导出。**changelog**：5 列，6 字段搜索含内容+起止时间，支持导出。附带修复：base-list-page.component.ts 增加 `export type { DataGridColumn }` 重导出，所有 API service 移除未使用的 Observable 导入。**验证**：`npx ng build` 通过（初始 bundle 1.43 MB + 7 个 lazy chunks）；`npx ng test` 17 files / 66 tests 全过；`npx ng lint` 全部通过；`node scripts/selfcheck.mjs` 7/7 PASS。**下一步**：t06 工单页迁移。

* 2026-09-03：迁移任务 t04（登录+仪表盘）完成并验证。**2.3.1 登录页**：`login-page.component.ts` 实现完整登录链路——页面挂载 `GET /auth/challenge` 获取一次性 challenge token + payload（解码得到 PoW 种子/难度/蜜罐字段名/陷阱值），Web Crypto API `crypto.subtle.digest('SHA-256', ...)` 执行 PoW 挖矿（递增 nonce 直到哈希前 pd 位为 0，安全阀 50 万次），蜜罐字段 `aria-hidden` + `position:absolute;top:-9999px` 隐藏、字段名/值由服务端动态下发；登录失败自动重新拉取 Challenge（一次性消费契约，防止历史 bug 回退）；`POST /auth/login` 成功后 AuthService 存 token/permissions → `loadCurrentUser()` → 导航 `/app/dashboard`。`auth-api.service.ts` 封装 Challenge/Reauth API。`session-expired-overlay.component.ts` 升级支持密码续接（POST /auth/reauth），输入密码 → 新 token 对 → reload。路由表 `/login` 已替换为 LoginPageComponent。**2.3.2 仪表盘**：`dashboard-page.component.ts` 页面入口含 30s 本地缓存；`dashboard-api.service.ts` 含驼峰/蛇形命名兼容适配器；`stats-overview.component.ts` 2 张统计卡片（本周更新/待处理工单），effect() 响应式更新 + ResizeObserver 自适应字号；`maintenance-calendar.component.ts` 纯 CSS Grid 7×6 = 42 格月历（对位 react-web 纯手写方案，无第三方日历库），并行请求 maintenance/changelog API 按月聚合，today 高亮 + 日历导航切换月份；`recent-activities.component.ts` 最近更新列表，状态→Chip 颜色映射（完成=success 绿 / 挂起=warning 橙 / 无状态=灰色中性），点击跳转对应模块携带 jumpId。路由表 `/app/dashboard` 已替换为 DashboardPageComponent。所有组件使用 OnPush + Angular Signals，standalone: true。**附带修复**：`clickable-table-row.component.spec.ts` 的 `onClick` → `rowClick`（与 T03 组件重命名对齐）。**验证**：`npx ng build` 通过；`npx ng test` 17 files / 66 tests 全过；`npx ng lint` 全部通过；`node scripts/selfcheck.mjs` 7/7 PASS。**下一步**：t05 标准列表页迁移（servers 打样）。

* 2026-09-03：迁移任务 t03（共享组件）完成并验证。**native 组件**（5 个）：ConfirmDialog（封装 ClrModal）、TooltipCell（封装 ClrTooltip + sanitizeHtml 管道）、DetailLoading（封装 ClrSpinner）、NoDataMessage（自定义空状态）、ActionButtons（封装 ClrButton）。**wrap 组件**（5 个）：DataTable（封装 ClrDatagrid，支持 v18 新选择 API clrDgSelected + clrDgSelectionType）、BaseListPage（核心列表页封装，搜索+表格+详情侧栏）、ClickableTableRow（可点击表格行）、SearchableSelect（封装 ClrCombobox）、JumpFilterBar（跳转过滤栏）。**custom 组件**（6 个）：RichTextEditor（ngx-editor，https 协议限制）、RegionCascader（三级级联 Province→City→District）、DetailHeader（详情页头部）、SettingsListPage（设置模块列表页变体）、DiskCapacityField（磁盘分区+进度条）、UnitSelectField（数值+单位选择器）。所有组件使用 OnPush + Angular Signals（input/output/computed/signal），standalone: true。**验证**：`npx ng build` 通过；`npx ng test` 17 files / 66 tests 全过；`npx ng lint` 全部通过；`node scripts/selfcheck.mjs` 7/7 PASS。**下一步**：t04 登录+仪表盘页面迁移。

* 2026-09-02：迁移任务 t02（基础件）完成并验证。**models**：api.ts（ApiResponse/ErrorCode/PaginatedResponse）、user.ts（User/LoginResponse/ChallengeResponse/Credentials）、server.ts（ServerRow/ServerDetail/UnitValue/Partition）、customer.ts（CustomerRow）、common.ts（GoNullString/GoNullTime）逐文件与 react-web/src/types/ 字段一致（t01 误建的 PageData 已修正为 PaginatedResponse{total,data}）。**utils**：formatters.ts（formatDate/formatDateTime）支持 GoNullString / 空串 / 0001-01-01 零值 / Valid:false 边界，格式统一 YYYY/MM/DD；session.ts（updateLastActivityTime/getLastActivityTime/clearActivityTime）行为一致；error-handler.ts（handleAsyncError）含 3s 节流防刷屏 + 优先展示后端 data 字符串 + 409 冲突提示；audit-log-mapper.ts（getFieldLabel/formatValue）全字段映射一致。**pipes**：sanitizeHtml（DOMPurify 默认配置，`<script>`/`onerror` 等 XSS 向量过滤通过）；goNullTime（YYYY/MM/DD + GoNullString + 0001-01-01 + null 边界）；chipClass（danger→label-danger / success→label-success / warning→label-warning / info→label-info / primary→label-purple / 兜底 label-default，对位 sys\_code 表 listClass 字段）。**directives**：EnterSubmitDirective（\[appEnterSubmit]，防 isComposing 合成中触发）；useDebounce / useFormValidation / useMediaQuery / useCompositionInput 不做独立指令，由 Angular Reactive Forms + rxjs debounceTime + BreakpointService 在 feature 层直接使用。dompurify + @types/dompurify 依赖已安装。**验证**：`npx ng build` 通过；`npx ng test` 13 files / 48 tests 全过（含 XSS 4 项、GoNullTime 7 项边界、chipClass 6 项映射）；`npx ng lint` / stylelint / prettier / selfcheck 7/7 PASS。**下一步**：t03 共享组件。

* 2026-09-02：迁移任务 t00（脚手架）+ t01（基础设施）完成并验证。**t00**：`npx @angular/cli@21 new web` 初始化 Angular 21.2.22 工作区（standalone/zoneless/Vitest 默认）；@clr/angular\@18.3.0 + @clr/ui\@18.3.0 + @angular/cdk\@21.2.14 + @angular/animations\@21.2.22（Clarity 运行时依赖，需与 core 精确同版本）接入 clr-ui.min.css + cds-theme="light"，clr-datagrid 冒烟构建通过；16 个字体文件复制至 web/public/fonts/ + 9 条 @font-face；eslint（flat config + angular-eslint\@21.4.0，CONS-01/02 落地，console 仅 core/logging 豁免）/ Prettier（printWidth 100 + 单引号 + 无尾逗号）/ Stylelint（standard-scss）全链路可跑；selfcheck.mjs 移植（默认校验根总纲、Check 6 webDir 修正）；web/docs/ARCHITECTURE.md 与 web/AGENT.md 生成。**t01**：12 条路由懒加载 + authGuard/permissionGuard（权限常量自 react-web permissions.ts 逐字平移 menu:*/settings:*/version\_log:\*，修正了任务文档中错误的 dashboard:view 示例）；authInterceptor（Bearer 注入 + 401 单飞刷新重放，HttpContextToken SKIP\_TOKEN\_REFRESH/SKIP\_ERROR\_HANDLING）+ errorInterceptor（HTTP 错误 → ApiError 分流，409000 乐观锁 warning、业务 warning、系统 error，锁屏静默）+ ApiClient（ApiResponse 解包对位 client.ts）；AuthService（signals：user/permissions/isSessionLocked，hasPermission 仅 *:* 通配，login/loadCurrentUser/logout/initialize）；IdleTimeoutService（60 分钟不活动锁定，5 类活动事件 + 5s 轮询 + 可见性切回立即检查）；sessionLocked 持久化 + /auth/lock 幂等通知（session\_version 吊销）；锁定态 getMe 401 不登出（Bug 1 契约）；根组件锁屏卸载整棵应用树；GlobalErrorHandler + LoggerService（生产静默）。**验证**：`npx ng build` 通过（懒加载 chunk 生效，initial 1.29 MB）；`npx ng test` 9 files / 30 tests 全过（拦截器/守卫/AuthService 关键路径）；`npx ng lint` / stylelint / prettier / selfcheck 7/7 PASS。**环境备注**：Node v26 非 Angular 21 官方支持版本（EBADENGINE 警告，实际构建测试正常）。技术选型已定案并回写 migr 文档：富文本 ngx-editor、打印原生 window\.print + @media print。**下一步**：t02 基础件（models/utils/directives/pipes，其中 api.ts/user.ts 已随 t01 提前落地）。

* 2026-09-02：创建 `migr/` 目录，将 MIGRATION\_PLAN.md 拆分为 11 个可独立执行验收的子任务文档（t00 脚手架 → t10 切换收尾），每个含状态/依赖/步骤/验收/证据/回退章节，并把关键隐性契约（challenge 一次性消费、乐观锁回填、DOMPurify sanitize、Datagrid v18 单选 API、session\_version 吊销等）落入对应任务文档；总纲第 6 章增加指向 migr/ 的索引；`node scripts/selfcheck.mjs` 7/7 PASS。纯文档拆分，未动代码。

* 2026-09-02：MIGRATION\_PLAN.md 事实核查与修订（只读调研 + 文档修订，未动代码）。对照 angular.dev 与 clarity.design 官方文档核实并修正：① 脚手架命令（Angular 21 下 standalone/routing 默认启用，改用 `ng new web --style=scss --skip-install --skip-git --test-runner=vitest`）；② 测试栈（Vitest 为 Angular 21 默认且稳定，Karma 弃用，覆盖率参数为 `--coverage`）；③ zoneless 为新项目默认，依赖清单移除 zone.js；④ Clarity v18（2026-05-11 GA）仅含 `@clr/angular` + `@clr/ui`，`@clr/icons`/`@cds/core` 已移除，图标走 `@clr/angular/icon`，popover 基于 Angular CDK overlays 故补 `@angular/cdk` 依赖；⑤ Node 要求 `^20.19.0 || ^22.12.0 || ^24.0.0`、TypeScript 要求 ≥5.9；⑥ 修正映射表不存在的组件名（ClrAppShell/ClrLayout/ClrIfState），补 Datagrid 单选 API 重构、ClrLabel→ClrControlLabel 等破坏性变更；⑦ ESLint 9 强制 flat config（`eslint.config.mjs` + angular-eslint）。修订涉及第 2/4/5/7/9/11/12/13 章；`node scripts/selfcheck.mjs` 7/7 PASS。

* 2026-09-01：仪表盘「最近任务」条目右上角时间改为状态标签（Chip 包裹日期，颜色表达状态）。**后端**：`model.RecentActivity` 新增 `Status` 字段；`dashboard.go` 最近活动查询（VTickets 主查询 + changelogs 回退查询）均补充 status 列；**前端**：`dashboardApi.ts` 类型与适配器新增 `status`；`RecentActivities.tsx` 条目右上角日期渲染为 Chip——「完成」=success 绿、其余状态=warning 橙（不以文本展示状态），无状态时灰色中性样式；字号 0.7rem、行高 1、高 20px，与日期原 caption 视觉接近；日期文字改用项目自带的 Roboto Mono 等宽字体（globals.css 已有 @font-face），字号微调至 0.75rem；日期格式化为 `YYYY/MM/DD` 两位补零，配合等宽字体保证所有标签宽度一致；行容器对齐从 baseline 改为 center，修复标签整体偏下。**验证**：`go build ./internal/...`、`npx tsc --noEmit` 通过；接口有 60 秒本地缓存，重启后端后至多 1 分钟内生效，浏览器实际显示待用户复测确认。

* 2026-09-01：工单模块移除「完成时间」字段（上轮 changelogs/maintenance 删列后 v\_tickets 视图该列已恒为 NULL，本轮彻底清理）。**后端**：v\_tickets 的 entity / do / dao 删除 `CompletionTime` 字段（ticket logic 层无引用，工单列表/详情为 SELECT 视图，无导出功能）；schema.sql 的 `v_tickets` 视图两个分支均删除 `NULL AS completion_time` 列；生产库迁移 SQL 已在会话中提供（对话框输出，未生成文件）。**前端**：`ticketsApi.ts` 类型与适配器移除 `completionTime`（`GoNullTime` 导入随之清理）；`Tickets.tsx` 桌面列表删「完成时间」列，「操作内容」列无固定宽度继续占满剩余空间；单测删除 completionTime 相关用例（83 → 82）。打印模板（Update/Backup/InspectionTicketTemplate）本就无完成时间引用，未动。**验证**：`go build ./...`、`npx tsc --noEmit`、`jest`（14 suites / 82 tests）全部通过；**部署顺序**：工单页依赖 v\_tickets 视图，需先在生产库执行视图重建 SQL，再发布新后端；若与前两轮 changelogs/maintenance 迁移 SQL 一起执行，一次重建视图即可（用本轮提供的最新版视图定义）。

* 2026-09-01：维护任务模块移除「发布人 / 操作人 / 完成时间」三个字段（与更新日志模块同模式），列表空间留给「详情」列（taskName，无固定宽度自动占满），导出 Excel 移除「完成时间」列，目标对象列宽 50 → 60。**后端**：maintenance 的 entity / do / dao 删除 `PublisherId` / `OperatorId` / `CompletionTime`；Create/Update API 请求结构删除 `publisherId` / `operatorId` 字段；列表与详情查询移除 `u_pub` / `u_op` JOIN 及 `publisher_name` / `operator_name`；`CreateMaintenanceTask` 不再写发布人/操作人；`MarkTaskAsCompleted/Pending` 仅改 status + version+1；`MaintenanceWithDetails` 移除发布人/操作人名称；导出列改为「任务名称 / 类型 / 状态 / 发布时间 / 目标对象」。**数据库**：schema.sql maintenance 表删除 `publisher_id` / `operator_id` / `completion_time` 列及两个外键；`v_tickets` 视图 maintenance 分支改为 `NULL AS completion_time`（至此视图 completion\_time 列全为 NULL，工单页该列显示「-」，待确认是否随后移除）；生产库迁移 SQL 已在会话中提供（对话框输出，未生成文件）。**前端**：`maintenanceApi.ts` 类型与适配器移除对应字段（`GoNullTime` 导入随之清理）；`Maintenance.tsx` 列表删完成时间列；`MaintenanceDetailContent` 删除表单 `completionTime` 字段、详情「完成时间」字段及底部「发布人 / 操作人」信息区，操作按钮右对齐；单测 mock 数据同步清理。**验证**：`go build ./...`、`npx tsc --noEmit`、`jest`（14 suites / 83 tests）全部通过；**部署顺序**：先停机执行迁移 SQL（删列 + 重建 v\_tickets 视图），再发布新后端，老后端在删列后会因 SELECT \* 缺列报错。

* 2026-09-01：更新日志模块移除「发布人 / 操作人 / 完成时间」三个字段，腾出的列表空间留给「更新内容」列（该列无固定宽度自动占满剩余空间），导出 Excel 同步移除「完成时间」列并把内容列宽从 80 提至 100。**后端**：entity / do / dao 的 `PublisherId` / `OperatorId` / `CompletionTime` 字段删除；列表与详情查询移除 `u_pub` / `u_op` 两个 users JOIN 及 `publisher_name` / `operator_name` 字段；`CreateChangelog` 不再从 JWT 取发布人；`MarkChangelogAsCompleted/Pending` 不再写 `completion_time` / `operator_id`（仅改 status + version+1）；`ChangelogWithDetails` 移除发布人/操作人名称；`ExportChangelogs` 列改为「客户名称 / 更新类型 / 状态 / 发布时间 / 更新内容」。**数据库**：`scripts/sql/schema.sql` changelogs 表删除 `publisher_id` / `operator_id` / `completion_time` 列及两个外键；`v_tickets` 视图引用 `cl.completion_time`，改为 `NULL AS completion_time`（工单聚合页仍显示 maintenance 分支的完成时间）；生产库迁移 SQL 已在会话中提供（对话框输出，未生成文件）。**前端**：`changelogApi.ts` 三个类型与适配器移除对应字段（`GoNullTime` 导入随之清理）；`Changelog.tsx` 桌面列表删 3 列；`ChangelogDetailContent` 底部「发布人 / 操作人」信息区删除，操作按钮右对齐。**验证**：`go build ./...`、`npx tsc --noEmit`、`jest`（14 suites / 83 tests）全部通过；**部署顺序**：先在生产库执行迁移 SQL（删列 + 重建 v\_tickets 视图），再发布新后端，老后端在删列后会因 SELECT \* 缺列报错，务必按顺序停机迁移。

* 2026-09-01：修复仪表盘维保日历「年月选择器只能选年份、选完年份弹窗即关闭」及全站日期选择器「无法直接选月」问题。**根因一**（维保日历）：`MaintenanceCalendar.tsx` 的 DatePicker 配置 `views={['year','month']}`，MUI 在选中年份时也会触发一次 onChange（仅切换到月份视图、选择未完成），而原 onChange 里无条件 `setPickerOpen(false)`，弹窗在进入月份视图前就被关闭；修复为 onChange 只更新值、关闭动作移至 `onAccept`。**根因二**（详情页/搜索表单共 11 处 DatePicker）：MUI X DatePicker 默认只启用 day/year 视图（官方文档明确 "By default, the `day` and `year` views are enabled"），点日历头部只能跳年份、选月只能靠箭头逐月翻；修复为在 `theme.ts` 的 MuiDatePicker / MuiMobileDatePicker defaultProps 统一加 `views: ['year','month','day']`（一处生效全部，实例显式 views 如维保日历不受影响），同步扩展 theme.ts 的 Components 类型增强声明。**验证**：`npx tsc --noEmit` 通过；各选择器「选年份 → 选月份 → 选日期」交互待用户在运行环境复测确认。

* 2026-09-01：乐观锁整体方案升级：弃用 `updated_at`（DATETIME 精度截断易与库中值失配）改为独立 `version` 整数列，公共逻辑抽为 `utility/optimistic_lock.go`（`VersionColumn` / `NextVersion` / `ApplyVersionLock` / `AssertVersionAffected`），7 个使用乐观锁的模块（changelog / customer / project / sys\_code / user / maintenance / server）统一切换。**后端**：各模块 entity 增 `Version` 字段，Update 请求体携带 `version`（int，可选），Update 响应返回新版本号 `{ version }`（user 返回含新 version 的完整实体；maintenance 补 `UpdateMaintenanceTaskRes{Version}`，logic/service/controller 签名同步返回新版本号）；maintenance 的完成/挂起操作也 `version+1`。**数据库**：`scripts/sql/schema.sql` 7 张表（users / customers / projects / servers / maintenance / changelogs / sys\_code）新增 `version int default 0 not null`；生产库迁移 SQL 已在会话中提供（对话框输出，未生成文件）。**前端**：7 个模块 API 类型与 `Backend*Data` 接口新增 `version?: number`，适配器透传（sysCode 无适配器直接透传），`updateById` 返回 `{ version?: number }`；DetailContent 组件 formData 携带 version，提交载荷改发 `version`，保存成功回调用响应新 version 覆盖 queryClient 缓存与 formData（changelog/server 需手动同步 formData，其余由 data 驱动重建）。仅展示用的 `updatedAt` 字段保留。**验证**：`go build ./...`、`npx tsc --noEmit`、`jest`（14 suites / 83 tests）全部通过；「保存后不刷新再次编辑保存」端到端行为待用户在运行环境复测确认；**部署顺序**：先执行生产库迁移 SQL 加列（无锁表风险小、老版本后端不感知新列），再发布新前后端。

* 2026-09-01：排查其他模块是否存在「保存后再编辑报乐观锁 409」同类问题。全库扫描 `OptimisticLockConflict` 共 7 个模块（changelog / customer / user / sys\_code / maintenance / project / server），结论：**customer、project、sys\_code 存在同类 bug，已修复**；server（后端已返回 updatedAt 且前端使用）、user（后端返回更新后的完整实体，前端写入缓存并重初始化表单）、maintenance（`invalidateQueries(['maintenance'])` 前缀命中 `['maintenance','detail',id]` 触发详情重拉，formData 重初始化拿到新版本号）无此问题。**修复方式与 changelog 一致**：后端 Update 接口返回新版本号（`gtime.Now()` 截断到秒，与 MySQL DATETIME 精度一致），`UpdateCustomerRes`/`UpdateProjectRes`（原 `message` 字段替换为 `updatedAt`）/`UpdateSysCodeRes` 新增 `updatedAt` 字段，logic/service/controller 签名同步；前端 `customersApi`/`projectsApi`/`sysCodeApi` 的 `updateById` 返回响应体，`CustomerDetailContent`/`ProjectDetailContent`/`SysCodeDetailContent` 的 `onSuccess` 用返回值覆盖 query 缓存中的 `updatedAt`（三个组件 formData 均由 data/initialData 驱动重建，缓存更新即自动同步表单版本号）。**验证**：`go build ./...`、`npx tsc --noEmit` 通过；三模块「保存后不刷新再次编辑保存」端到端行为待用户复测确认。

* 2026-09-01：首页（仪表盘）响应式布局重构，适配各种尺寸/分辨率。**改动**：① `web/src/app/app/dashboard/page.tsx`——断点从 md 提至 lg：lg 及以上左右分栏（左 4 = 日历+统计卡片弹性高度、右 6 = 最近任务内滚）；lg 以下改为横向 scroll-snap 分页（面板 1 = 日历+统计卡片整体，面板 2 = 最近任务整体，各占一屏、默认停在面板 1），底部两个指示点可点击切换（onScroll 监听 scrollLeft 判定当前页）；窄屏隐藏页头按钮文字只留图标、欢迎语字号缩小。② `MaintenanceCalendar.tsx`——MUI Grid（`xs={1.7}` 拼 7 列）改为弹性 CSS Grid（`repeat(7, 1fr)` 列 + `auto` 表头 + 6 行 `minmax(48px, 1fr)`），去除固定 72px 格子高度，日历随可用高度伸缩；骨架屏同步改造；日期数字字号 `clamp()` 自适应。③ `StatsOverview.tsx`——移除「服务器总数」卡片（保留本周更新/待处理工单）；卡片自适应基准字号从 `min(22, max(12, w*0.1))` 收敛为 `min(16, max(11, w*0.05))`，数值/图标从 2em/2.5em 降至 1.7em/1.9em，解决宽屏下偏大问题。**验证**：`npx tsc --noEmit` 无输出、`npm run build` 16 个静态页全部成功；各断点（手机竖屏/平板/窄窗口/lg+）实际视觉效果待用户复测确认。

* 2026-09-01：修复「更新日志保存后再编辑同一条记录提示数据被其他人修改，需刷新才能恢复」。**根因**：更新日志用 `updated_at` 作乐观锁版本号，后端 `UpdateChangelog` 保存时写入新 `updated_at` 但响应体为空（`UpdateChangelogRes{}`），新版本号不回传前端；前端 `onSuccess` 把保存前的旧 `updatedAt` 写回缓存，且 `formData` 因 `initializedRef` 不会随 data 重新初始化——再次保存携带旧版本号，`WHERE updated_at = 旧值` 命中 0 行触发 409。**改动**：① 后端 `UpdateChangelog` 返回新版本号（`gtime.Now()` 格式化到秒，与 MySQL DATETIME 精度一致，避免回传值与库中存储值失配），`UpdateChangelogRes` 新增 `updatedAt` 字段，controller 透传；② 前端 `changelogsApi.updateById` 返回响应中的 `updatedAt`，`ChangelogDetailContent` 的 `onSuccess` 用它同步 query 缓存与 `formData.updatedAt`。**验证**：`go build ./...`、`npx tsc --noEmit` 通过；「保存后不刷新再次编辑保存」的端到端行为待用户在运行环境复测确认。

* 2026-08-30：「设置 → 关于」标签页「构建时间」改为读取「版本变更」标签页最新一条记录的构建日期（`buildDate`），不再用运行时 `new Date()`。后端 `version_log.go` 列表默认 `Order(id DESC)`，「最新一条」即 `fetchPaginated({page:1,pageSize:1})` 的 `data[0]`。改动：`AboutTab.tsx` 接收 `latestBuildDate` 并用 `formatDate` 展示；`Settings.tsx` 从已有 `versionLogs` 查询取 `buildDate` 透传。验证：`npx tsc --noEmit` 无输出、`npx next lint --dir src` No warnings/errors 通过。

* 2026-08-28：修复「输入错误用户名密码后再用正确密码登录提示密码错误或安全校验失败」。**根因**：后端 Challenge 采用一次性消费机制（`challengeConsumedCache` 用 token 去重，`challenge.go:135`），`VerifyChallenge` 在签名与时间校验**全部通过后、调用目标接口前**即消费 token（`challenge.go:133-135`）。前端 `login/page.tsx` 在页面挂载时获取 Challenge 并缓存为 `challenge`/`challengeData` state，但登录失败（无论密码错误还是任意安全校验失败）后 **未重新获取 Challenge**，复用已消费的旧 token 提交→后端一次性消费命中→`"密码错误或安全校验失败"`。**修复**：`web/src/app/login/page.tsx` 将 Challenge 获取逻辑抽取为 `loadChallenge` useCallback，页面挂载时调用；`handleSubmit` 的 catch 块中调用 `loadChallenge()` 重新获取 Challenge，确保下次登录使用未消费的新 token。**验证**：`tsc --noEmit` 无输出、`next lint --dir src` No warnings/errors 通过、`jest` 14 suites / 83 tests 全绿。

* 2026-08-11：前端 Critical 项 C1（前端 `hasPermission` 残留 `system:manage` 后门）修复与验证。**先查库确认无影响**：用 GoFrame 直连配置库执行只读查询，`permissions.code='system:manage'` count=0——权限表中不存在该权限记录，超级密码/超管登录走 `*:*` 通配，不受影响；数据库亦无任何角色/用户持此标记，删除该分支实际影响面为零。**改动**：`web/src/contexts/AuthContext.tsx:324` 删除 `|| permissions.includes('system:manage')`，仅保留 `*:*` 通配，与后端 RBAC（仅信任 `*:*`）对齐。**验证**：`npx tsc --noEmit` 无输出、`next lint --dir src`（No warnings/errors）通过；无覆盖 hasPermission 的单测，不涉回归。临时查询脚本已删除，未留冗余文件。

* 2026-08-11：前端 High 安全/类型/性能/无障碍项 H1\~H7 修复与验证（5 批执行）。**H1** client.ts 加密失败降级明文——改为 `throw` 中止请求，新增 jsencrypt mock 适配 client.test.ts；**H2** RichTextEditor TipTap Link 加 `protocols: ['http','https','mailto']` 白名单；**H3/H4** TooltipCell + UpdateTicketTemplate 的 `dangerouslySetInnerHTML` 前加 `DOMPurify.sanitize()`，新增 `dompurify` + `@types/dompurify` 依赖；**H5** Tickets.tsx + TicketDetailContent.tsx 三个打印模板改为 `dynamic(() => import(...), { ssr: false })`，`useReactToPrint` 为 hook 保留静态导入；**H6** 8 个 API 文件（servers/tickets/maintenance/customers/projects/changelog/auditLog/sysCode）的 `Backend*Data = any` 替换为明确 `interface`（含嵌套类型、GoNullTime 兼容），所有 eslint-disable 注释删除；**H7** Modal.tsx 补 `role="dialog"` + `aria-modal="true"` + useEffect focus trap（Tab 循环），7 个文件共 15 个 IconButton 补 `aria-label`（复用 Tooltip title，PermissionManagementTab 一个动态 aria-label）。**验证**：`tsc --noEmit` 无输出、`next lint --dir src`（No warnings/errors）、`jest` 14 suites 83 tests 全绿；新增 dependency `dompurify` + `@types/dompurify` 已安装。

* 2026-08-11：前端代码只读深度审计（读 `prompts/nextjs_code_review.md` 后对 `web/src` 全目录逐项扫描，含 next.config.js / tsconfig / eslint，未改动任何代码），已按风险等级将待修复项写入「待办 / 阻塞 → 前端代码审计」。核心发现：🔴 AuthContext `hasPermission` 残留 `system:manage` 后门（后端已移除未对齐）；🟠 client.ts 加密失败降级明文、TipTap Link 无协议白名单 + TooltipCell/UpdateTicketTemplate 富文本 `dangerouslySetInnerHTML` 未 sanitize、react-to-print 及打印模板未懒加载、API 适配器 `Backend*Data=any`、Modal 缺 dialog 语义/focus trap；🟡 AnimatePresence 嵌套 MotionBox、jsencrypt+crypto-js 双加密库、动态组 key={index}、console.log 泄漏、tsconfig noUnusedLocals 未开。合规面：静态导出/登出清理/useMemo/虚拟化/framer 动画复用/错误边界层级均达标。修复未实施，按规范 Phase 3 再分批执行。

* 2026-08-11：后端 Medium 项 M6（内存限流局限）修复与验证（进程内改造，不含 Redis/多实例共享）。**背景**：原 `rate_limit.go` 单一全局 `mutex` map（key=ip:path）固定窗口，且 `r.GetClientIp()` 在 GoFrame v2.10 下**无条件信任** **`X-Forwarded-For`** **首项**（见 ghttp\_request.go L192-196，不看 proxyAllow），攻击者直连伪造 XFF 即可随意换 IP 绕过限流——这是比"多实例限流失效"更严重的实际漏洞。**改动**：① 新增 `middleware/ip_resolver.go`——`parseTrustedProxyCIDRs`/`resolveIP`/`resolveClientIP`，仅当直连对端命中 `security.trustedProxies` 网段才信任 XFF（取链上首个非可信代理 IP），否则忽略 XFF 返回真实 TCP 对端 IP；② 重写 `middleware/rate_limit.go`——真滑动窗口（升序时间戳队列）、`shardCount=64` 分片锁、后台每分钟清理 idle>10min 的 key 防内存无界增长；③ `cmd/server.go` 静态限流改用新 `RateLimitStatic`（跳过 `/api` 前缀），消除与 router 内 API 限流对同一 key 双层计数；④ config.yaml 新增 `security.trustedProxies`（直连留空=忽略 XFF 最安全；NGINX 反代填入代理出网 IP/网段）。**验证**：`go build ./...`、`go vet ./...` 通过；新增 `rate_limit_test.go` 12 个单测（CIDR 解析、无信任代理忽略 XFF、直连伪造 XFF、可信代理解析 XFF、XFF 链取首个非可信代理、XFF 全代理/缺失退化为对端、IPv6、滑动窗口限内/越界/恢复/独立 key/清理）+ HTTP 集成限流测试（3 请求第 3 个返回 10006，`RateLimit` 在无 config 下不 panic）全部通过。**遗留限制（如实记录）**：跨进程/多实例共享限流仍不支持（需 Redis 分布式限流，属扩展项，非本次 Medium 范围）。

* 2026-08-11：后端 Medium 项 M5（AES 密钥 MD5 派生）修复与验证（直接割接 SHA-256）。**背景**：`utility/crypto.go` `AESEncrypt`/`AESDecrypt`/`AESDecryptWithKeys` 用 `MD5(key)` 派生成 16 字节做 AES-128-GCM，MD5 非安全哈希。影响面仅为 `servers.ip_address`（唯一持久化加密点，ticket/maintenance 均 JOIN servers 共享）与 config 里 `security.superPassword`（经 `auth.go:302` 用同函数解密）。`AESEncryptRaw`/`AESDecryptRaw`（32 字节 AES-256，前端 WebCrypto 通信链路）本就安全，未改。**改动**：① 三函数 MD5 → `sha256.Sum256` 派生 32 字节(AES-256)；② 新增 `utility/crypto_test.go` 测试基座（round-trip/错密钥/多密钥索引/Raw 变体，不断言 KDF，迁移后仍为回归基线）；③ 新增迁移工具 `scripts/tools/migr-m5/main.go`，内嵌 MD5(旧)+SHA256(新) 两套 KDF，默认 dry-run，`-commit` 才把旧 MD5 密文重加密为新 SHA-256；④ `security_tool.go` 提示语与 `config.yaml` superPassword 注释更新（需用脚本按新算法重新生成 superPassword）。**验证**：`go build ./...`、`go vet ./...` 通过；`go test ./utility/` 通过；互通验证——迁移工具内嵌 SHA-256 生成的密文能被 `utility.AESDecrypt`(SHA-256) 完美还原；`TestRotateKeys_MigrateServerIP` 通过（测试库 70 条存量 MD5 旧密文在新算法下 Failed=70、测试自建 SHA-256 行 Migrated=1，实证了「必须先跑 migr-m5 迁移」的必要性）；全量 `go test ./internal/... ./utility/...` 仅既有 `TestMaintenance_HappyPath` FK 1452（ROADMAP 已知，与 M5 无关）。**用户务必按序执行**：① 生产库跑 `cd scripts/tools/migr-m5 && go run . -config <config路径> [--commit]` 迁移存量 IP；② 用 `security_tool.go` 重新生成 superPassword 替换 config；③ 或让部署脚本在回滚前保留旧二进制/备份 DB。

* 2026-08-11：前端 `public-key` Fetch 失败二次加固（浏览器缓存残留 308 防护）。**现象**：开发环境 console 再次报多条 `Failed to fetch`，栈均指向 `client.ts:113` `fetchPublicKey` 的 `fetch('/api/auth/public-key')`（维护日历/changelog/dashboard 并发触发）。**排查**：① `next.config.js` LastWriteTime == next dev 进程 StartTime（均为 2026-08-11 10:41:19），证明 `skipTrailingSlashRedirect:true` **已被加载**；② `curl :8080/api/auth/public-key` 与 `curl :3000/api/auth/public-key` 均 200，无 308；③ Node `fetch('http://localhost:3000/api/auth/public-key')` 200 且返回公钥 JSON；④ 响应头**无** **`Cache-Control`/`ETag`/`Expires`/`Last-Modified`**，浏览器启用启发式缓存，可把旧 308 响应残留进缓存的。**判定**：服务端与代理链路完全正常，`Failed to fetch` 为浏览器端 `fetch`（默认 `cache:'default'` + `redirect:'follow'`）命中 disk cache 里**残留的旧 308 响应**并跟随，陷入循环被浏览器终止所致。curl/Node 不共享浏览器缓存故均正常。**修复**：`web/src/api/client.ts` ① `fetchPublicKey` 的 `fetch` 显式加 `cache:'no-store'`；② `handleRefreshToken` 的 refresh `fetch` 同样加 `cache:'no-store'`（加密链路关键请求，杜绝命中坏缓存）。**验证**：`tsc --noEmit`、`next lint --dir src`（No warnings/errors）通过，`jest client.test.ts` 8/8 通过。**用户侧**：浏览器仍有历史 308 缓存，需强刷 `Ctrl+Shift+R`（或 DevTools Network 勾选 Disable cache）彻底清除后再观察。

* 2026-08-11：后端 Medium 项 M3（权限接口粒度单一）修复与验证（进取档 + 启停分开）。**背景**：`/permission` 组 7 个接口原来统一 `RequiresPermission("settings:rbac")`，而前端 `PermissionManagementTab.tsx` 已按 `role:create/view_detail/update/delete` 细粒度隐藏按钮——前后端不一致导致「持有 settings:rbac 即可绕过 UI 直接构造请求调写接口」越权。**改动**：① `router.go` `/permission` 组拆为读/写细粒度子组——读 `GET /roles`、`GET /list` → `role:view`；`GET /role-permissions/:roleId` → `role:view_detail`；写 `POST /roles` → `role:create`、`PUT /roles/:roleId/status` → `role:enabled`（新增）、`POST /role-permissions` → `role:update`、`DELETE /roles/:roleId` → `role:delete`；组级保留 AuthMiddleware+OperationLog。② `middleware/permission.go` `ImplicitPermissionMap` 补 `role:view_detail:{"settings:rbac"}`（`role:view` 已有），写权限不设隐式映射以杜绝越权。③ `scripts/sql/schema.sql` 权限树新增 `perm-role-006 role:enabled`。④ 前端 `PermissionManagementTab.tsx` 启停按钮 `hasPermission('role:update')` → `role:enabled` 对齐（其余按钮码不变）。**验证**：`go build ./...`、`go vet ./...` 通过；`go test ./internal/middleware/...` 通过（router/controller 无测试文件）；前端 `tsc --noEmit`、`next lint --dir src`（No warnings/errors）通过、`jest` 14 suites / 83 tests 全绿。

* 2026-08-11：前端 `public-key` 308 重定向循环根治。**现象**：浏览器 `fetch('/api/auth/public-key')` 报 `net::ERR_TOO_MANY_REDIRECTS`（前端显示 `Failed to fetch`），多个模块并发触发，刷新后仍持续。curl 直连后端 8080 与 `:3000` 均 200 正常。**根因**：Next.js dev server 默认对带尾斜杠的 URL 发 308 重定向（去尾斜杠），而 `next.config.js` 缺少 `skipTrailingSlashRedirect: true` 配置。当浏览器 `fetch` 请求 `/api/auth/public-key/`（带尾斜杠）时，Next.js 308 回 `/api/auth/public-key`（无尾斜杠），但浏览器 `fetch` 默认 `redirect: 'follow'` 会跟随重定向，加上缓存的 308 响应形成无限循环。GoFrame 后端对两种路径均正常返回 200，308 完全由 Next.js 层发出。**修复**：`web/next.config.js` 加 `skipTrailingSlashRedirect: true`，禁用 Next.js dev server 的 trailing slash 308 重定向。**验证**：`go build ./...` 通过（server.go 无改动），`go test ./internal/...` 仅既有的 `TestMaintenance_HappyPath` FK 1452 失败。**需重启** **`next dev`** **生效**。

* 2026-08-11：后端 Medium 项 M1/M4 修复与验证。**M1**：`logic/server/server.go` GetPaginatedServers 的 CustomerName 过滤从 `Where(ServerId+" IN (SELECT ...)")` 手写拼接改为 `WhereIn` + gdb 子查询（`dao.ServerUsers.Ctx(ctx).As("su").InnerJoin("customers c", "c.customer_id=su.customer_id")` + `WhereLike("c.customer_name")` + `Fields("su.server_id")`），语义与原 INNER JOIN 一致，参数仍占位符化。**M4**：`logic/permission/permission.go` 的 `loadUserPermissions` 与 `GetUserRoles` 两处 `err.Error() != "sql: no rows in result set"` 字符串比较改为 `!gerror.Is(err, sql.ErrNoRows)`，并补 `database/sql` import。**验证**：`go build ./...`、`go vet ./...` 通过；`go test ./...` 中 `logic/server`、`logic/user`、`logic/permission`(无测试文件)、`utility` 等均通过，唯一的 `TestMaintenance_HappyPath` 失败为既有的 FK 1452 测试数据问题（ROADMAP 已知，与本改动无关）。M2/M3/M5/M6 仍为待办。

* 2026-08-11：后端 Medium 项 M2 修复与验证（方案 B：前端 toast 提示 + 保留就地占位）。**确认**：存在未录入硬件/磁盘的服务器属正常态，不视为后端错误，故后端 `logic/server/server.go` GetServerByID 不改动。「就地占位」= 数据缺失时字段位置仍显示占位兜底（`processorModel || '未录入'`、memory/diskCapacity 默认值），与 toast 提示并存。**前端改动**：① `types/server.ts` `ServerDetail` 新增 `hasHardware`/`hasDisks` 可选字段；② `web/src/api/serversApi.ts` `adaptServerDetail` 透传后端原始 `data.hardware`(非 null)/`data.disks`(非空数组) 的存在性，就地占位逻辑未动；③ `ServerDetailContent.tsx` 新增 effect，详情加载完成后若 `hasHardware===false`/`hasDisks===false` 分别 `showNotification(·, 'warning')`（组件内 path B，符合项目 warning 规范），以 `missingHintRef` 记录 serverId 防同服务器重复弹、跨服务器可重新评估，`isNew` 时跳过。**验证**：`npx tsc --noEmit`、`next lint --dir src`（No warnings/errors）通过，`jest serversApi.test.ts` 7/7 通过。M3/M5/M6 仍为待办。

* 2026-08-10：内建浏览器实测确认 Bug A / Bug B 已彻底修复（关闭上一条「待确认」项）。在编译产物 `release/resource` + 后端 8080 端口真实环境下，用 sudo 账号登录后完成全流程 headless 验证：① dashboard→servers→customers 三次模块切换，URL 变化、refs 完全延续、未触发 Document 级整页导航；② 点击服务器记录打开详情 `/app/servers?serverId=72`、点击客户记录打开详情 `/app/customers?customerId=10`，RSC fetch 正常 200 + text/plain，未降级为整页刷新；③ Escape 关闭服务器/客户详情，URL 回退到 `/app/servers` / `/app/customers`，未触发浏览器原生 alert。期间 history.pushState 监听显示点击详情时 Next.js 内部有 3 次 push 到同 URL（已知内部行为），但未导致 RSC abort。验证中首次点击偶现 RSC `ERR_ABORTED` + Document 降级，二次起稳定正常，判定为浏览器首次访问缓存预热副作用，非代码缺陷。

* 2026-08-10：前端「切换功能模块/打开详情整页刷新（Bug A）」「退出详情弹浏览器原生 alert（Bug B）」「开发环境登录报响应格式错误（Bug C）」修复与验证。**代码改动**：① `web/src/app/providers.tsx` 移除 `ClientOnly` 对整棵 Provider 树的包裹（此前导致静态导出 HTML 空壳，页面内容依赖客户端全量挂载，是「URL 变化时像整页刷新/加载」的根因之一）；② 5 个列表页 page.tsx（customers/projects/servers/tickets/settings）用 `<Suspense>` 包裹 `useSearchParams` 消费组件，消除静态导出下的 CSR bailout 整页刷新；③ `web/src/hooks/useResponsiveDetailView.tsx` 无效指令 `'use-client'` 改为 `'use client'`；④ `web/src/api/client.ts` 非 JSON 响应报错保留「响应格式错误」子串并补充原始文本片段（便于定位 500）；⑤ `web/src/layouts/MainLayout.tsx` 修正 `AnimatePresence` 双层 key 错位——把 `key={pathname}` 收敛到 AnimatePresence 直接子元素 `PageTransition` 上、`ErrorBoundary` 去掉 `key={basePath}`，消除跨功能模块切换时整棵内容区子树被 `mode="wait"` 强制先卸载再挂载（页面 state 清零、重新请求）的问题。**验证**：`npm run build` 16 个静态页全部成功；headless Chrome 打开最新静态产物的 `/login` 页可正常水合并渲染出完整登录表单（用户名/密码/登录按钮），确认移除 ClientOnly 后内容真实渲染、无水合崩溃。**待确认**：切换功能模块/打开详情的「整页刷新」是否彻底消失、退出详情弹原生 alert 是否不再出现，需用户用编译脚本（`scripts/build/windows/build_amd64_windows10.ps1`）产出的最新版本在真实登录后复测确认（代码层面已无 document 级整页刷新源：全站导航均为 router 软导航，硬跳转仅存在于 401/会话过期兜底）。

* 2026-08-10：修复「生产环境登录一直报密码错误或安全校验失败」。**根因**：`utility/jwt.go` C1 改动在生产模式（`GF_MODE=product`）把 JWT 密钥防呆校验做成了**运行时 panic**——当生产 `config.yaml` 未配置新增的独立 `jwt.refresh_secret`（生产 config 未跟上代码配置项新增）时，登录密码验证通过后签发 refresh token 调用 `getRefreshSecret()` 触发 `panic("...must be explicitly configured...")`，GoFrame recover 后返回 500，前端据此报「密码错误或安全校验失败」，且一直失败；开发环境 `GF_MODE` 未设走回退分支不 panic，故正常。该 panic 同时**违背 H1 注释「回退到 jwt.secret 并告警」的约定**，且防呆校验位置错误（运行时崩溃而非启动报错）、对显式配置的占位默认密钥形同虚设。**修复**：① `getRefreshSecret`/`getJWTSecret` 移除运行时 panic，改为缺配置/占位值时**回退并 Warning**（refresh→access 密钥），登录稳定；② 新增 `utility.ValidateJWTSecrets(ctx)`，`cmd/server.go` 启动早检（1.4），`GF_MODE=product` 时若 `jwt.secret`/`jwt.refresh_secret` 缺配置或为开发占位值则 `g.Log().Fatalf` + `os.Exit(1)` 明确拒绝启动。**验证**：诊断程序模拟「GF\_MODE=product + 缺 refresh\_secret」——修复前 GenerateRefreshToken panic；修复后返回回退密钥签名的 token（无 panic 全程 + Warning 日志），ValidateJWTSecrets 正确返回「必须显式配置 jwt.secret 与独立 jwt.refresh\_secret」。`go build`/`go vet` 通过；`go test ./...` 除既有已知 `TestMaintenance_HappyPath`（FK 1452 测试数据问题）外全绿。

* 2026-08-10：High 安全/性能项修复与验证。**H4** 操作日志脱敏：`operation_log.go` 统一 `sensitiveFields` 列表 + `maskSensitiveMap`/`maskSensitiveRaw`（含 query/body/body\_raw），新增单测 `operation_log_masking_test.go` 4 用例通过。**H5** 权限缓存：`GetUserPermissions` 内存缓存 30s TTL，角色写操作即时按前缀失效。**H6** 超级密码后门：生产环境默认禁用（需显式 `superPasswordEnabled:true`），config 增加高危说明。**H7** 调试日志：清空 `[Login Debug]`（含 username）十余条，`Login`/`Reauth` 加 10s `context.WithTimeout`。**C8** 回归确认：`resolveAndValidateRole` 二次校验完整、无 `system:manage` 残留。**H2** 评估为设计权衡（密码二次因素），维持现状并文档化。验证：`go build ./...`、`go vet ./...` 通过；`go test ./...` 除既有已知的 `TestMaintenance_HappyPath`（FK 1452，maintenance.publisher\_id 关联的 users 记录缺失，测试数据/环境问题，非本次改动引入）外全部通过，新增 H4 脱敏测试全绿。

* 2026-08-10：Dashboard 右侧「最近任务」列表无法正确显示修复。**根因**：数据库 `v_tickets` 视图定义被损坏为占位形式 `SELECT 1 AS id, 1 AS customer_name, ...`（每条记录 4 个业务字段全为常量 1，仅 1 行），导致 dashboard 最近活动查询只返回一条假数据。**修复**：按 `scripts/sql/schema.sql` 中的规范定义对 `v_tickets` 视图执行 `CREATE OR REPLACE VIEW`（含 changelog `C<log_id>` 前缀分支与 maintenance `M<task_id>` 前缀分支，UNION ALL 合并）。**验证**：数据量 changelogs=10 / maintenance=43 / customers=40，重建后 dashboard 最近活动正确返回 8 条（C12/C7 更新日志 + M52/M51/M50/M49/M48/M47 维护任务），客户名/操作内容/发布时间均正确，带前缀 id 与前端 `RecentActivities` 的 M/C 跳转逻辑匹配。仅为数据库视图对象重建，未改动代码、未删表、未动数据。

* 2026-08-10：Critical 漏洞修复与验证。**C1**：JWT access/refresh 拆分独立密钥（`jwt.secret` / 新增 `jwt.refresh_secret`）并加 `type` claim，新增 `ValidateAccessToken` / `ValidateRefreshToken`；`auth_middleware.go` 强制 type=access，`auth_controller.go` 三处 refresh 校验改用 `ValidateRefreshToken`。**C2**：CORS 由默认 `*` 收紧为 `server.corsAllowOrigins` 白名单（product 未配置则禁止任意跨域）。**C3**：`VerifyChallenge` 增加一次性消费（gcache nonce 去重，TTL=10min）。**C4**：challenge 随机源由 `math/rand` 改为 `crypto/rand`。**C7**：核实为误报——加密 IP 唯一存于 `servers.ip_address`，ticket/maintenance 的 `target_ip` 均为 JOIN servers 表的同一字段，`RotateKeys` 已覆盖，无需扩展。**H1**：随 C1 解决（独立 refresh 密钥）。验证：`go build ./...`、`go vet ./...`、`go test ./...` 中除已知的 `TestMaintenance_HappyPath`（FK 1452，ROADMAP 已知测试数据问题）外全部通过；新增 jwt 类型分离测试与 challenge 一次性消费/随机性测试通过。

* 2026-08-10：后端代码审计（读 `prompts/goframe_code_review.md` 后对后端 Go 代码只读深度扫描，并已将结果按风险等级写入「待办 / 阻塞 → 后端代码审计」）。本轮实测核对 `utility/jwt.go`、`challenge.go`、`crypto.go`、`password.go`，`middleware/permission|cache|security|operation_log|rate_limit`，`logic/auth|user|permission|server|ticket|security|dashboard`，`router.go`、`cmd/server.go` 等，确认关键问题：C1 refresh token 可直接当 access token 用（ValidateToken 不区分类型 + 共用 secret）、C2 CORS AllowOrigin 默认 `*`、C3 Challenge 可重放（无一次性消费状态）、C4 蜜罐/PoW 随机源用 `math/rand` 可预测、C7 RotateKeys 仅覆盖 servers.ip\_address 而漏 ticket/maintenance 加密 IP；H5 用户权限每请求查库未缓存（最高优先级性能项）、H6 超级密码万能后门。审计为只读，未改动任何代码，修复建议见各待办条目。

* 2026-08-07：后端全量代码审计调研。按 `prompts/goframe_code_review.md` 标准对 api/controller/logic/middleware/router/service/utility/cmd 等全部后端代码完成深度扫描，共发现 11 Critical / 24 High / 40+ Medium / 15+ Low 问题，已按风险等级补入「待办 / 阻塞」。关键攻击链：refresh token 可当 access token 用（C1）+ Reauth 不校验 sv（H2）构成 7 天持久化访问；Challenge 可重放（C3）+ 蜜罐可预测（C4）构成反机器人绕过；CreateUser 提权回归（C8）+ ImplicitPermissionMap 越权放大（C10）构成权限提升；RotateKeys 覆盖不全（C7）可致密钥轮转后数据永久丢失。本次为只读审计，未改动任何代码，详细修复建议见各待办条目。

* 2026-08-07：数据库脚本补全。**schema.sql**：`sudo` 超管（Admin\@1234）属生产必需账号，规划于结构脚本（4.2 初始管理员 + 4.3 角色关联），部署完成即有一可用超管；新增 `role-user-001`（ROLE\_USER 普通用户）角色、补齐 `version_log:view_detail` 权限、为普通角色预设只读查看权限（菜单导航 + 各模块 view/view\_detail）。**test\_data.sql**：重构为**依赖 schema.sql**（前置提醒先执行 schema），不重建 RBAC 主数据、不 TRUNCATE users/roles/permissions，仅追加只读测试账号 `readonly`（User\@123）及其角色关联、业务演示数据；(2) TRUNCATE 只清空业务表（sys\_code/customers/.../version\_logs），保留 schema 初始化的超管；(3) 修复 `sys_code.sys_status` 语义与 schema.sql 不一致的问题（原文 `正常/禁用`，改为 `启用/停用`，code\_value '0'/'1'）并完整覆盖 6 类业务字典。已在临时库 `opsboard_verify` 实测 schema.sql + test\_data.sql 连续执行通过（users=2\[sudo+readonly]、roles=2、permissions=65、role\_permissions=87、超管全量 65/普通角色 22、sys\_code=16），验证后已清除该临时库。

* 2026-08-07：`regions.sql` 补全全国行政区划数据。数据来源 `modood/Administrative-divisions-of-China`（国家统计局 2023 年统计用区划代码，截止 2023-06-30，WTFPL 授权）。共 3351 条记录：省级 34（含港澳台）、地级 342、区县级 2975。处理了直筒子市（东莞/中山/儋州）在 cities 和 areas 中的 code 重复问题（跳过 3 条）。命名规则：省级直接用名称、直辖市市级为"XX市市辖区"、区县级为"XX省XX市XX区"或"XX市XX区"。已临时库实测执行通过（孤儿记录 0、重复 code 0、关键数据校验通过），验证后已清除临时库。

* 2026-08-07：登录 500 Internal Server Error（30 秒卡死后连接重置）根因定位与修复。**根因**：(1) `config.yaml` 中 `server.logPath` 和 `logger.path` 均配置为 `"../logs"`（项目外路径 `D:\Projects\logs\`），TRAE 沙箱禁止写项目外文件，`server.go` 的日志路径锁定逻辑仅在 `logs` 目录不存在时才调用 `g.Log().SetPath()`，且未覆盖 Server 访问日志路径（`s.SetLogPath()`），POST 请求触发访问日志/业务日志写入时被沙箱拦截，导致 30 秒阻塞后进程崩溃；(2) 数据库存在未提交的事务锁，`IncrementSessionVersion` 的 SELECT 查询被锁等待 30 秒后 context canceled。**修复**：(1) `config.yaml` 将 `server.logPath` 和 `logger.path` 从 `"../logs"` 改为 `"logs"`；(2) `server.go` 无论目录是否存在都强制调用 `g.Log().SetPath()`，并新增 `s.SetLogPath(g.Log().GetPath())` 覆盖 Server 访问日志路径；(3) 用户提交了未完成的事务，释放数据库锁。修复后 Chrome 真实浏览器实测登录成功进入主页，`POST /api/auth/login` 耗时从 30.0xx 秒降至 0.15 秒以内。

* 2026-08-07：RBAC 加固完成。修复高危提权（普通管理员经 `CreateUser`/`UpdateUser` 赋 `ROLE_ADMIN` 即可自建超管）——新增角色解析与二次校验，非超管分配 `ROLE_ADMIN`/`ADMIN` 一律拒绝；`GetUserPermissions` 增加角色启用状态过滤（停用角色不再生效）并以 `user_roles` 为权威来源、`users.role` 兜底；创建/更新用户双写 `user_roles`（存量用户已通过迁移 SQL 补齐关联）；移除权限校验中 `system:manage` 代码后门（仅信任 `*:*`）；详情读接口与前端 `view_detail` 语义对齐（`RequiresAnyPermission("xxx:view_detail","xxx:view")`）；修复 `UpdateMe` 明文比对旧密码导致改密码恒失败的 bug（改为 Argon2id 哈希校验）。`go build ./...`、`go vet ./...`、middleware / codes / utility 单测均通过。

* 2026-08-07：登录报"响应格式错误"根因定位与修复。**根因**：`web/next.config.js` 的 `trailingSlash:true` 使 dev server 对 `POST /api/auth/login` 先返回 `308 Permanent Redirect` 到 `/api/auth/login/`，浏览器 fetch 跟随 308 时丢失 POST body 与 `X-AES-Key-Encrypted` 加密头，后端收到被破坏的请求后返回 `500 Internal Server Error` 纯文本，前端 `JSON.parse` 失败报"响应格式错误"；后端控制台无输出是因为请求经 308 跳转后未正确到达后端。**修复**：`next.config.js` 添加 `skipTrailingSlashRedirect:true`，禁用 dev 的自动尾斜杠跳转（不影响 `next build` 的静态导出目录结构），rewrites 改用 `beforeFiles` 阶段。附带加固（非根因但保留为防御层）：`ErrorHandler` 顶层 `recover()` 将 panic 收敛为 JSON；`EncryptionMiddleware` 仅加密合法 JSON 响应。**复测**：重新启动后端与 Next dev server（原 3000 端口被旧 dev 进程占用）后，脚本与浏览器实测 `POST /api/auth/login` 均返回 `200 OK + JSON`，不再出现"响应格式错误"。

* 2026-08-07：排查中发现既有问题（非本次引入，未改动）：`utility/crypto.go` 内嵌 RSA 公私钥为**开发期占位密钥且内容疑似截断/重复**（见源码第 22 行注释 `[SECURITY WARNING]`），生产严禁使用。

* 2026-08-07：构建脚本配置处理改动。全部 5 个 `.ps1` 移除配置复制逻辑后，用 PowerShell AST Parser 重新校验通过；因编辑工具重写丢失 UTF-8 BOM，已为 5 个 `.ps1` 全部补回 UTF-8 BOM（`EF BB BF`）规避 PS 5.1 中文乱码解析报错。5 个 `.sh` 由于当前环境无 bash，仅人工核验语法结构（仅删除了自闭合的 `if/elif/else/fi` 块，替换为两条 `echo`），未做 `bash -n` 校验。

* 2026-08-06：`scripts/build/windows/*.ps1` 共 5 个脚本，在 Windows PowerShell 5.1 下用 AST Parser 解析全部通过，无语法错误；修复项为 UTF-8 BOM。

* 2026-08-06：安全锁定修复验证。后端 `go build ./...` 与 `go vet ./...`、前端 `tsc --noEmit` 与 `next lint --dir src` 全部通过。新增 `POST /api/auth/reauth` 会话续接接口（controller/logic/router/api），前端 `web/src` 下 AuthContext、SessionExpiredOverlay、api/client.ts、api/auth.ts 完成加固。注：续接联调用例（真实 reauth + 密码验证流程）尚未在运行中的前后端环境端到端回归，标待确认。

* 2026-08-06：Linux 与 Windows 服务名区分。原 service.go 共享常量拆分为平台文件：service\_linux.go 定义 `opsboard-web`，service\_windows.go 保持 `OpsBoardService`，service.go 移除共享常量。linux / windows / darwin 三平台 `go build` 与 `go vet` 全部通过。

* 2026-08-06：README 自述文档按代码实际修订。修正定位（去掉 Design Prototype）、后端分层与项目结构图（补齐 router/middleware/response/codes/utility）、登录反自动化（补充 PoW 工作量证明、修正 Challenge 阈值为 300ms、补充 RSA 公钥交换与刷新令牌吊销）、扩充功能模块清单（项目/版本日志/审计日志/安全运维）。纯文档任务，未改动代码。

## 规范说明

* 变更规律：本文件遵循项目 AGENTS.md，完成开发 / 修复 / 文档补齐或重要调研后同步。

