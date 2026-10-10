# 04-质量、安全、测试与工具链（代码质量 · 性能 · 安全 · 测试 · CI）

> **所属**：`00-main` 调度域之一｜**维度**：M 代码质量与规范 / N 性能与并发 / O 安全 / P 测试覆盖 / Q 工具链与 CI
> **本域铁律摘要**（完整版见 `00-main` §0）：本域无新增铁律，承接铁律 #1–#13 在质量维度的落地；其中 #9（密码与密钥）、#10（鉴权与会话）、#11（限流防滥用）、#12（安全响应头与 CORS）直接对应 O 维度安全审计，#13（代码风格）对应 M 维度。重点审查工程是否"可持续交付"。
> 本域是**工程质量兜底**——前三个域保"结构正确、数据正确、运行可靠"，本域保"长期可维护、可演进、不出安全事故"。

### 域级 Pre-Audit Alignment（本域扫描前必做）

加载本子文档后，扫描前先完成以下准备：

1. **通读 `utility/jwt.go`**：确认 access token 与 refresh token 签名密钥是否独立、过期时间配置、claims 内容，建立鉴权安全基线。
2. **通读 `utility/password.go`**：确认哈希算法（Argon2id）、参数（memory/iterations/parallelism）是否符合 OWASP 2024 推荐。
3. **通读 `utility/crypto.go`**：确认 RSA/AES 密钥来源——是否从配置读取还是硬编码，建立密钥安全基线。
4. **通读 `internal/middleware/rate_limit.go`**：确认限流算法（真滑动窗口）、限流维度（IP+路径）、配额常量值（`router.go` 中 `GlobalAPIRateLimit=100`、`AuthLoginRateLimit=20`、`AuthRefreshRateLimit=60`、`ErrorReportRateLimit=30`），建立防滥用基线。
5. **通读 `internal/middleware/security.go`**：确认安全响应头完整性（X-Frame-Options、CSP、X-Content-Type-Options、Referrer-Policy、Permissions-Policy），建立安全头部基线。
6. **通读 `internal/middleware/permission.go`**：确认 RBAC 权限校验逻辑与 `ImplicitPermissionMap` 隐式映射内容，标记越权风险点。
7. **核对 ROADMAP「已完成」中的安全机制清单**：JWT、refreshToken 可吊销、Challenge+蜜罐+PoW、`sid` 会话吊销、锁定接口等，逐一确认是否在代码中落地。
8. **核对 ROADMAP「待确认」中的安全隐患**：crypto.go 占位密钥、refresh token secret 共用等问题，标记为本域高优先级扫描项。

## M｜代码质量与规范（Go 编码标准）

**规则**：符合 Go 官方规范与 GoFrame 习惯用法，代码清晰、可复用、低复杂度。

- [ ] **Go 规范**：遵循 [Effective Go](https://go.dev/doc/effective_go) 与 [Go Code Review Comments](https://github.com/golang/go/wiki/CodeReviewComments)；包名小写单数、导出标识符注释完整（`// Foo does...`）。
- [ ] **命名语义**：变量/函数/包名直观，缩写克制；🔴 禁止 `a`/`tmp`/`data` 无意义命名、禁止拼音/中英混杂。
- [ ] **类型严谨**：接口小而专注、优先组合；🔴 禁止过度 `interface{}`/`any`（确需时用类型断言 + 守卫）；错误类型用 `errors.Is/As`。
- [ ] **函数/方法粒度**：单一职责，长度/圈复杂度可控（建议方法 ≤80 行、嵌套 ≤4 层）；🔴 禁止巨型函数、箭头代码。
- [ ] **复用**：重复逻辑抽 service / 工具函数 / 中间件 / 泛型辅助；🔴 禁止复制粘贴（DRY）。
- [ ] **死代码**：未用导入、未用变量、废弃函数、注释掉的代码清理（`go vet`/`unused`）；🔴 禁止 `// TODO` 长期堆积。
- [ ] **注释与文档**：公共 API、复杂算法、业务规则有注释；🔴 禁止无注释的导出函数、禁止注释与代码不符。
- [ ] **错误处理一致性**：见维度 I；魔法数字/字符串集中到 `internal/consts/`。
- [ ] **格式化**：`gofmt`/`goimports` 统一；🔴 禁止混用 tab/space、禁止手工排序 import。
- [ ] **并发安全**：共享状态用 `sync`/`atomic`/channel；🔴 禁止无保护的并发读写 map（竞态）。

## N｜性能与并发（资源与效率 · 深度性能审计）

**规则**：面向高并发场景，避免资源泄漏、锁争用、查询热点。

### N1｜事务与锁安全

- [ ] **闭包事务优先**：`g.DB().Transaction(ctx, func)`；🔴 MAJOR：手动 `Begin/Commit/Rollback` 必须 `defer rollback` + 错误回滚 + recover 回滚。
- [ ] **事务粒度最小化**：事务内只放必要 DB 操作；🔴 BLOCKER：禁止事务内调外部 HTTP 服务、慢查询、`g.Log()` 同步写盘——长事务持锁拖垮并发。
- [ ] **长事务锁等待**：会话更新（`user_sessions` 的 `sid` 失效/删除）类操作不得持锁跨网络调用（已知锁等待事故风险）；🔴 禁止锁持有时间超过秒级。
- [ ] **死锁防护**：跨表更新操作必须保持一致的表访问顺序；🔴 禁止 A→B 和 B→A 交叉更新。
- [ ] **隔离级别合理**：默认 `REPEATABLE READ`，高并发热点考虑 `READ COMMITTED`；🔴 禁止无脑最高隔离级别。

### N2｜查询性能

- [ ] **N+1 查询检测**：列表接口内不得循环查子表，必须用 `WhereIn` 批量查询或 JOIN；🔴 禁止 `for _, item := range list { db.Find(item.Id) }` 模式。
- [ ] **深分页**：offset > 10000 时必须改用游标分页 `WHERE id > last_id`；🔴 禁止深 offset 分页。
- [ ] **COUNT 与 SCAN 分离**：同一查询中 `COUNT` 与 `SCAN` 不得在同一事务内重复执行同一条件；🔴 禁止无谓的双重查询。
- [ ] **索引覆盖**：`WHERE`、`ORDER BY`、`JOIN` 字段必须有索引；🔴 禁止无索引的大表查询。
- [ ] **全表加载**：`FindAll` / `Select().Scan` 无分页必须禁止；🔴 禁止全表加载。
- [ ] **批量操作**：大批量写入/更新用分批处理；🔴 禁止单次万级 INSERT/UPDATE。

### N3｜并发与资源

- [ ] **goroutine 安全**：禁止裸 `go func()`，必须使用 `grpool` 或带 `recover()` 的安全封装；🔴 BLOCKER：裸 goroutine 无退出机制导致泄漏。
- [ ] **ctx 超时**：所有数据库查询、外部调用必须有 ctx 透传，且上游设置了合理超时（推荐 `gctx.WithTimeout`）；🔴 禁止无限等待的外部调用。
- [ ] **资源释放**：`db.Rows`、`file`、`http.Response.Body` 下一行必须有 `defer x.Close()`；🔴 禁止资源泄漏。
- [ ] **连接池配置**：`database.default.maxOpen`（本项目 100）、`maxIdle`（本项目 10）、`maxLifeTime`（官方键名即大写 T，经 GoFrame v2.10.0 `gdb_core_config.go` 的 `json:"maxLifeTime"` 标签核验，本项目 `example.config.yaml` 写法与官方一致，不得以「应为小写 t」为由报缺陷）合理配置；🔴 禁止无限制打开连接导致耗尽。

### N4｜缓存与序列化

- [ ] **热点数据缓存**：权限查询等高频接口是否接入 `gcache` 或 Redis；🟡 未缓存则标注为高优先级待办。
- [ ] **缓存一致性**：缓存击穿/雪崩/穿透防护；🔴 禁止无过期缓存。
- [ ] **序列化开销**：高频路径减少 `gconv` 反射、复用对象；🔴 禁止热循环里频繁 `json.Marshal`。

### N5｜基础性能项

- [ ] **连接池**：DB（`gdb` maxOpen/maxIdle）、Redis、HTTP Client 连接池合理配置；🔴 禁止无限制打开连接导致耗尽。
- [ ] **Context 取消传播**：长耗时/外部调用监听 `ctx.Done()`；🔴 禁止忽略取消导致后台堆积。
- [ ] **限流/熔断/超时**：外部依赖必备超时 + 重试（指数退避）+ 熔断；🔴 禁止无超时 HTTP 调用。
- [ ] **基准测试**：核心热点有 `Benchmark` + `pprof` 佐证；🔴 禁止凭感觉优化。

## O｜安全（OWASP 对齐 + 深度安全审计）

**规则**：后端是安全主战场，重点防注入、鉴权、敏感信息泄露、会话劫持、越权、CSRF。

### O1｜密码与密钥安全

- [ ] **密码哈希算法**：必须使用 Argon2id（推荐 OWASP 2024 参数：memory≥64MB, iterations≥3, parallelism≥2）或 bcrypt（cost≥12）；🔴 BLOCKER：禁止 MD5/SHA256 明文哈希、禁止自定义哈希。
- [ ] **明文密码零泄漏**：全代码扫描 `password`/`Password` 字段，禁止出现在日志、HTTP 响应、审计日志、错误详情中；🔴 BLOCKER：`UpdateMe` 旧密码校验必须用哈希比对，禁止明文比对。
- [ ] **RSA/AES 密钥管理**：内嵌 RSA 公私钥仅限开发占位，生产环境必须从 `config.yaml` 加载；🔴 BLOCKER：禁止硬编码 RSA/AES 私钥，`jwt.secret`/AES 密钥不得进 git。
- [ ] **密钥存储**：`jwt.secret`、`jwt.refresh_secret`、AES 密钥、数据库密码必须从 `config.yaml` 或环境变量读取；🔴 BLOCKER：`config.yaml` 不得提交至版本控制。

### O2｜JWT 实现与会话安全

- [ ] **access/refresh token 密钥独立**：access token 与 refresh token 必须使用独立签名密钥（`jwt.secret` vs `jwt.refresh_secret`）；🔴 BLOCKER：共用 secret 意味着 refresh token 可伪造为 access token。
- [ ] **过期时间合理**：access token 建议 15–30 分钟，refresh token 建议 7–30 天；🔴 禁止 access token 过长（如 >24h）。
- [ ] **claims 安全**：JWT claims 不得泄露密码哈希、完整手机号、内部 ID 路由信息；🔴 禁止把敏感信息编码进 token payload。
- [ ] **会话吊销机制（`sid` claim）**：refresh token 携带 `sid`（会话 ID）claim（`utility/jwt.go`），登录/Reauth 成功后必须更换会话 `sid`，`/api/auth/refresh`、`/api/auth/reauth` 必须校验 `sid` 对应会话仍有效——`sid` 已失效（登出/锁定后删除）则拒绝；🔴 BLOCKER：吊销机制失效意味着登出/踢人无效。
- [ ] **token 刷新安全**：refresh token 使用一次后必须吊销（旋转或版本递增），防止重放；🔴 禁止 refresh token 无限复用。

### O3｜鉴权与会话流程安全

- [ ] **登录 Challenge+蜜罐+PoW**：检查 Challenge 是否可被绕过（时间戳回放、Challenge 复用）、蜜罐字段名是否可预测、PoW 难度是否足够；🔴 禁止无挑战的裸登录接口。
- [ ] **锁定接口幂等性**：`POST /api/auth/lock` 必须幂等，且不可被未认证者滥用使他人会话（`sid`）失效；🔴 禁止未认证调用锁定接口。
- [ ] **越权防护**：所有写接口（`UpdateUser`、`UpdateRolePermissions`、`CreateUser`）必须校验当前用户对目标资源的权限；🔴 BLOCKER：禁止 IDOR（越权访问/修改他人资源）。
- [ ] **角色分配越权**：`CreateUser`/`UpdateUser` 的角色分配必须校验——普通用户不可分配超管角色；🔴 禁止通过 API 越权提权。
- [ ] **隐式权限映射放大风险**：`ImplicitPermissionMap`（如有）是否存在越权放大——如普通菜单权限意外继承了写权限；🔴 禁止隐式映射绕过显式 RBAC。

### O4｜限流与防滥用

- [ ] **全局限流**：全局 API 限流（如 100/min），按 IP 维度；🔴 禁止无限速的公开 API。
- [ ] **登录/刷新限流**：登录接口限流（本项目 20/min）、token 刷新限流（本项目 60/min），按 IP+路径维度（认证前真滑动窗口）；🔴 禁止无限制认证尝试（防暴力破解）。
- [ ] **限流键不可伪造**：限流键必须基于可信来源（直连 IP、认证后用户 ID），不可依赖未校验的 `X-Forwarded-For`；🔴 禁止限流可被代理头伪造绕过。
- [ ] **关键写接口限流**：创建用户、修改权限、删除角色等高危操作必须有限流；🔴 禁止高危写操作无限速。
- [ ] **限流常量化**：限流配额、超时时间、阈值必须定义为常量（如 `GlobalAPIRateLimit = 100`），不得散落在代码中；🔴 禁止魔法数字。
- [ ] **限流响应**：被限流时返回 `429 Too Many Requests` + `Retry-After` header；🔴 禁止限流时返回 500 或模糊错误。

### O5｜安全响应头与 CORS

- [ ] **安全头完整**：`X-Frame-Options: DENY`（或 SAMEORIGIN）、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy`（禁用不需要的浏览器 API）；🔴 缺失任一安全头。
- [ ] **CSP 策略**：Content-Security-Policy 不得过宽；🔴 禁止生产环境 `unsafe-inline` + `unsafe-eval`（XSS 防线崩塌）。⚠️ 本项目当前 `security.go` 的 CSP 为 `script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'`——**含 `unsafe-inline`（建议收紧为 nonce/hash），但无 `unsafe-eval`（达标）**，审查时作为现状项核对，不误报为「unsafe-eval 违规」。
- [ ] **CORS 配置**：`Allow-Origin` 不得过宽（禁止生产环境 `*`）；`Allow-Credentials: true` 时 `Allow-Origin` 必须为具体域名（禁止通配）；🔴 BLOCKER：`*` + `Allow-Credentials: true` 是 CORS 安全漏洞。
- [ ] **CSRF 防护**：纯 JWT Header 认证天然免疫 CSRF（无 Cookie 传输）；若使用 Cookie 传输 token，必须有 CSRF Token 机制；🔴 禁止 Cookie-based 认证无 CSRF 防护。
- [ ] **HSTS**：生产环境启用 `Strict-Transport-Security: max-age=31536000; includeSubDomains`；🔴 禁止混合 HTTP/HTTPS。

### O6｜依赖与基础设施安全

- [ ] **依赖漏洞扫描**：`govulncheck` / `go list -m vuln` 定期扫描；🔴 BLOCKER：禁止已知 CVE 依赖、禁止未锁定版本。
- [ ] **最小权限**：DB 账号按最小权限分配（应用不用 root/admin）；🔴 禁止应用使用 root 数据库账号。
- [ ] **文件上传安全**：校验类型/大小/后缀、隔离存储、防路径穿越（`../`）；🔴 禁止直接拼接用户文件名到路径。
- [ ] **传输安全**：全站 HTTPS、HSTS；🔴 禁止开发环境 TLS 关闭带入生产。

## P｜测试覆盖（gtest / testify / gmock）

**规则**：分层测试，断言有效、覆盖边界与异常。

- [ ] **单元测试**：核心逻辑（service/logic/util）有测试；可用 `gtest`（内置，含 `C`/`AssertEQ` 等）或 `testify`/`goconvey`；🔴 禁止核心业务零测试。
- [ ] **表驱动测试**：多用例用 table-driven + `t.Run`；🔴 禁止一个函数只测 happy path。
- [ ] **边界与异常**：覆盖空值、零值、超界、并发、错误分支；🔴 禁止只测成功路径。
- [ ] **依赖 Mock**：DB/外部服务用 `gmock`/接口 mock，测试隔离；🔴 禁止单测真连数据库（慢且不稳定）——集成测试另立。
- [ ] **断言有效**：断言具体值/状态而非"不 panic"；🔴 禁止 `assert.True(true)` 式无效断言。
- [ ] **命名与组织**：`*_test.go`、包名 `_test` 或同包（测私有用同包）；🔴 禁止测试代码混入生产包结构混乱。
- [ ] **集成/E2E 测试**：关键链路（下单、支付）有端到端测试；🔴 禁止只靠单测、无链路验证。
- [ ] **覆盖率**：设门槛（如 60%+ 核心域）并接入 CI；🔴 禁止覆盖率注水（只测 getter）。
- [ ] **可重复/独立**：测试互不依赖、可并行（`t.Parallel`）、不污染全局状态；🔴 禁止测试顺序依赖。

**正例**（gtest 表驱动）：
```go
func Test_UserService_Get(t *testing.T) {
    gtest.C(t, func(t *gtest.T) {
        svc := New(mockRepo)
        u, err := svc.Get(context.Background(), 1)
        t.Assert(err, nil)
        t.Assert(u.Name, "john")
    })
    gtest.C(t, func(t *gtest.T) { // 异常分支
        _, err := svc.Get(context.Background(), 0) // 非法 id
        t.AssertNE(err, nil)
    })
}
```

## Q｜工具链与 CI（工程化落地保障）

**规则**：用工具把规范"焊死"——lint、format、pre-commit、CI 门禁。

- [ ] **Linter**：`golangci-lint` 配置（启用 `govet`、`errcheck`、`staticcheck`、`ineffassign`、`unused`、`gocyclo`、`funlen`、`gosec`、`errorlint`）；🔴 禁止无 lint、禁止 lint 全 disable。
- [ ] **格式化**：`gofmt` + `goimports`（或 `gofumpt`）；🔴 禁止提交未格式化代码。
- [ ] **Vet / Vuln**：`go vet`、`govulncheck` 进流水线；🔴 禁止忽略告警合入。
- [ ] **Makefile**：标准化命令（`make fmt`、`make lint`、`make test`、`make dao`、`make build`）；🔴 禁止文档里一堆散乱命令、无统一入口。
- [ ] **Git Hooks / pre-commit**：提交前 lint + 格式化 + 测试；🔴 禁止绕过（可用 `pre-commit` 框架）。
- [ ] **CI 流水线**：PR 触发 `fmt-check → lint → vulncheck → test(coverage) → build` 门禁；🔴 禁止未过 CI 合入主干。
- [ ] **代码生成可重现**：`go generate` / `make dao` 产物可重现，CI 校验生成文件与源码一致（`go generate ./...` 后 `git diff --exit-code`）；🔴 禁止提交与本地生成不一致的残缺生成代码。
- [ ] **版本管理**：Go Modules、语义化版本、CHANGELOG、Tag；🔴 禁止 `latest` 浮动、禁止无 changelog 大改。
- [ ] **ADR / 文档**：关键架构决策有 ADR；README 清晰；🔴 禁止"代码即文档"且无人能接手。

## 扫描信号表（本域可自动检测）

### N 维度 · 性能信号

| 信号 | 含义 | 严重度 |
|---|---|---|
| `go func\(\) \{` 无 ctx 取消/退出机制 | 潜在 goroutine 泄漏 | 🟠 |
| `findall\|FindAll\|Select\(\)\.Scan` 无分页 | 全表加载风险 | 🟠 |
| `*http.Client` 无 `Timeout` | 无超时调用 | 🟠 |
| `g\.DB\(\)\.Begin\(` 无 `defer.*Rollback` | 手动事务泄漏 | 🟠 |
| `\.Offset\(\d{4,}\)` | 深分页 | 🟠 |
| `for.*range.*\.Scan\|for.*range.*\.Find` 在列表接口 | N+1 查询 | 🟠 |
| 无 `maxOpen`/`maxIdle` 配置 | 连接池未配置 | 🟡 |
| 无 `gctx\.WithTimeout` 在外部调用前 | 无超时控制 | 🟠 |
| `Rows\|\.Body` 无后续 `defer.*Close` | 资源泄漏 | 🟠 |

### O 维度 · 安全信号

| 信号 | 含义 | 严重度 |
|---|---|---|
| 硬编码密码/密钥正则命中（`password.*=.*"[^"]{4,}"`） | 敏感信息泄露 | 🔴 |
| `md5\|sha256` 用于密码哈希 | 弱哈希算法 | 🔴 |
| JWT 签名使用单一 `jwt.secret`（无 `refresh_secret`） | access/refresh 共用密钥 | 🔴 |
| `sid` / sessionID 未在 refresh/reauth 端点校验 | 会话吊销机制失效 | 🔴 |
| `X-Frame-Options\|X-Content-Type-Options\|Referrer-Policy` 缺失 | 安全响应头不完整 | 🟠 |
| `Allow-Origin.*\*.*Allow-Credentials.*true` | CORS 安全漏洞 | 🔴 |
| `unsafe-inline.*unsafe-eval` 在 CSP | CSP 过宽 | 🟠 |
| 无限流中间件的登录/刷新端点 | 缺少防爆破 | 🟠 |
| `X-Forwarded-For` 作为限流键但未校验来源 | 限流可伪造 | 🟠 |
| `password\|token\|secret` 进 `g.Log()` | 敏感信息未脱敏 | 🔴 |
| `ImplicitPermissionMap` 含写权限映射到菜单权限 | 越权放大 | 🔴 |
| `UpdateUser`/`CreateUser` 无角色分配校验 | 角色越权 | 🔴 |
| 高危写操作（`DELETE\|UpdateRole\|CreateUser`）无限流 | 缺少写操作限流 | 🟠 |

### P/Q 维度 · 测试与工具链信号

| 信号 | 含义 | 严重度 |
|---|---|---|
| `govulncheck` / `go list -m vuln` 有输出 | 依赖已知漏洞 | 🔴 |
| 测试文件缺 `*_test.go` / 核心包无测试 | 测试缺失 | 🟠 |
| `gocyclo\|funlen` 超限 | 复杂度过高 | 🟡 |
| CI 无 lint/vuln/test 步骤 | 门禁缺失 | 🟠 |

## 参考资料

**质量**：Effective Go、Go Code Review Comments、`golangci-lint`；**性能**：Go 性能优化、`pprof`、`runtime/metrics`、连接池配置；**安全**：OWASP Top 10（注入、XSS、失效访问控制/IDOR、敏感数据、安全配置、依赖漏洞）、`gosec`；**测试**：GoFrame `gtest`/`gmock`、`testify`、表驱动测试、`go test -race -cover`；**工具链**：`golangci-lint`、`goimports`、`govulncheck`、`pre-commit`、GitHub Actions/GitLab CI、`make`。
> 本子文档细则与 `00-main` 铁律冲突时，以主文档为准；与官方/权威文档冲突时，以官方最新文档为准。

## 全系列维度速查（A–Q + 扩展映射）

| 维度 | 子文档 | 主题 |
|---|---|---|
| A | 01 | 工程目录结构 |
| B | 01 | 代码分层与依赖方向 |
| C | 01 | 代码生成与规范化工件 |
| D | 01 | 公共组件与复用 |
| D 补充 | 01 | 代码风格与排版（铁律 #13） |
| E | 02 | ORM 与 DO 对象 |
| F | 02 | 事务与数据一致性 |
| G | 02 | 版本迁移 |
| H | 02 | 配置管理（后端设计令牌） |
| I（02） | 02 | 查询性能与资源管理（N+1/深分页/连接池/资源释放） |
| I（03） | 03 | 错误处理与错误码 |
| J | 03 | Context 与链路追踪 |
| K | 03 | 日志规范（含敏感信息脱敏细则） |
| L | 03 | 中间件与统一响应 |
| L 补充 | 03 | 安全与审计中间件专项 |
| M | 04 | 代码质量 |
| N | 04 | 性能与并发（N1 事务锁 / N2 查询性能 / N3 并发资源 / N4 缓存 / N5 基础性能） |
| O | 04 | 安全（O1 密码密钥 / O2 JWT 会话 / O3 鉴权流程 / O4 限流 / O5 安全头CORS / O6 依赖基础设施） |
| P | 04 | 测试覆盖 |
| Q | 04 | 工具链与 CI |

> GoFrame 特有的"工程化 + 规范化"侧重点集中在 **A/B/C/D补充（结构分层·生成保护·代码风格）、H/I/L（配置·错误码·统一响应——后端设计令牌）、E/F（数据正确性）、N（性能审计）、O（安全审计）**，建议作为每次审查的必扫域。
> 注意：字母 `I` 同时用于 02（查询性能）和 03（错误处理），两者语义不同，扫描时按文件区分。
