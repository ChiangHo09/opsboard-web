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

- 待确认：Windows 版各构建脚本的完整端到端构建（npm build + go build）尚未在真实 release 流程中回归验证。
- 待确认：其他平台（linux / macos）shell 脚本的端到端可运行性。
- 数据脚本 `scripts/sql/`（schema、regions、test_data、version_test_data）与后端模型的同步完整性待回归。
- 待确认（上线前按后端已标注 TODO 处理）：refresh token 与 access token 共用 `jwt.secret`，需配置独立 `jwt.refresh_secret` 加固。
- 待确认：DB 集成测试（`TestUser_TransactionRollback`、`TestMaintenance_HappyPath`）在测试库上失败——前者 `users` 表 INSERT 报 MySQL 1205 锁等待超时（环境外部锁，非代码逻辑），后者 `maintenance` 表报 FK 1452（测试数据 `publisher_id` 为空/不存在所致，与本次 RBAC 改动无关）。此两个用例需先在干净的测试库/修复测试数据后回归。

## 最近验证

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
