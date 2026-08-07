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

### 后端代码审计待修复（2026-08-07 按 `prompts/goframe_code_review.md` 全量扫描）

#### Critical（立即修，可被直接利用）
- C1 JWT 令牌类型未区分，refresh token 可当 access token 使用：`utility/jwt.go` claims 增加 `type` 字段，`ValidateToken` 增加类型校验，`AuthMiddleware` 调 `ValidateToken(token, "access")`。
- C2 RSA 私钥硬编码在 `utility/crypto.go` L24-58：改为配置文件/KMS 加载，启动时校验有效性，无效拒绝启动。
- C3 Challenge 可重放无一次性校验：`utility/challenge.go` 用 Redis/内存记录已使用 payloadData 哈希，TTL 10 分钟。
- C4 Challenge 随机源用 math/rand 且蜜罐字段熵不足：改用 `crypto/rand`，蜜罐字段至少 16 字节随机，去掉固定前缀 `form_sys_`，PoW 难度提升到 5-6。
- C5 JWT 密钥生产校验脆弱：`utility/jwt.go` L29 `g.Cfg().Get("JWT_SECRET")` 实为读配置而非 OS env；L35 `GF_MODE=="product"` 判定脆弱。改 `os.LookupEnv`，启动时强制校验非空非默认值。
- C6 refresh token 与 access token 共用 `jwt.secret`：配置独立 `jwt.refresh_secret`，refresh token 单独签名。
- C7 RotateKeys 仅扫描 servers.ip_address，遗漏 ticket/maintenance 的 target_ip 与 superPassword：`internal/logic/security/security.go` L58 补全扫描范围，引入"加密字段注册表"。
- C8 CreateUser 超管角色提权回归：`internal/logic/user/user.go` L105 `isSuperAdmin` 硬编码 true，改基于当前请求用户权限判断。
- C9 用户密码 Argon2id 哈希通过响应体泄露：`internal/model/entity/users.go` L15 `Password` 带 `json:"password"` tag，定义 UserPublic DTO 剥离敏感字段，覆盖 GetMe/UpdateMe/CreateUser/UpdateUser/GetUserByID/GetUserList/审计日志接口。
- C10 ImplicitPermissionMap 将 settings:logs/version/dev 映射到 menu:settings 造成越权放大：`internal/middleware/permission.go` L27-29 删除这三条映射，写操作严禁走隐式继承。
- C11 DeleteRole 未检查角色下是否仍有用户：`internal/logic/permission/permission.go` L335-369 删除前 Count 校验，删除后递增受影响用户 session_version。

#### High（短期修复）
- H1 refresh token 7 天内可无限刷新无旋转：每次 `/auth/refresh` 签发新 refresh token 并递增 sv，旧 token 立即失效。
- H2 Reauth 不校验 sv，密码修改/用户禁用/删除未递增 session_version：UpdateMe/UpdateUser/DeleteUserByID 补递增；Reauth 校验 sv。
- H3 Lock 接口未认证可被滥用 DoS：`/auth/lock` 增加审计日志，限流维度改 user_id。
- H4 账号锁定期间已签发 token 仍有效：`RecordFailedAttempt` 触发锁定时同步调用 `IncrementSessionVersion`。
- H5 GetUserPermissions 每请求查库无缓存：引入 gcache/Redis 按 userId 缓存（TTL 5-10 分钟），在 UpdateRolePermissions/UpdateRoleStatus/DeleteRole/DeleteUserByID/UpdateUser 等变更点主动失效。
- H6 DeleteUserByID 未级联清理 user_roles：事务内先删 user_roles 再删 users；核对 schema.sql 外键约束是否带 ON DELETE CASCADE。
- H7 UpdateRolePermissions/UpdateRoleStatus 变更后未失效用户会话：批量递增受影响用户 session_version。
- H8 UpdateMe Username 修改无密码二次确认：修改 Username 时强制要求并校验 OldPassword。
- H9 CreateServer 返回密文 IP 且 ServerId=0：`internal/logic/server/server.go` L218-221 logic 层局部变量保存明文，事务后回填。
- H10 UpdateServer 直接采纳前端 map，字段白名单不严：`internal/controller/server_controller.go` L131-188 改结构体绑定 + gconv.Map 或显式白名单。
- H11 DeleteCustomerByID 依赖 ON DELETE CASCADE 级联删服务器/项目：删除前显式检查 servers/projects 引用，或 schema 改 ON DELETE RESTRICT。
- H12 导出接口一次性加载 10000 条无超时：`internal/logic/excel/excel.go` 改流式/分批查询 + `excelize.NewStreamWriter`，加 ctx 超时，数据量上限检查。
- H13 maintenance 时间过滤用 DATE() 导致索引失效：`internal/logic/maintenance/maintenance.go` L49-54 改 WhereGTE/WhereLTE。
- H14 maintenance 列表嵌入 3 个相关子查询：L73-103 改 WhereIn 批量查询内存聚合。
- H15 DeleteMaintenanceTaskByID 未级联删 targets：L379-384 事务内先删 maintenance_targets。
- H16 audit.CreateLog 用裸 go func()：`internal/logic/audit/audit.go` L36-61 改 grpool，用 gctx.New 保留 trace。
- H17 sys-codes 路由挂 MiddlewareHandlerResponse 与统一响应规范不一致：`internal/router/router.go` L373-389 移除，改 response.Success + ErrorHandler。
- H18 CORS AllowOrigin 默认放通所有源：`internal/cmd/server.go` L135-146 从配置读白名单动态回显。
- H19 AES 密钥派生用 MD5：`utility/crypto.go` L106-128 改 SHA256 取 32 字节 AES-256 或 HKDF，废弃 MD5 路径。
- H20 操作日志脱敏字段不完整：`internal/middleware/operation_log.go` L169-175 改白名单机制，递归遍历嵌套，高敏感接口（rotate-keys）跳过 body。
- H21 CSRF 中间件为死代码：`internal/middleware/csrf.go` 删除或补单测后挂载，同步修正 README/ROADMAP 描述。
- H22 限流器仅内存 map，多实例失效：`internal/middleware/rate_limit.go` 改 Redis 滑动窗口，清理周期降到 10 分钟。
- H23 示例配置默认开 SQL debug 含弱密码与默认密钥：`manifest/config/example.config.yaml` debug 改 false，secret/customKey 留空，hack 数据库密码改占位。
- H24 proxyAllow 开启但无信任代理白名单：`manifest/config/example.config.yaml` L15 显式配置 proxyAllowIp，未配置时视为 false。

#### Medium（中期修复，按主题分小批）
- 性能：maintenance 列表与详情 SQL 重复未抽公共构造器（L73-103 vs L119-150）；事务内循环单条插入 targets（L262-274、L362-374）改批量 Insert；dashboard VTickets WhereNot 全表 COUNT（`dashboard.go` L74）；列表 COUNT 与 SCAN 不在同一事务；深分页未用游标分页（offset>10000）；customer GetAllRegions 缓存无失效（`customer.go` L183-206）；sys_code 缓存击穿风险（`sys_code.go` L34-62 改 gcache.GetOrSetFunc）；全局无 ctx 超时。
- 安全：LockoutUntil 提示泄露用户存在（`auth.go` L114-117）；Challenge 不绑定 IP；IncrementSessionVersion 非原子（改 `SET session_version = session_version + 1`）；RotateKeys 无事务无锁；RotateKeys 权限 settings:dev 过宽（新增 security:rotate-keys 独立权限）；超级密码解密失败静默跳过且比对非常量时间；Access Token 未写 sv；EncryptionMiddleware 解密失败仍消耗 RSA CPU 可被 DoS（握手失败 IP 独立限流）；customer note 未 StripHTML；UpdateCustomer 字段过滤不严未 delete created_at/customer_id；UpdateUserReq Password 非必填但 ConfirmPassword 用 same:Password 校验语义混乱；UpdateMeReq 缺 ConfirmPassword。
- 可维护性/规范：操作日志脱敏不递归；非 JSON Body 明文落库；operation_log 挂 GET 路由噪音；audit 用 gerror.New 非 codes（`audit.go` L135）；dashboard 用 time.Now 非 gtime 且时区硬编码 time.Local；dashboard errgroup 第 4 个 goroutine 永远返回 nil 吞 err（L83-134）；dashboard 类型断言不安全（L146）；maintenance controller 绕过 r.Parse（L45-50）；maintenance 分页响应用 Success 而非 SuccessWithPage；sys_code UpdateSysCode 用 OmitEmpty 零值无法清空；sys_code 类型断言不安全（L147）；version_log GetVersionLog 未找到返回 (nil,nil) 与其他模块不一致；version_log UpdateVersionLog 无 OmitEmpty 无乐观锁；logic 层 dao 错误未 gerror.WrapCode 包装可能泄露表名/列名；config.go 配置结构与实际使用不匹配是死代码；限流常量散落 router.go 和 server.go；SanitizeHTML 每次重建 Policy；StripHTML 大小写处理不完整；LogDetails 类型为空 interface{}；时间字段全用 string 无 gtime 校验；配置用相对路径 "../logs"；服务模式不写 PID 文件导致 --stop 失效。

#### Low（长期优化）
- challenge.go 过期时间与 PoW 难度硬编码无法配置化。
- LoginReq 未在 Controller 层校验 Challenge 字段。
- r.Parse 错误直接返回 err.Error() 可能泄露内部信息。
- 各 controller 重复 nil 判断（ticket/customer/project，logic 已返回 NotFound）。
- "1062"/"Duplicate entry" 魔法字符串散落 server/customer/project，应抽 isDuplicateEntry(err)。
- CreateServer（不带 users）疑似死代码。
- 单表 Insert/Delete 过度包事务（customer/project/changelog/version_log 多处）。
- `affected, _ := res.RowsAffected()` 多处忽略错误。
- 状态魔法值 "完成"/"挂起" 散落 maintenance/changelog。
- 链式调用对齐风格不一致，长 SQL 单行拼接。
- cmd.go 中 `var Main = gcmd.Command{}` 死代码。
- 404 兜底 API 路径判断 `uri[:4] == "/api"` 不精确。
- validate.go RequireMapField 类型断言不完整，CheckFields 不收集所有错误。
- security_tool.go 明文输入密钥，忽略错误。
- 注释中英文混用。

### 其他遗留待办（非本次审计范围，保留）
- 待确认：Windows 版各构建脚本的完整端到端构建（npm build + go build）尚未在真实 release 流程中回归验证。
- 待确认：其他平台（linux / macos）shell 脚本的端到端可运行性。
- 数据脚本 `scripts/sql/`（schema、regions、test_data、version_test_data）与后端模型的同步完整性待回归。
- 待确认：DB 集成测试（`TestUser_TransactionRollback`、`TestMaintenance_HappyPath`）在测试库上失败——前者 `users` 表 INSERT 报 MySQL 1205 锁等待超时（环境外部锁，非代码逻辑），后者 `maintenance` 表报 FK 1452（测试数据 `publisher_id` 为空/不存在所致，与本次 RBAC 改动无关）。此两个用例需先在干净的测试库/修复测试数据后回归。

## 最近验证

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
