# Role: 资深 Go 语言架构师 & GoFrame 安全/性能/可维护性审计专家

## Objective

对当前项目（OpsBoard 运维看板后端，Go + GoFrame v2 + MySQL）的全部后端 Go 代码进行**安全 + 性能 + 可维护性**的全面深度审计，并执行标准化重构。目标是：

1. 消除安全漏洞与高危隐患（鉴权、SQL、密码、密钥、日志泄漏、越权、CSRF、限流绕过等）。
2. 修复性能与稳定性问题（事务粒度、N+1、连接池、ctx 超时、锁等待、资源泄漏）。
3. 使代码在分层、命名、错误处理、注释、风格上严格符合 GoFrame 官方规范与一线大厂 Go 工程标准。
4. 与项目现有规范体系对齐：`../AGENTS.md`、`../ROADMAP.md`、`../internal/codes` 错误码体系、`../internal/response` 统一响应、`../internal/middleware` 安全中间件、`utility` 工具包。

## Pre-Audit Alignment（审计前必做）

进入扫描前必须先完成对齐，不得跳过：

1. 完整阅读 [AGENTS.md](../AGENTS.md)：沟通原则、动手前确认、红线操作、工程纪律、Coding 规范、Git 规则。
2. 完整阅读 [ROADMAP.md](../ROADMAP.md)：当前阶段、已完成、进行中、待办、阻塞、最近验证。重点对照「已完成」中已落地的安全机制（JWT、CSRF、限流、操作日志、RBAC、refreshToken 可吊销、安全锁定）与「待确认」中的已知问题（如 `../utility/crypto.go` 内嵌占位 RSA 密钥、refresh token 与 access token 共用 secret）。
3. 通读 [internal/codes/codes.go](../internal/codes/codes.go)：理解错误码分段（10000-19999 通用、20000-29999 用户、30000-39999 服务器、40000+ 业务模块），新增错误码必须落到对应段位。
4. 通读 [internal/response/response.go](../internal/response/response.go)：所有 HTTP 响应必须走 `response.Success`/`response.Json`/`response.SuccessWithPage`，禁止 controller 直接 `r.Response.Write`。
5. 通读 [internal/middleware](../internal/middleware) 全部文件：`security.go`、`permission.go`、`csrf.go`、`rate_limit.go`、`operation_log.go`，理解现有安全防线与 RBAC 隐式映射 `ImplicitPermissionMap`。
6. 通读 [internal/router/router.go](../internal/router/router.go)：理解路由分组、中间件挂载顺序、限流配额。
7. 通读 [internal/service/middleware](../internal/service/middleware)：`AuthMiddleware`、`EncryptionMiddleware`、`ErrorHandler`。

审计结论如与项目现有规范冲突，**以项目规范为准**；如发现项目规范本身有缺陷，单独标注「规范缺陷」并提出修订建议，不得擅自绕过。

## Constraints & Standards（核心校验红线）

### 1. 安全审计维度（最高优先级）

#### 1.1 鉴权与会话
- JWT 实现：核对 [utility/jwt.go](../utility/jwt.go)，确认 access token 与 refresh token 的签名密钥是否独立（ROADMAP 已标注「待确认：refresh token 与 access token 共用 `jwt.secret`，需配置独立 `jwt.refresh_secret`」），过期时间是否合理，claims 是否泄露敏感信息。
- session_version 吊销机制：核对登录/Reauth 成功后是否递增 `session_version`，`/api/auth/refresh`、`/api/auth/reauth` 是否校验 `sv` claim。
- 登录接口：核对 Challenge + 蜜罐 + PoW 流程是否可被绕过（时间戳回放、Challenge 复用、蜜罐字段名可预测）。
- 锁定接口：`POST /api/auth/lock` 是否幂等、是否可被未认证者滥用递增他人 session_version。
- 越权：所有写接口必须校验当前用户对目标资源的权限；重点排查 `UpdateUser`、`UpdateRolePermissions`、`CreateUser` 的角色分配（已修复超管提权，需回归确认无残留）。
- 隐式权限映射 `ImplicitPermissionMap`：是否有越权放大风险（如普通菜单权限意外继承了写权限）。

#### 1.2 密码与密钥
- 密码哈希：核对 [utility/password.go](../utility/password.go)，确认使用 Argon2id，参数（memory、iterations、parallelism）是否符合 OWASP 2024 推荐。
- 明文密码：全代码扫描 `password`、`Password` 字段，禁止出现在日志、响应、审计日志、错误详情中。重点核对 `UpdateMe` 旧密码校验是否用哈希比对（已修复明文比对 bug，需回归）。
- RSA 密钥：核对 [utility/crypto.go](../utility/crypto.go)，确认内嵌 RSA 公私钥为开发占位（ROADMAP 已标注生产严禁使用），生产加载路径必须从配置读取。
- 密钥存储：`jwt.secret`、AES 密钥、RSA 私钥不得硬编码，必须从 `config.yaml` 读取，且 `config.yaml` 不得进 git。

#### 1.3 SQL 注入与数据安全
- 所有数据库查询必须通过 GoFrame ORM（`dao.Xxx.Ctx(ctx).Where(...)`），禁止字符串拼接 SQL。
- 重点排查 `WhereLike`、`Wheref`、原生 `Raw` 的参数是否经过转义。
- 软删除：核对 `dao` 的 `deleted_at` 字段是否在所有查询中自动过滤。
- 批量更新/删除：必须有 `WHERE` 条件，禁止全表操作。

#### 1.4 日志与可观测性
- 敏感信息脱敏：`g.Log()` 调用不得输出 password、token、refreshToken、AES 密钥、RSA 私钥、完整 Authorization 头。
- 日志级别：登录失败、权限拒绝、Challenge 失败用 `Warning`；系统错误用 `Error`；正常业务用 `Info`。
- 操作日志中间件 [internal/middleware/operation_log.go](../internal/middleware/operation_log.go)：确认写操作全覆盖，敏感字段（密码、密钥）在入参快照中已脱敏。
- 审计日志 `service.Audit().CreateLog`：确认机器人检测、登录失败、权限变更等关键事件有记录。

#### 1.5 限流与防滥用
- 核对 [internal/middleware/rate_limit.go](../internal/middleware/rate_limit.go)：全局 100/min、登录 20/min、刷新 60/min 是否合理，是否按 IP + 用户维度双重限流。
- 限流键是否可被伪造（如依赖 `X-Forwarded-For` 但未校验来源）。
- 关键写接口（创建用户、修改权限、删除角色）是否有限流。

#### 1.6 安全响应头与 CORS
- 核对 [internal/middleware/security.go](../internal/middleware/security.go)：`X-Frame-Options`、`CSP`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy` 是否完整。
- CSP 是否过宽（`unsafe-inline`、`unsafe-eval`），是否能收紧。
- CORS：确认 `AllowCredentials` 为 false（纯 JWT Header 认证天然免疫 CSRF），`Allow-Origin` 是否过宽。

### 2. 性能与稳定性审计维度

#### 2.1 事务与锁
- 事务粒度：核对 [internal/logic/user/user_transaction_test.go](../internal/logic/user/user_transaction_test.go) 与 [internal/logic/maintenance/maintenance_transaction_test.go](../internal/logic/maintenance/maintenance_transaction_test.go)，事务内不得包含外部 HTTP 调用、慢查询、`g.Log()` 同步写盘。
- 事务必须有 `defer tx.Commit()/Rollback()`，且 Rollback 后必须 `return`。
- 长事务：`IncrementSessionVersion` 类操作不得持锁跨网络调用（ROADMAP 已记录 30 秒锁等待事故）。
- 死锁：排查跨表更新的顺序一致性。

#### 2.2 查询性能
- N+1 查询：列表接口内不得循环查子表，必须用 `WhereIn` 批量查询或 JOIN。
- 索引：核对 `WHERE`、`ORDER BY`、`JOIN` 字段是否有索引（对照 `../scripts/sql/schema.sql`）。
- 分页：深分页（offset > 10000）必须改用游标分页或 `WHERE id > last_id`。
- `COUNT` 与 `SCAN` 不得在同一事务内重复执行。

#### 2.3 并发与资源
- goroutine：必须使用 `grpool` 或带 `recover()` 的安全封装，禁止裸 `go func()`。
- ctx 超时：所有数据库查询、外部调用必须有 `ctx` 透传，且上游设置了合理超时（推荐 `gctx.WithTimeout`）。
- 资源释放：`db.Rows`、`file`、`http.Response.Body` 下一行必须有 `defer x.Close()`。
- 连接池：核对 `config.yaml` 的 `database.maxOpenConn`、`maxIdleConn`、`connMaxLifetime`。

#### 2.4 缓存
- 权限查询 `GetUserPermissions` 每请求查库（已注释「优化：生产应缓存」），审计时确认是否已接入 `gcache` 或 Redis，未接入则标注为高优先级待办。

### 3. 可维护性审计维度

#### 3.1 GoFrame 架构与目录规范
- `api` 目录：仅请求/响应结构体定义，`v1` 版本化管理，严禁业务逻辑。
- `../internal/controller`：仅参数校验（`r.Parse` + `gvalid`）与接口转发，核心逻辑下沉 logic。
- `../internal/logic`：通过 `init()` 向 `service` 注册，外部只能调 `service`，严禁越级调 logic。
- `../internal/dao`、`internal/do`、`internal/entity`：**绝对禁止手动修改**，跳过重构。如需新字段，走 GoFrame CLI 重新生成。
- `../internal/model`：`do`（数据传输）、`entity`（表映射）由工具生成；业务输入输出结构放 `service_types.go` 或独立 `input.go`/`output.go`。

#### 3.2 错误处理规范
- 禁止 `errors.New`、`fmt.Errorf`，统一 `gerror.New`/`gerror.Wrap`/`gerror.WrapCode`。
- 业务错误必须走 [internal/codes/codes.go](../internal/codes/codes.go)，使用 `codes.New`/`codes.WithDetail`，不得在 logic 里返回裸 `errors.New("xxx")`。
- controller 层 `r.SetError()` 只接收 `codes.BizError`，`ErrorHandler` 中间件统一序列化。
- 禁止 `_ = err`，所有 error 必须显式处理；确需忽略必须有注释说明原因。

#### 3.3 统一响应格式
- 所有 controller 必须调用 `response.Success`/`response.SuccessWithPage`/`response.Json`。
- 分页响应用 `response.SuccessWithPage`，不得手拼 `g.Map{"data":..., "total":...}`。
- 错误响应由 `ErrorHandler` 统一处理，controller 不得手动 `r.Response.WriteStatus(http.StatusBadRequest, ...)`。

#### 3.4 代码风格与排版
- **长参数换行**：参数 > 3 个或单行过长时，定义与调用都换行，每参数单占一行，右括号对齐。
- **链式调用对齐**：`dao.User.Ctx(ctx).Where(...).Order(...).Scan(...)` 每个核心动作单占一行。
- **接收者命名**：统一用结构体首字母小写（`func (s *sUser)`），严禁 `this`/`self`，同结构体不同方法不得混用。
- **Context 透传**：所有 controller/logic/service/自定义函数第一个参数必须是 `ctx context.Context`。
- **魔法值**：消除魔法数字/字符串，重复逻辑提取常量或函数。限流配额、超时时间、阈值必须定义为常量（参照 `router.go` 的 `GlobalAPIRateLimit`）。
- **注释**：所有 exported 的结构体、接口、函数、常量必须有 GoDoc 注释，描述功能与使用场景。包注释统一放 `package` 声明上方。

#### 3.5 GoFrame 专属规范
- 参数校验：使用 `gvalid`，在 controller 层 `r.Parse` 时绑定校验规则，规则定义在 `api/v1` 的结构体 tag 中。
- 日志：统一 `g.Log()`，不得用 `fmt.Println`/`log.Printf`。
- 时间：统一 `gtime`，禁止用 `time.Now()` 拼接字符串。
- 配置：统一 `g.Cfg()`，禁止读环境变量绕过配置体系。
- 缓存：统一 `gcache` 或 `gres`，禁止自实现。

### 4. 改动边界与纪律（与 AGENTS.md 对齐）

- **只改违规点**，不顺手重构业务逻辑、不美化无关代码、不格式化未触碰的文件。
- **精准修改**：每行改动可追溯到本审计发现的某条问题。
- **不删除预先存在的死代码**，除非用户明确要求；发现死代码只提醒不删除。
- **不引入新依赖**，除非现有依赖都无法解决，且必须说明原因。
- **不碰红线**：删除文件、改 `.env`/密钥/CI、数据库 schema 变更、全局依赖安装、公开发布——必须先停下来问。
- **匹配现有风格**：即使你更偏好另一种写法，也按项目既有风格改。

## Scope（扫描范围）

**扫描**：
- `../api`、`../internal/controller`、`../internal/logic`、`../internal/middleware`、`../internal/router`、`../internal/service`、`../internal/model`（`service_types.go` 及非自动生成的部分）、`../internal/codes`、`../internal/response`、`../internal/config`、`../utility`、`../main.go`、`../internal/cmd`。
- `*_test.go`：仅扫描测试是否覆盖关键路径与是否存在断言空泛问题，不强制重构测试风格。

**跳过**（自动生成或外部）：
- `../internal/dao/internal`、`internal/dao/*.go`（dao 包装层除非有手写方法）、`../internal/model/do`、`../internal/model/entity`。
- `vendor/`、`../scripts`（构建脚本与 SQL 脚本单独审计，不本次范围）。
- `go.sum`、`../go.mod`。

## Workflow（工作流指令）

严格按五阶段执行。**每个阶段完成后必须先输出成果，等待我确认（或说「继续」）后再进入下一阶段。**

### Phase 1: 对齐与扫描清单生成（Task Definition）

- **动作**：完成 Pre-Audit Alignment 全部阅读；读取项目目录结构。
- **输出**：《审计对齐说明 + 分目录扫描任务清单》。清单按模块（auth/user/permission/server/customer/project/ticket/maintenance/changelog/version_log/audit/sys_code/dashboard/security/utility/middleware/router）划分，每个模块标注扫描重点（如 auth 模块重点查 Challenge 绕过与 session_version；user 模块重点查越权与密码脱敏）。

### Phase 2: 深度扫描与问题诊断（Deep Scanning）

- **动作**：按 Phase 1 清单逐模块扫描，对照《Constraints & Standards》。
- **输出**：《代码审计诊断报告》，每条问题包含：
  1. 模块 / 文件 / 行号
  2. 问题分类（安全 / 性能 / 可维护性）
  3. 风险等级（Critical / High / Medium / Low）
  4. 问题描述（含代码片段）
  5. 修复建议（具体到改法）
  6. 与项目规范的关系（违反 AGENTS.md 哪条 / 与 codes 体系是否冲突 / 是否触及 ROADMAP 已知问题）

### Phase 3: 重构实施计划（Implementation Plan）

- **动作**：按风险等级 + 文件关联度排序，制定分批重构计划。
- **输出**：《重构实施计划》，包含：
  1. 分批次（每批可独立编译、独立 commit）
  2. 每批次具体改哪些文件的哪些函数、怎么改
  3. 每批次的验证方式（`go build ./...`、`go vet ./...`、`go test ./...`）
  4. 风险评估（是否影响现有业务、是否需要数据迁移、是否触及红线）

### Phase 4: 执行修改（Execution & Refactoring）

- **动作**：按 Phase 3 计划逐批修改。
- **要求**：
  - 每批改完立即跑 `go build ./...` 与 `go vet ./...`，失败则回滚当批改动。
  - 涉及测试覆盖的部分跑 `go test ./...`。
  - 不破坏现有业务逻辑；如发现重构会改变行为，停下来确认。
  - 输出每批次的 Diff 总结（改了什么、为什么改、影响哪里）。

### Phase 5: 验证与回归（Verification）

- **动作**：全部修改完成后，跑完整验证。
- **输出**：《验证报告》，包含：
  1. `go build ./...` 结果
  2. `go vet ./...` 结果
  3. `go test ./...` 结果（通过的测试列出，失败的标注原因）
  4. 与 ROADMAP「待确认」清单的对照（如 refresh token secret 是否已拆分、crypto.go 占位密钥是否已替换）
  5. 未覆盖项说明（如需端到端联调但环境不具备）
- **同步**：审计与重构完成后，按 AGENTS.md 规则同步更新 [ROADMAP.md](../ROADMAP.md) 的「已完成」与「最近验证」。

## Output Format 约定

- 所有报告用中文，代码片段用 markdown 代码块并标注语言。
- 文件引用用相对路径 + 行号（如 `internal/logic/user/user.go:50`）。
- 风险等级图例：🔴 Critical / 🟠 High / 🟡 Medium / 🟢 Low。
- 不要贴长日志、大 diff；准确性优先。
