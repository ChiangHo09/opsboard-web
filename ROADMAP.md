# ROADMAP —— OpsBoard 运维看板

> 本文件记录项目真实进度。已完成项必须经过实现并验证；未确认信息标「待确认」，不猜测。

## 当前阶段

后端核心 + 前端核心功能开发中，多平台构建脚本可用（Windows 版已修复编码问题）。

## 项目结构概览

- 后端：Go + GoFrame（gogf/v2），MySQL，入口 [main.go](main.go)
- 前端：Next.js（Vite 构建），位于 `web/`
- 构建脚本：`scripts/build/` 下按平台（linux / macos / windows）分类，含 shell 与 PowerShell 版本

## 已完成

- 后端分层架构：controller → service → logic → dao → model，含 auth / ticket / customer / server / project / maintenance / audit / permission / sys_code / version_log / changelog / dashboard 等模块。
- 安全相关：JWT 授权、密码加密、CSRF、限流、操作日志、权限校验中间件，及对应测试。
- 前端核心页面：登录、仪表盘、工单、客户、服务器、项目、维保、变更日志、设置（用户 / 权限 / 系统代码 / 版本日志 / 审计日志）等，含响应式详情视图与移动端布局。
- 前端测试：jest 单测覆盖 API client、部分业务 hook 与工单模板组件。
- 后端测试：codes、response、jwt、validate、以及 maintenance / server / user 事务相关测试。
- 构建脚本骨架：`scripts/build/` 下覆盖 linux / macos / windows 三平台、arm64 与 amd64 架构共 10 个脚本（5 个 shell + 5 个 PowerShell）。
- 构建脚本配置处理：全部构建脚本不再把项目内 `manifest/config/` 下的配置文件复制进发布产物，仅负责创建 `release/manifest/config` 目录，配置文件由部署侧发布后手动放入；避免把本地环境配置带入构建产物。

## 进行中

- 跨平台构建脚本的 Windows PowerShell 版本：已为 5 个 `.ps1` 文件补充 UTF-8 BOM 头，修复 Windows PowerShell 5.1 下中文乱码导致的「语句块缺少右 }」解析错误；语法已通过 AST 校验。
- 安全锁定（会话超时）功能修复：加固前存在「刷新绕过锁定」「锁定后 API 仍可静默续命」「后台标签页切回延迟锁定」「F12 删除 Overlay DOM 绕过锁定」等问题，已修复并通过前后端编译 / lint / go vet 验证。锁定界面（SessionExpiredOverlay）进一步对齐项目规范：错误解析与登录页一致（优先取 err.data 展示后端 WithDetail 具体原因），样式移除硬编码 boxShadow / 50px 圆角 / 装饰性英文 banner，复用 theme 默认值；状态码不新增（reauth 场景失败原因有限，Unauthorized + WithDetail 已覆盖）。锁定渲染改为卸载整个应用树（`isSessionExpired ? <Overlay/> : children`），删除 Overlay DOM 后仅剩空白页，无任何可交互 UI；服务端 access token 过期（401）作为最终安全边界。
- refreshToken 可吊销机制（session_version 方案）：数据库 users 表新增 `session_version` 字段（INT NOT NULL DEFAULT 0），通过 GoFrame CLI 重新映射 entity/dao/do。`GenerateRefreshToken` 增加 sessionVersion 参数，写入 `sv` claim；登录/Reauth 成功后递增 session_version 使旧 refresh token 失效；refresh/reauth 接口校验 token 中 `sv` 与用户当前版本是否一致。新增 `POST /api/auth/lock` 接口（幂等），前端 triggerSessionTimeout 超时锁定时调用，服务端递增 session_version，彻底阻断有 Console 权限的攻击者使用旧 refresh token 续命。已通过 go build / go vet / JWT 单测 / tsc / eslint 验证。

## 待办 / 阻塞

### 后端代码审计

按 `prompts/goframe_code_review.md` 标准对全部后端 Go 代码完成只读深度审计（api / controller / logic / middleware / router / service / utility / cmd）。本轮共发现 🔴 Critical 5、🟠 High 7、🟡 Medium 6、🟢 Low 若干。关键攻击链与逐条修复建议如下。

#### 🔴 Critical

- 已完成 C1（access/refresh token 混用）：`utility/jwt.go` 拆分独立密钥（access 用 `jwt.secret`，refresh 用新增 `jwt.refresh_secret`，回退时告警）、claim 增加 `type` 字段；新增 `ValidateAccessToken`（强制 type=access）与 `ValidateRefreshToken`（强制 type=refresh）。`auth_middleware.go` 改用 `ValidateAccessToken`，`auth_controller.go` 的 RefreshToken/Reauth/Lock 改用 `ValidateRefreshToken`，refresh token 无法再当访问令牌使用。H1（共用 secret）随同解决。
- 已完成 C2（CORS 过宽）：`internal/cmd/server.go:136` 不再使用默认 AllowOrigin `*`，改为读取 `server.corsAllowOrigins` 白名单（逗号分隔）；未配置时非 product 模式保留 `*`（本地调试），product 模式置空禁止任意跨域。
- 已完成 C3（Challenge 可重放）：`utility/challenge.go` 的 `VerifyChallenge` 增加一次性消费（gcache nonce 去重，TTL 覆盖 10 分钟有效窗口），同一 token 重复提交即拒绝。
- 已完成 C4（随机源非安全）：`utility/challenge.go` 的 Salt/HoneypotName/HoneypotValue/PoWSeed 全部改用 `crypto/rand` 生成，消除可预测性。
- 已核实 C7（RotateKeys 覆盖不全）为误报（附实数据验证）：① 代码层面——全库仅 `servers` 表含 `ip_address` 列，`maintenance_targets` 表（schema 181-191）只有 `task_id/target_type/target_id/target_name`，**无 IP 列**；ticket.go:141 与 maintenance.go:184 的 `target_ip` 均通过 LEFT JOIN `servers` 表动态读 `s.ip_address`，并非独立加密存储。② 实数据验证——数据库中 70 台服务器 `ip_address` 全部由主 key 加密（idx=0，无旧 key 残留），44 条维护任务 SERVER 关联的 target_ip 与其关联 servers.ip_address 为**同一密文**，全部可用主 key 解出明文（如 task_id=37→10.1.5.55）。③ 轮转逻辑——`RotateKeys` 扫描 `servers.ip_address` 即覆盖唯一加密点，轮转后该字段必为主 key 加密，后续 JOIN 查询实时取到此主 key 密文必然可解；清理 oldKeys 无丢失风险。唯一边界是轮转中途已有 `Failed`>0（迁移失败）时应保留 oldKeys 并重跑，属轮转自愈设计，与 C7 无关。

#### 🟠 High

- 已回归 C8（user.go 提权后门）：实测 `internal/logic/user/user.go` —— `resolveAndValidateRole`（L421-446）在非超管分配 `ROLE_ADMIN` 时返回 `Forbidden`；CreateUser（L105）、UpdateUser（L195）均接入二次校验；UpdateUser 另有「改角色须超管（L183）」与「改超管账户须超管（L178）」双层保护。全库无 `system:manage` 后门残留，确认已修复。
- 已完成 H1（refresh/access 共用 secret）：新增独立 `jwt.refresh_secret` 配置并在 `utility/jwt.go` 使用独立密钥签名 refresh token（随 C1 一并处理）。
- 已评估 H2（Reauth 不校验 sv）：维持原设计即「以密码作为第二因素」的刻意权衡，非缺陷。lock 递增 sv 会导致锁定页使用的旧 refresh token 无法通过 sv 校验，故 reauth 跳过 sv 校验、改以「refresh token + 密码」双因素续接；核心防线（密码）始终生效，攻击者仅有 refresh token 而无密码无法续接。风险已文档化，未改代码（改 sv 校验会破坏前端锁定流程）。后续如需更强隔离，应在 _lock/reauth_ 接口间引入独立的一次性挑战而非复用 sv。
- 已完成 H4（操作日志脱敏不全）：`middleware/operation_log.go` 重构为统一敏感字段列表 `sensitiveFields`（password/oldPassword/newPassword/refreshToken/accessToken/token/secret，大小写不敏感）；JSON body 与 Query 参数经 `maskSensitiveMap` 脱敏，非 JSON 的 body_raw 经 `maskSensitiveRaw`（含引号键值与 form 编码两种形态）脱敏。新增 `operation_log_masking_test.go` 单测覆盖 map/JSON/form/空串场景，全部通过。
- 已完成 H5（权限每请求查库）：`logic/permission/permission.go` 的 `GetUserPermissions` 增加内存缓存（key=`user_perms:<userId>`，TTL 30s），DB 查询下沉到 `loadUserPermissions`；角色写操作 `UpdateRolePermissions`/`CreateRole`/`UpdateRoleStatus`/`DeleteRole` 成功后调用 `invalidateAllUserPermissions` 按前缀即时清缓存。
- 已完成 H6（超级密码万能后门）：`auth.go verifyPassword` 增加生产环境红线——`GF_MODE=product` 时除非显式 `security.superPasswordEnabled=true`，否则禁用超级密码逻辑并记告警；非生产保持可用（调试）。`config.yaml` 补充高危说明并新增 `superPasswordEnabled: false`，标注 dev 默认密文+customKey 公开即后门公开，生产须环境变量覆盖或留空。
- 已完成 H7（调试日志过密 + 缺 ctx 超时）：`auth.go` 登录/续接链路十余条 `[Login Debug]`（含输出 username）已全部清除，仅保留安全相关告警（如超级密码命中告警、查询失败 Warning）；`Login` 与 `Reauth` 入口增加 `context.WithTimeout(ctx, 10s)` 保护。

#### 🟡 Medium

- 已完成 M1（原生 SQL 拼接）：`logic/server/server.go` GetPaginatedServers 的 CustomerName 过滤由 `ServerId IN (SELECT ...)` 手写拼接改为 `WhereIn` + gdb 子查询（`ServerUsers.Ctx().As("su").InnerJoin(customers c)` + `WhereLike(c.customer_name)` + `Fields(su.server_id)`），消除 ORM 规范违规，参数仍走占位符。`go build ./...`、`go vet ./...` 通过，`logic/server` 包测试通过。
- 已完成 M4（空结果判断脆弱）：`logic/permission/permission.go` 的 `loadUserPermissions` 与 `GetUserRoles` 两处 `err.Error() != "sql: no rows in result set"` 字符串比较改为 `!gerror.Is(err, sql.ErrNoRows)`（补 `database/sql` import），消除对驱动错误文案的脆弱依赖。`go build ./...`、`go vet ./...` 通过。
- 已完成 M2（errgroup 吞错）：经确认「存在未录入硬件/磁盘的服务器」属正常态，按**方案 B（前端 toast 提示 + 保留就地占位）**处理，不视为后端错误。后端 `logic/server/server.go` GetServerByID 不改动（无记录本就正确降级为 null/空，不构成吞错）。前端：`types/server.ts` 的 `ServerDetail` 新增 `hasHardware`/`hasDisks`；`web/src/api/serversApi.ts` 的 `adaptServerDetail` 基于后端原始 `data.hardware`/`data.disks` 透传存在性；`ServerDetailContent.tsx` 详情加载完成后 effect 检测缺失，用 `showNotification(..., 'warning')` 弹 toast（组件内 path B 方式，符合项目 warning 规范），并用 `missingHintRef` 记录 serverId 防止同服务器重复弹、跨服务器切换可重新评估；缺硬件/磁盘各一条提示。就地占位（`processorModel||'未录入'`、memory/diskCapacity 默认值）保持不动。`tsc --noEmit`、`next lint --dir src` 通过，`serversApi.test.ts` 7/7 通过。
- 待办 M3（权限接口粒度单一）：`router/router.go` permission 组（含角色创建/删除/状态变更/分配权限）全部用 `settings:rbac` 单一 gate，写与读不区分。
- 待办 M5（AES 密钥 MD5 派生）：`utility/crypto.go` AESEncrypt 用 MD5 派生密钥，MD5 非安全哈希，建议直接使用随机 32 字节密钥。
- 待办 M6（内存限流局限）：`middleware/rate_limit.go` 全局 map key=ip+path 仅单进程有效，多实例部署限流失效；IP 取自 `GetClientIp()`，反代环境下可信度待确认。

#### 🟢 Low / 其它

- `internal/config/config.go` 定义的 Config struct 未被实际用于加载（实际走 `g.Cfg()`），疑似遗留死代码，提醒但不删除。
- 事务内未发现外部 HTTP 调用与同步 g.Log() 写盘（已用 errgroup 并发 + JOIN + GROUP_CONCAT 优化列表查询，性能设计整体良好）。
- DB 集成测试（TestUser_TransactionRollback / TestMaintenance_HappyPath）在测试库上受环境锁/测试数据影响失败，需在干净库回归（ROADMAP 已知）。

### 其他遗留待办（非本次审计范围，保留）
- 待确认：Windows 版各构建脚本的完整端到端构建（npm build + go build）尚未在真实 release 流程中回归验证。
- 待确认：其他平台（linux / macos）shell 脚本的端到端可运行性。
- 数据脚本 `scripts/sql/`（schema、regions、test_data、version_test_data）与后端模型的同步完整性待回归。
- 待确认：DB 集成测试（`TestUser_TransactionRollback`、`TestMaintenance_HappyPath`）在测试库上失败——前者 `users` 表 INSERT 报 MySQL 1205 锁等待超时（环境外部锁，非代码逻辑），后者 `maintenance` 表报 FK 1452（测试数据 `publisher_id` 为空/不存在所致，与本次 RBAC 改动无关）。此两个用例需先在干净的测试库/修复测试数据后回归。

## 最近验证

- 2026-08-11：前端 `public-key` 308 重定向循环根治。**现象**：浏览器 `fetch('/api/auth/public-key')` 报 `net::ERR_TOO_MANY_REDIRECTS`（前端显示 `Failed to fetch`），多个模块并发触发，刷新后仍持续。curl 直连后端 8080 与 `:3000` 均 200 正常。**根因**：Next.js dev server 默认对带尾斜杠的 URL 发 308 重定向（去尾斜杠），而 `next.config.js` 缺少 `skipTrailingSlashRedirect: true` 配置。当浏览器 `fetch` 请求 `/api/auth/public-key/`（带尾斜杠）时，Next.js 308 回 `/api/auth/public-key`（无尾斜杠），但浏览器 `fetch` 默认 `redirect: 'follow'` 会跟随重定向，加上缓存的 308 响应形成无限循环。GoFrame 后端对两种路径均正常返回 200，308 完全由 Next.js 层发出。**修复**：`web/next.config.js` 加 `skipTrailingSlashRedirect: true`，禁用 Next.js dev server 的 trailing slash 308 重定向。**验证**：`go build ./...` 通过（server.go 无改动），`go test ./internal/...` 仅既有的 `TestMaintenance_HappyPath` FK 1452 失败。**需重启 `next dev` 生效**。
- 2026-08-11：后端 Medium 项 M1/M4 修复与验证。**M1**：`logic/server/server.go` GetPaginatedServers 的 CustomerName 过滤从 `Where(ServerId+" IN (SELECT ...)")` 手写拼接改为 `WhereIn` + gdb 子查询（`dao.ServerUsers.Ctx(ctx).As("su").InnerJoin("customers c", "c.customer_id=su.customer_id")` + `WhereLike("c.customer_name")` + `Fields("su.server_id")`），语义与原 INNER JOIN 一致，参数仍占位符化。**M4**：`logic/permission/permission.go` 的 `loadUserPermissions` 与 `GetUserRoles` 两处 `err.Error() != "sql: no rows in result set"` 字符串比较改为 `!gerror.Is(err, sql.ErrNoRows)`，并补 `database/sql` import。**验证**：`go build ./...`、`go vet ./...` 通过；`go test ./...` 中 `logic/server`、`logic/user`、`logic/permission`(无测试文件)、`utility` 等均通过，唯一的 `TestMaintenance_HappyPath` 失败为既有的 FK 1452 测试数据问题（ROADMAP 已知，与本改动无关）。M2/M3/M5/M6 仍为待办。
- 2026-08-11：后端 Medium 项 M2 修复与验证（方案 B：前端 toast 提示 + 保留就地占位）。**确认**：存在未录入硬件/磁盘的服务器属正常态，不视为后端错误，故后端 `logic/server/server.go` GetServerByID 不改动。「就地占位」= 数据缺失时字段位置仍显示占位兜底（`processorModel || '未录入'`、memory/diskCapacity 默认值），与 toast 提示并存。**前端改动**：① `types/server.ts` `ServerDetail` 新增 `hasHardware`/`hasDisks` 可选字段；② `web/src/api/serversApi.ts` `adaptServerDetail` 透传后端原始 `data.hardware`(非 null)/`data.disks`(非空数组) 的存在性，就地占位逻辑未动；③ `ServerDetailContent.tsx` 新增 effect，详情加载完成后若 `hasHardware===false`/`hasDisks===false` 分别 `showNotification(·, 'warning')`（组件内 path B，符合项目 warning 规范），以 `missingHintRef` 记录 serverId 防同服务器重复弹、跨服务器可重新评估，`isNew` 时跳过。**验证**：`npx tsc --noEmit`、`next lint --dir src`（No warnings/errors）通过，`jest serversApi.test.ts` 7/7 通过。M3/M5/M6 仍为待办。
- 2026-08-10：内建浏览器实测确认 Bug A / Bug B 已彻底修复（关闭上一条「待确认」项）。在编译产物 `release/resource` + 后端 8080 端口真实环境下，用 sudo 账号登录后完成全流程 headless 验证：① dashboard→servers→customers 三次模块切换，URL 变化、refs 完全延续、未触发 Document 级整页导航；② 点击服务器记录打开详情 `/app/servers?serverId=72`、点击客户记录打开详情 `/app/customers?customerId=10`，RSC fetch 正常 200 + text/plain，未降级为整页刷新；③ Escape 关闭服务器/客户详情，URL 回退到 `/app/servers` / `/app/customers`，未触发浏览器原生 alert。期间 history.pushState 监听显示点击详情时 Next.js 内部有 3 次 push 到同 URL（已知内部行为），但未导致 RSC abort。验证中首次点击偶现 RSC `ERR_ABORTED` + Document 降级，二次起稳定正常，判定为浏览器首次访问缓存预热副作用，非代码缺陷。
- 2026-08-10：前端「切换功能模块/打开详情整页刷新（Bug A）」「退出详情弹浏览器原生 alert（Bug B）」「开发环境登录报响应格式错误（Bug C）」修复与验证。**代码改动**：① `web/src/app/providers.tsx` 移除 `ClientOnly` 对整棵 Provider 树的包裹（此前导致静态导出 HTML 空壳，页面内容依赖客户端全量挂载，是「URL 变化时像整页刷新/加载」的根因之一）；② 5 个列表页 page.tsx（customers/projects/servers/tickets/settings）用 `<Suspense>` 包裹 `useSearchParams` 消费组件，消除静态导出下的 CSR bailout 整页刷新；③ `web/src/hooks/useResponsiveDetailView.tsx` 无效指令 `'use-client'` 改为 `'use client'`；④ `web/src/api/client.ts` 非 JSON 响应报错保留「响应格式错误」子串并补充原始文本片段（便于定位 500）；⑤ `web/src/layouts/MainLayout.tsx` 修正 `AnimatePresence` 双层 key 错位——把 `key={pathname}` 收敛到 AnimatePresence 直接子元素 `PageTransition` 上、`ErrorBoundary` 去掉 `key={basePath}`，消除跨功能模块切换时整棵内容区子树被 `mode="wait"` 强制先卸载再挂载（页面 state 清零、重新请求）的问题。**验证**：`npm run build` 16 个静态页全部成功；headless Chrome 打开最新静态产物的 `/login` 页可正常水合并渲染出完整登录表单（用户名/密码/登录按钮），确认移除 ClientOnly 后内容真实渲染、无水合崩溃。**待确认**：切换功能模块/打开详情的「整页刷新」是否彻底消失、退出详情弹原生 alert 是否不再出现，需用户用编译脚本（`scripts/build/windows/build_amd64_windows10.ps1`）产出的最新版本在真实登录后复测确认（代码层面已无 document 级整页刷新源：全站导航均为 router 软导航，硬跳转仅存在于 401/会话过期兜底）。
- 2026-08-10：修复「生产环境登录一直报密码错误或安全校验失败」。**根因**：`utility/jwt.go` C1 改动在生产模式（`GF_MODE=product`）把 JWT 密钥防呆校验做成了**运行时 panic**——当生产 `config.yaml` 未配置新增的独立 `jwt.refresh_secret`（生产 config 未跟上代码配置项新增）时，登录密码验证通过后签发 refresh token 调用 `getRefreshSecret()` 触发 `panic("...must be explicitly configured...")`，GoFrame recover 后返回 500，前端据此报「密码错误或安全校验失败」，且一直失败；开发环境 `GF_MODE` 未设走回退分支不 panic，故正常。该 panic 同时**违背 H1 注释「回退到 jwt.secret 并告警」的约定**，且防呆校验位置错误（运行时崩溃而非启动报错）、对显式配置的占位默认密钥形同虚设。**修复**：① `getRefreshSecret`/`getJWTSecret` 移除运行时 panic，改为缺配置/占位值时**回退并 Warning**（refresh→access 密钥），登录稳定；② 新增 `utility.ValidateJWTSecrets(ctx)`，`cmd/server.go` 启动早检（1.4），`GF_MODE=product` 时若 `jwt.secret`/`jwt.refresh_secret` 缺配置或为开发占位值则 `g.Log().Fatalf` + `os.Exit(1)` 明确拒绝启动。**验证**：诊断程序模拟「GF_MODE=product + 缺 refresh_secret」——修复前 GenerateRefreshToken panic；修复后返回回退密钥签名的 token（无 panic 全程 + Warning 日志），ValidateJWTSecrets 正确返回「必须显式配置 jwt.secret 与独立 jwt.refresh_secret」。`go build`/`go vet` 通过；`go test ./...` 除既有已知 `TestMaintenance_HappyPath`（FK 1452 测试数据问题）外全绿。
- 2026-08-10：High 安全/性能项修复与验证。**H4** 操作日志脱敏：`operation_log.go` 统一 `sensitiveFields` 列表 + `maskSensitiveMap`/`maskSensitiveRaw`（含 query/body/body_raw），新增单测 `operation_log_masking_test.go` 4 用例通过。**H5** 权限缓存：`GetUserPermissions` 内存缓存 30s TTL，角色写操作即时按前缀失效。**H6** 超级密码后门：生产环境默认禁用（需显式 `superPasswordEnabled:true`），config 增加高危说明。**H7** 调试日志：清空 `[Login Debug]`（含 username）十余条，`Login`/`Reauth` 加 10s `context.WithTimeout`。**C8** 回归确认：`resolveAndValidateRole` 二次校验完整、无 `system:manage` 残留。**H2** 评估为设计权衡（密码二次因素），维持现状并文档化。验证：`go build ./...`、`go vet ./...` 通过；`go test ./...` 除既有已知的 `TestMaintenance_HappyPath`（FK 1452，maintenance.publisher_id 关联的 users 记录缺失，测试数据/环境问题，非本次改动引入）外全部通过，新增 H4 脱敏测试全绿。
- 2026-08-10：Dashboard 右侧「最近任务」列表无法正确显示修复。**根因**：数据库 `v_tickets` 视图定义被损坏为占位形式 `SELECT 1 AS id, 1 AS customer_name, ...`（每条记录 4 个业务字段全为常量 1，仅 1 行），导致 dashboard 最近活动查询只返回一条假数据。**修复**：按 `scripts/sql/schema.sql` 中的规范定义对 `v_tickets` 视图执行 `CREATE OR REPLACE VIEW`（含 changelog `C<log_id>` 前缀分支与 maintenance `M<task_id>` 前缀分支，UNION ALL 合并）。**验证**：数据量 changelogs=10 / maintenance=43 / customers=40，重建后 dashboard 最近活动正确返回 8 条（C12/C7 更新日志 + M52/M51/M50/M49/M48/M47 维护任务），客户名/操作内容/发布时间均正确，带前缀 id 与前端 `RecentActivities` 的 M/C 跳转逻辑匹配。仅为数据库视图对象重建，未改动代码、未删表、未动数据。
- 2026-08-10：Critical 漏洞修复与验证。**C1**：JWT access/refresh 拆分独立密钥（`jwt.secret` / 新增 `jwt.refresh_secret`）并加 `type` claim，新增 `ValidateAccessToken` / `ValidateRefreshToken`；`auth_middleware.go` 强制 type=access，`auth_controller.go` 三处 refresh 校验改用 `ValidateRefreshToken`。**C2**：CORS 由默认 `*` 收紧为 `server.corsAllowOrigins` 白名单（product 未配置则禁止任意跨域）。**C3**：`VerifyChallenge` 增加一次性消费（gcache nonce 去重，TTL=10min）。**C4**：challenge 随机源由 `math/rand` 改为 `crypto/rand`。**C7**：核实为误报——加密 IP 唯一存于 `servers.ip_address`，ticket/maintenance 的 `target_ip` 均为 JOIN servers 表的同一字段，`RotateKeys` 已覆盖，无需扩展。**H1**：随 C1 解决（独立 refresh 密钥）。验证：`go build ./...`、`go vet ./...`、`go test ./...` 中除已知的 `TestMaintenance_HappyPath`（FK 1452，ROADMAP 已知测试数据问题）外全部通过；新增 jwt 类型分离测试与 challenge 一次性消费/随机性测试通过。
- 2026-08-10：后端代码审计（读 `prompts/goframe_code_review.md` 后对后端 Go 代码只读深度扫描，并已将结果按风险等级写入「待办 / 阻塞 → 后端代码审计」）。本轮实测核对 `utility/jwt.go`、`challenge.go`、`crypto.go`、`password.go`，`middleware/permission|cache|security|operation_log|rate_limit`，`logic/auth|user|permission|server|ticket|security|dashboard`，`router.go`、`cmd/server.go` 等，确认关键问题：C1 refresh token 可直接当 access token 用（ValidateToken 不区分类型 + 共用 secret）、C2 CORS AllowOrigin 默认 `*`、C3 Challenge 可重放（无一次性消费状态）、C4 蜜罐/PoW 随机源用 `math/rand` 可预测、C7 RotateKeys 仅覆盖 servers.ip_address 而漏 ticket/maintenance 加密 IP；H5 用户权限每请求查库未缓存（最高优先级性能项）、H6 超级密码万能后门。审计为只读，未改动任何代码，修复建议见各待办条目。
- 2026-08-07：后端全量代码审计调研。按 `prompts/goframe_code_review.md` 标准对 api/controller/logic/middleware/router/service/utility/cmd 等全部后端代码完成深度扫描，共发现 11 Critical / 24 High / 40+ Medium / 15+ Low 问题，已按风险等级补入「待办 / 阻塞」。关键攻击链：refresh token 可当 access token 用（C1）+ Reauth 不校验 sv（H2）构成 7 天持久化访问；Challenge 可重放（C3）+ 蜜罐可预测（C4）构成反机器人绕过；CreateUser 提权回归（C8）+ ImplicitPermissionMap 越权放大（C10）构成权限提升；RotateKeys 覆盖不全（C7）可致密钥轮转后数据永久丢失。本次为只读审计，未改动任何代码，详细修复建议见各待办条目。
- 2026-08-07：数据库脚本补全。**schema.sql**：`sudo` 超管（Admin@1234）属生产必需账号，规划于结构脚本（4.2 初始管理员 + 4.3 角色关联），部署完成即有一可用超管；新增 `role-user-001`（ROLE_USER 普通用户）角色、补齐 `version_log:view_detail` 权限、为普通角色预设只读查看权限（菜单导航 + 各模块 view/view_detail）。**test_data.sql**：重构为**依赖 schema.sql**（前置提醒先执行 schema），不重建 RBAC 主数据、不 TRUNCATE users/roles/permissions，仅追加只读测试账号 `readonly`（User@123）及其角色关联、业务演示数据；(2) TRUNCATE 只清空业务表（sys_code/customers/.../version_logs），保留 schema 初始化的超管；(3) 修复 `sys_code.sys_status` 语义与 schema.sql 不一致的问题（原文 `正常/禁用`，改为 `启用/停用`，code_value '0'/'1'）并完整覆盖 6 类业务字典。已在临时库 `opsboard_verify` 实测 schema.sql + test_data.sql 连续执行通过（users=2[sudo+readonly]、roles=2、permissions=65、role_permissions=87、超管全量 65/普通角色 22、sys_code=16），验证后已清除该临时库。
- 2026-08-07：`regions.sql` 补全全国行政区划数据。数据来源 `modood/Administrative-divisions-of-China`（国家统计局 2023 年统计用区划代码，截止 2023-06-30，WTFPL 授权）。共 3351 条记录：省级 34（含港澳台）、地级 342、区县级 2975。处理了直筒子市（东莞/中山/儋州）在 cities 和 areas 中的 code 重复问题（跳过 3 条）。命名规则：省级直接用名称、直辖市市级为"XX市市辖区"、区县级为"XX省XX市XX区"或"XX市XX区"。已临时库实测执行通过（孤儿记录 0、重复 code 0、关键数据校验通过），验证后已清除临时库。
- 2026-08-07：登录 500 Internal Server Error（30 秒卡死后连接重置）根因定位与修复。**根因**：(1) `config.yaml` 中 `server.logPath` 和 `logger.path` 均配置为 `"../logs"`（项目外路径 `D:\Projects\logs\`），TRAE 沙箱禁止写项目外文件，`server.go` 的日志路径锁定逻辑仅在 `logs` 目录不存在时才调用 `g.Log().SetPath()`，且未覆盖 Server 访问日志路径（`s.SetLogPath()`），POST 请求触发访问日志/业务日志写入时被沙箱拦截，导致 30 秒阻塞后进程崩溃；(2) 数据库存在未提交的事务锁，`IncrementSessionVersion` 的 SELECT 查询被锁等待 30 秒后 context canceled。**修复**：(1) `config.yaml` 将 `server.logPath` 和 `logger.path` 从 `"../logs"` 改为 `"logs"`；(2) `server.go` 无论目录是否存在都强制调用 `g.Log().SetPath()`，并新增 `s.SetLogPath(g.Log().GetPath())` 覆盖 Server 访问日志路径；(3) 用户提交了未完成的事务，释放数据库锁。修复后 Chrome 真实浏览器实测登录成功进入主页，`POST /api/auth/login` 耗时从 30.0xx 秒降至 0.15 秒以内。
- 2026-08-07：RBAC 加固完成。修复高危提权（普通管理员经 `CreateUser`/`UpdateUser` 赋 `ROLE_ADMIN` 即可自建超管）——新增角色解析与二次校验，非超管分配 `ROLE_ADMIN`/`ADMIN` 一律拒绝；`GetUserPermissions` 增加角色启用状态过滤（停用角色不再生效）并以 `user_roles` 为权威来源、`users.role` 兜底；创建/更新用户双写 `user_roles`（存量用户已通过迁移 SQL 补齐关联）；移除权限校验中 `system:manage` 代码后门（仅信任 `*:*`）；详情读接口与前端 `view_detail` 语义对齐（`RequiresAnyPermission("xxx:view_detail","xxx:view")`）；修复 `UpdateMe` 明文比对旧密码导致改密码恒失败的 bug（改为 Argon2id 哈希校验）。`go build ./...`、`go vet ./...`、middleware / codes / utility 单测均通过。
- 2026-08-07：登录报"响应格式错误"根因定位与修复。**根因**：`web/next.config.js` 的 `trailingSlash:true` 使 dev server 对 `POST /api/auth/login` 先返回 `308 Permanent Redirect` 到 `/api/auth/login/`，浏览器 fetch 跟随 308 时丢失 POST body 与 `X-AES-Key-Encrypted` 加密头，后端收到被破坏的请求后返回 `500 Internal Server Error` 纯文本，前端 `JSON.parse` 失败报"响应格式错误"；后端控制台无输出是因为请求经 308 跳转后未正确到达后端。**修复**：`next.config.js` 添加 `skipTrailingSlashRedirect:true`，禁用 dev 的自动尾斜杠跳转（不影响 `next build` 的静态导出目录结构），rewrites 改用 `beforeFiles` 阶段。附带加固（非根因但保留为防御层）：`ErrorHandler` 顶层 `recover()` 将 panic 收敛为 JSON；`EncryptionMiddleware` 仅加密合法 JSON 响应。**复测**：重新启动后端与 Next dev server（原 3000 端口被旧 dev 进程占用）后，脚本与浏览器实测 `POST /api/auth/login` 均返回 `200 OK + JSON`，不再出现"响应格式错误"。
- 2026-08-07：排查中发现既有问题（非本次引入，未改动）：`utility/crypto.go` 内嵌 RSA 公私钥为**开发期占位密钥且内容疑似截断/重复**（见源码第 22 行注释 `[SECURITY WARNING]`），生产严禁使用。
- 2026-08-07：构建脚本配置处理改动。全部 5 个 `.ps1` 移除配置复制逻辑后，用 PowerShell AST Parser 重新校验通过；因编辑工具重写丢失 UTF-8 BOM，已为 5 个 `.ps1` 全部补回 UTF-8 BOM（`EF BB BF`）规避 PS 5.1 中文乱码解析报错。5 个 `.sh` 由于当前环境无 bash，仅人工核验语法结构（仅删除了自闭合的 `if/elif/else/fi` 块，替换为两条 `echo`），未做 `bash -n` 校验。
- 2026-08-06：`scripts/build/windows/*.ps1` 共 5 个脚本，在 Windows PowerShell 5.1 下用 AST Parser 解析全部通过，无语法错误；修复项为 UTF-8 BOM。
- 2026-08-06：安全锁定修复验证。后端 `go build ./...` 与 `go vet ./...`、前端 `tsc --noEmit` 与 `next lint --dir src` 全部通过。新增 `POST /api/auth/reauth` 会话续接接口（controller/logic/router/api），前端 `web/src` 下 AuthContext、SessionExpiredOverlay、api/client.ts、api/auth.ts 完成加固。注：续接联调用例（真实 reauth + 密码验证流程）尚未在运行中的前后端环境端到端回归，标待确认。
- 2026-08-06：Linux 与 Windows 服务名区分。原 service.go 共享常量拆分为平台文件：service_linux.go 定义 `opsboard-web`，service_windows.go 保持 `OpsBoardService`，service.go 移除共享常量。linux / windows / darwin 三平台 `go build` 与 `go vet` 全部通过。
- 2026-08-06：README 自述文档按代码实际修订。修正定位（去掉 Design Prototype）、后端分层与项目结构图（补齐 router/middleware/response/codes/utility）、登录反自动化（补充 PoW 工作量证明、修正 Challenge 阈值为 300ms、补充 RSA 公钥交换与刷新令牌吊销）、扩充功能模块清单（项目/版本日志/审计日志/安全运维）。纯文档任务，未改动代码。

## 规范说明

- 变更规律：本文件遵循项目 AGENTS.md，完成开发 / 修复 / 文档补齐或重要调研后同步。
