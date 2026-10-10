# OpsBoard 后端代码分级修复计划

> **计划制定日期**：2026-10-10  
> **关联报告**：[`BACKEND_AUDIT_REPORT.md`](./BACKEND_AUDIT_REPORT.md)  
> **实施原则**：**安全优先、最小改动、单向依赖、严格回归**。每个修复阶段均需独立编译并通过单元测试后再推进下一阶段。

---

## 一、阶段规划路线图

```
+-------------------------------------------------------------+
| Phase 0: 紧急阻断修复 (P0 - Security & Data Leakage)          |
| -> 修复密码哈希泄露、下沉 Controller 直连 DAO、移除后门与硬编码密钥 |
+-------------------------------------------------------------+
                              |
                              v
+-------------------------------------------------------------+
| Phase 1: 核心规范与安全加固 (P1 - Security & ORM Hardening)   |
| -> 修复 CORS、收敛权限映射、规范 ORM DO、移除手动时间字段、补齐错误码 |
+-------------------------------------------------------------+
                              |
                              v
+-------------------------------------------------------------+
| Phase 2: 架构契约与可维护性治理 (P2 - Architecture & Cleanups)|
| -> 改造 map[string]any 更新通道、优化事务边界、收敛双响应与死配置   |
+-------------------------------------------------------------+
```

---

## 二、Phase 0：紧急阻断修复 (P0)

> **目标**：消除 OWASP 阻断级安全漏洞与严重的分层契约破坏。必须优先完成。

### 1. [P0-1] 消除用户接口密码哈希暴露 (B-SEC-01)
- **风险等级**：🔴 BLOCKER
- **影响范围**：`api/user/v1/user.go`, `internal/controller/user_controller.go`, `internal/model/entity/users.go`
- **实施步骤**：
  1. 在 `api/user/v1/user.go` 中定义安全的用户数据返回 DTO 结构体 `UserItem`（排除 `Password` 字段）；
  2. 修改 `GetMeRes`、`GetListRes`、`GetUserRes` 中的嵌入类型，由直接嵌入 `*entity.Users` 改为 `UserItem`；
  3. 在 `internal/controller/user_controller.go` 中使用 `gconv.Struct` 将 Entity 转换为 API DTO；
  4. 作为纵深防御，在 `internal/model/entity/users.go` 的 `Password` 字段追加 `json:"-"` 标签。
- **验证方式**：
  - 启动后调用 `GET /api/users/list`、`GET /api/users/me`，检查响应 JSON 中绝对不包含 `password` 字段。

---

### 2. [P0-2] 下沉 Controller 直连 DAO 操作至 Service 层 (B-ARCH-01)
- **风险等级**：🔴 BLOCKER
- **影响范围**：`internal/service/auth.go`, `internal/logic/auth/auth.go`, `internal/controller/auth_controller.go`
- **实施步骤**：
  1. 在 `internal/service/auth.go` 接口 `IAuth` 中增加两个方法：
     - `ValidateSession(ctx context.Context, sessionId string) (bool, error)`
     - `RevokeSession(ctx context.Context, sessionId string) error`
  2. 在 `internal/logic/auth/auth.go` 中实现上述方法：
     - `ValidateSession` 需核查 `session_id` 存在且 `expires_at > gtime.Now()`；
     - `RevokeSession` 执行对应会话的删除，并记录业务审计日志；
  3. 重构 `internal/controller/auth_controller.go` 的 `RefreshToken` 和 `Lock` 方法，移除对 `dao.UserSessions` 的直接调用，改调 `service.Auth().ValidateSession` 和 `service.Auth().RevokeSession`；
  4. 移除 `auth_controller.go` 顶部的 `import "opsboard-backend/internal/dao"`。
- **验证方式**：
  - `grep -rn "internal/dao" internal/controller/` 必须零匹配；
  - 运行 `go test ./internal/logic/auth/...`。

---

### 3. [P0-3] 剥离硬编码 RSA 私钥与生产后门配置 (B-SEC-02, B-SEC-03)
- **风险等级**：🔴 BLOCKER
- **影响范围**：`utility/crypto.go`, `internal/service/middleware/encryption.go`, `manifest/config/config.yaml`, `internal/router/router.go`
- **实施步骤**：
  1. 经确认前端已完全废弃传输层 AES/RSA 握手（`web/src` 零依赖）；
  2. 在 `internal/router/router.go` 中注销 `s.Use(service.EncryptionMiddleware().Middleware)` 全局中间件挂载；
  3. 清理 `utility/crypto.go` 中硬编码的 `serverPrivateKeyPEM` 常量；
  4. 修改 `manifest/config/config.yaml`：
     - 设置 `security.superPasswordEnabled: false`；
     - 轮换已公开泄露的 `customKey`；
     - 确保多环境生产配置能够安全接管。
- **验证方式**：
  - 发送常规 API 请求与携带 `X-AES-Key-Encrypted` 头的请求，确认业务均能正常解构处理且无任何密钥解析报错。

---

## 三、Phase 1：核心规范与安全加固 (P1)

> **目标**：修复认证生命周期漏洞、对齐 ORM 核心铁律、收敛权限越权面。

### 1. [P1-1] 修复 CORS 多域名白名单解析与响应 (M-SEC-01)
- **影响文件**：`internal/cmd/server.go`
- **修复方案**：
  解析 `server.corsAllowOrigins` 为切片。当接收到请求时，比对请求的 `Origin` 是否在白名单中：若在，则将 `corsOptions.AllowOrigin` 设为该单一 Origin 并回显；若未命中且非生产模式才允许退化为 `*`。
- **验证**：多子域跨域发起预检 `OPTIONS` 请求，验证 `Access-Control-Allow-Origin` 返回单一有效 Origin 且浏览器无告警。

---

### 2. [P1-2] 修复权限隐式映射中的越权写风险 (M-SEC-02)
- **影响文件**：`internal/middleware/permission.go`
- **修复方案**：
  从 `ImplicitPermissionMap` 中删除 `"settings:dev": {"menu:settings"}` 映射关系。保留读取类菜单映射，确保调用高危接口 `POST /api/security/rotate-keys` 必须具备显式 `settings:dev` 权限。
- **验证**：使用仅有 `menu:settings` 的角色账号请求密钥轮转接口，断言返回 `10004` (Forbidden)。

---

### 3. [P1-3] 规范 ORM 写操作：禁用 `g.Map` 并改为 DO 结构体 (M-ORM-01)
- **影响文件**：
  - `internal/logic/permission/permission.go`
  - `internal/logic/changelog/changelog.go`
  - `internal/logic/maintenance/maintenance.go`
- **修复方案**：
  1. `permission.go:426` 角色状态更新改为：
     ```go
     dao.Roles.Ctx(ctx).Where(cols.RoleId, roleId).Data(do.Roles{Status: status}).Update()
     ```
  2. `changelog.go` 与 `maintenance.go` 状态更新改为使用 `do.Changelogs` 配合 `gdb.Raw("version + 1")`；
  3. `permission.go:341` 批量插入改为 `[]do.RolePermissions` 结构体切片。
- **验证**：执行 `go test ./internal/logic/permission/...`。

---

### 4. [P1-4] 移除手动赋值 `created_at` / `updated_at` (M-ORM-02)
- **影响文件**：
  - `internal/logic/user/user.go`
  - `internal/logic/audit/audit.go`
  - `internal/logic/error_log/error_log.go`
  - `internal/logic/maintenance/maintenance.go`
- **修复方案**：
  删除手写注入的 `CreatedAt: gtime.Now()` 和 `UpdatedAt: gtime.Now()`，完全交由 GoFrame ORM 底层自动填充，消除时钟不同步隐患。
- **验证**：新增用户、写入审计日志，核查数据库中 `created_at` 字段是否自动生成有效时间。

---

### 5. [P1-5] 规范业务预期错误码：消除误报 HTTP 500 (M-ERR-01, M-ERR-02)
- **影响文件**：
  - `internal/logic/permission/permission.go`
  - `internal/logic/audit/audit.go`
  - `internal/service/middleware/error_handler.go`
- **修复方案**：
  1. 将 `permission.go` 中的 `gerror.Newf("角色编码已存在")` 统一替换为 `codes.WithDetail(codes.AlreadyExists, ...)`；
  2. 角色不存在等替换为 `codes.NotFound`；
  3. 修改 `error_handler.go:78`，将系统错误日志的堆栈入库参数从无意义的后置 `debug.Stack()` 改为 `gerror.Stack(err)`。
- **验证**：故意创建重复角色，检查 HTTP 响应状态码及错误码是否为预期的业务错误码，并确认 `error_logs` 表未产生错误脏数据。

---

### 6. [P1-6] 会话生命周期与 Refresh 链路健全 (M-SEC-03, M-SEC-04)
- **影响文件**：
  - `internal/controller/auth_controller.go`
  - `internal/logic/user/user.go`
  - `internal/middleware/operation_log.go`
- **修复方案**：
  1. `RefreshToken` 在换发前联查 `users` 表核验用户状态及角色启用状态；
  2. `DeleteUserByID` 在事务内级联删除 `user_roles` 和 `user_sessions`；
  3. 审计日志与登录日志中统一改用 `middleware.ClientIP(r)` 代替原生的 `r.GetClientIp()`。
- **验证**：删除某用户后，使用其原有 Refresh Token 发起刷新，断言返回未授权。

---

## 四、Phase 2：架构契约与可维护性治理 (P2)

> **目标**：消除代码异味、收敛接口契约、优化数据查询效率。

### 1. [P2-1] 治理更新载荷：由 `map[string]any` 重构成领域强类型 (M-ARCH-01)
- **影响文件**：`internal/service/` 与 `internal/logic/` 中的 `project`, `todo`, `server`, `customer`, `changelog`
- **修复方案**：
  1. 重新定义服务层更新接口签名，改用对应的 `do.Xxx` 或专有 `UpdateInput` 结构体；
  2. Controller 层通过 `r.Parse(&req)` 完成白名单属性绑定与校验，移除危险的手工 `delete()` 黑名单过滤逻辑。
- **验证**：通过单元测试验证各模块更新接口，并传入未知属性测试，确保 SQL 不报错且只更新授权字段。

---

### 2. [P2-2] 解耦 Logic 层与 HTTP 上下文 (M-ARCH-02)
- **影响文件**：`internal/logic/user/user.go`
- **修复方案**：
  修改 `UpdateUser` 与 `DeleteUserByID`，通过方法形参显式传入 `operatorId string`，移除方法内部的 `g.RequestFromCtx(ctx)` 调用。
- **验证**：运行 `go test ./internal/logic/user/...`，确保在无 HTTP 上下文的纯单元测试环境中稳定通过。

---

### 3. [P2-3] 优化数据库事务边界与分页查询 (M-ORM-03, M-ORM-04, Y-ORM-01)
- **影响文件**：全工程各 logic 模块
- **修复方案**：
  1. 单行插入/删除操作剥离外层无意义的 `Transaction` 闭包；
  2. 事务闭包内部统一通过形参显式调用 `tx.Ctx(ctx)`；
  3. 分页列表统一收敛为 `m.Page(page, pageSize).AllAndCount(&list)`，并修复 `changelog.go` 先 Count 后 Join 的问题。
- **验证**：压测或批量执行单元测试，核对各模块分页数据总量与单页内容的一致性。

---

### 4. [P2-4] 清理死配置键与对齐统一响应 (Y-ERR-01, Y-CFG-01)
- **影响文件**：`manifest/config/config.yaml`, `internal/router/router.go`
- **修复方案**：
  1. 清理配置文件中无效的 `server.proxyAllow` 和 `server.debug` 字段；
  2. 统合 `sys-codes` 路由组的响应中间件，与主系统自定义 `response` 封装保持一致；
  3. 校正 `prompts/goframe-review/` 文档中关于 `maxLifeTime` 的笔误。
- **验证**：系统启动无警告，全接口响应格式一致。

---

## 五、验收标准与回归检查矩阵

每个修复阶段交付前，必须按照以下检查矩阵进行回归验证：

| 验证项 | 验证命令 / 方式 | 预期结果 |
|---|---|---|
| **代码编译** | `go build ./...` | 零 Warning，零 Error，正常产出二进制 |
| **代码静态检查** | `go vet ./...` | 无语法可疑点及未用变量提示 |
| **全量单元测试** | `go test -v ./internal/... ./utility/...` | 所有现有单测及新增用例 100% PASS |
| **分层穿透检查** | `grep -rn "internal/dao" internal/controller/` | 零匹配（杜绝 Controller 直调 DAO） |
| **密码哈希防泄露** | `curl -s http://localhost:8080/api/users/list` (带Token) | 响应中绝对无 `"password"` 字段 |
| **DO 规范排查** | `grep -rn "\.Data(g\.Map" internal/logic/` | 零匹配（全部替换为 DO） |
| **时间字段冗余检查** | `grep -rn "CreatedAt:\s*gtime" internal/logic/` | 仅保留必要业务时间传参，框架时间无冗余 |
| **权限隔离回归** | 使用非管理用户请求 `POST /api/security/rotate-keys` | 严格返回 HTTP 403 / Code 10004 |
