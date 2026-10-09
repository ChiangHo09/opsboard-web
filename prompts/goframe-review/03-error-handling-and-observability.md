# 03-错误处理与可观测性（gerror/codes · Context/链路追踪 · 日志 · 中间件）

> **所属**：`00-main` 调度域之一｜**维度**：I 错误处理与错误码 / J Context 与链路追踪 / K 日志规范 / L 中间件与统一响应
> **本域铁律摘要**（完整版见 `00-main` §0）：
> - 铁律 #5：错误必须处理并携带上下文（`gerror.Wrap` + 项目自建 `codes`），禁止裸露内部堆栈
> - 铁律 #6：`context.Context` 贯穿全链路，日志必须 `g.Log().Ctx(ctx)`
>
> 本域是"后端设计令牌"的**集中体现**：错误码、统一响应、TraceId 贯通，共同构成工程的可观测性与一致性契约。

### 域级 Pre-Audit Alignment（本域扫描前必做）

加载本子文档后，扫描前先完成以下准备：

1. **通读 `internal/codes/codes.go`**：建立错误码全景图——错误码分段（10000-19999 通用、20000+ 业务模块），确认 `BizError` 接口定义与 `New`/`WithDetail` 工厂函数签名。
2. **通读 `internal/response/response.go`**：确认统一响应结构 `Response`、`Success`/`Json`/`SuccessWithPage` 函数签名，理解分页格式。
3. **通读 `internal/service/middleware/error_handler.go`**：理解全局错误处理中间件——panic recovery、`BizError`→HTTP 状态码映射、错误响应序列化逻辑。
4. **通读 `internal/middleware/operation_log.go`**：确认操作日志中间件的敏感字段脱敏逻辑（密码、密钥字段名列表），以及写操作覆盖范围。
5. **正则扫描全代码**：搜索 `errors.New\(`、`fmt\.Errorf\(`、`r\.Response\.Write`——这些是本域最核心的违规信号，逐条记录文件与行号。
6. **核对 ROADMAP「已完成」中的安全机制**：确认登录失败日志级别、权限拒绝日志级别是否符合规范（Warning），系统错误是否用 Error 级别。

## I｜错误处理与错误码（gerror + 项目自建 codes）

**规则**：错误是结构化数据——**带堆栈、带错误码、带业务 Detail**，统一由中间件封装返回。

- [ ] **禁止忽略错误**：`err` 必须处理（返回 / Wrap / 日志）；🔴 BLOCKER：禁止 `_ = xxx()` 静默吞错、禁止 `if err != nil {}` 空块。有意忽略须注释说明理由。
- [ ] **禁止裸 `panic`**：业务代码不主动 `panic`（除真正不可恢复的编程错误）；🔴 BLOCKER：禁止把 `panic` 当普通错误流（如参数校验 `panic`）。HTTP 层由 Server 自动捕获，勿自行 `recover` 打断（见 L）。
- [ ] **错误包装带堆栈**：用 `gerror.New/Newf/Wrap/Wrapf` 层层包装，保留调用链；🔴 BLOCKER：禁止 `fmt.Errorf("xxx: %v", err)` 丢堆栈、禁止 `errors.New` 裸抛（无法追溯）。
- [ ] **错误码体系（后端设计令牌）**：本项目基于**自建 `internal/codes` 包**（`BizError` 接口 + `codes.New(code, msg, detail)` / `codes.WithDetail`），错误码分段（10000-19999 通用、20000+ 业务模块）；🔴 BLOCKER：禁止各 handler 随意 `return errors.New("用户不存在")`，错误文案/码不统一。
- [ ] **错误码分层**：项目业务码（`codes.UserNotFound` 等）+ HTTP 状态语义（`ErrorHandler` 据 `BizError` 映射，未授权类返回 401，其余 200 + code）；🔴 禁止业务码与 HTTP 状态码混为一谈、禁止把内部 DB 错误直接透传。
- [ ] **Detail 扩展**：用 `codes.WithDetail(err, detail)` 注入业务 Detail（如触发错误的用户/订单信息），供上层处理；🔴 禁止把敏感数据塞进 Detail 返回客户端。
- [ ] **错误分类**：区分 客户端错误（参数/鉴权，4xx）、服务端错误（5xx）、基础设施错误；🔴 禁止把内部 DB 错误直接透传给客户端。
- [ ] **友好提示**：对外只暴露安全、可读的信息；🔴 禁止返回含 SQL、堆栈、内部路径的原始错误（信息泄露）。
- [ ] **错误传播边界**：跨层（logic→controller）保留错误码；跨进程（RPC）序列化错误码而非堆栈。

**正例**：
```go
// 定义业务错误码（集中，internal/codes/codes.go）
var UserNotFound = codes.New(20001, "用户不存在")

// 业务层包装：gerror 保留堆栈，ErrorHandler 经 gerror.As 提取 BizError
func (l *Logic) GetUser(ctx context.Context, id uint) (*entity.User, error) {
    u, err := l.repo.Find(ctx, id)
    if err != nil {
        return nil, gerror.Wrap(err, "repository find user failed") // 带堆栈
    }
    if u == nil {
        return nil, codes.WithDetail(codes.UserNotFound, id) // 带错误码 + Detail
    }
    return u, nil
}
```

**反例**：
```go
// ❌ 裸抛，丢堆栈、无错误码
if err != nil { return err }
// ❌ 裸 panic 当业务错误
if user == nil { panic("user not found") }
// ❌ 直接把 DB 错误透传给客户端（泄露 SQL）
return nil, err  // err 含 "duplicate entry ..."
```

## J｜Context 与链路追踪（全链路贯通）

**规则**：`context.Context` 是请求生命周期与链路信息的载体，**必须贯穿每一层**。

- [ ] **`ctx` 贯穿全链路**：`controller → service → logic → dao → cache → RPC` 全部透传 `ctx`；🔴 BLOCKER：禁止在业务流中 `context.TODO()`/`context.Background()` 切断链路。
- [ ] **DB/缓存/RPC 传 ctx**：`dao.Xxx.Ctx(ctx)`、`gredis.Ctx(ctx)`、`gclient.Ctx(ctx)`；🔴 禁止无 ctx 调用导致追踪断裂、超时/取消不生效。
- [ ] **`gtrace` 自动追踪**：GoFrame 核心组件（ghttp/gclient/gRPC/gdb/gredis/glog）**自动启用 OpenTelemetry**；🔴 禁止自行创建不必要的 Root Span 覆盖框架默认行为（进程内手动 Span 仅用于自定义业务段）。
- [ ] **跨进程传播**：HTTP/gRPC 调用自动注入 TraceId/SpanId/Baggage（默认 `TraceContext + Baggage` Propagator）；🔴 禁止自定义 Header 传递 TraceId 却不走标准 Propagator，导致链路断裂。
- [ ] **Baggage 谨慎使用**：KV 为字符串、传播开销非零；🔴 禁止把大对象/敏感信息放 Baggage。
- [ ] **从请求取上下文**：logic 需 HTTP 信息时通过 `g.RequestFromCtx(ctx)` 获取，而非直接持有 `*ghttp.Request`；🔴 禁止把 Request 对象作为参数层层下传。
- [ ] **超时与取消**：上游设置 `context.WithTimeout`，下游监听 `ctx.Done()`；🔴 禁止无限等待的外部调用。
- [ ] **Metadata**：跨切面传递非业务数据用 `ctx` 键值（类型安全 key），🔴 禁止用全局变量传递请求级数据。

**正例**：
```go
func (c *Ctrl) Get(ctx context.Context, req *Req) (Res, error) {
    // ctx 来自请求，自动携带 TraceId，透传到全链路
    user, err := c.userSvc.Info(ctx, req.Id) // service/logic/dao 均用同一 ctx
    return ...
}
// dao 内部
dao.Users.Ctx(ctx).Where(cols.Id, id).Scan(&u) // gdb 自动记录 Span
```

**反例**：
```go
// ❌ 切断链路
go func() { dao.X.Ctx(context.Background()).Insert(...) }()
// ❌ 业务层直接持有 HTTP 对象
func (l *Logic) Do(r *ghttp.Request) { ... }
```

## K｜日志规范（结构化 · 关联 TraceId）

**规则**：日志必须**结构化、带 TraceId、分级、脱敏**，且与链路追踪打通。

- [ ] **传 ctx 以关联 TraceId**：`g.Log().Ctx(ctx).Info(...)`；🔴 BLOCKER：禁止 `g.Log().Info(...)` 不带 ctx——日志丢失 TraceId，无法与链路/请求关联。
- [ ] **日志分级**：`Debug/Info/Warn/Error/Fatal` 合理使用；🔴 禁止生产狂打 Debug、禁止把正常流程记 Error。具体使用场景：
  - `Debug`：开发调试信息，生产默认关闭；变量值、SQL 条件、内部状态快照；
  - `Info`：正常业务关键节点；登录成功、订单创建、支付回调、配置加载；
  - `Warn`：异常但可恢复的事件；登录失败、权限拒绝、Challenge 校验失败、限流触发、重试成功；
  - `Error`：系统错误需关注；数据库连接失败、外部服务超时、未预期的 panic recover、业务逻辑异常；
  - `Fatal`：不可恢复的致命错误，进程退出；配置缺失、端口占用、数据库不可达——仅 `main.go`/`cmd` 启动阶段使用。
- [ ] **结构化字段**：用 `Infof(ctx, "order processed", g.Map{"orderId": id})` 或 `slog` 结构化；🔴 禁止拼接字符串难以检索。
- [ ] **错误日志带堆栈**：`g.Log().Error(ctx, gerror.Stack(err))`；🔴 禁止只记 `err.Error()` 丢了堆栈。
- [ ] **脱敏**：日志中的手机号、身份证、Token、密码**必须脱敏**；🔴 BLOCKER：禁止明文打印敏感信息（合规风险）。
- [ ] **敏感信息脱敏细则**（参照 OWASP 日志防护）：
  - `password`/`Password`/`passwordHash` 字段：日志中一律替换为 `[REDACTED]`，禁止出现在 `g.Log()` 任何级别；
  - `token`/`refreshToken`/`accessToken`：仅可记录前 4 位 + `***`（如 `tokn****`），禁止完整打印；
  - `Authorization` Header：日志中仅记录认证方案（如 `Bearer`），禁止记录完整 token 值；
  - RSA/AES 私钥、AES 密钥：绝对禁止出现在日志、响应、错误详情中；
  - 审计日志 `service.Audit().CreateLog` 的入参快照中：密码、密钥、token 字段必须脱敏处理；
  - 🔴 以上任一违规均属 BLOCKER 级安全缺陷。
- [ ] **日志配置**：按环境区分级别/输出（开发 Console、生产 JSON + ELK/SLS）、按大小/时间轮转；🔴 禁止无限增长打满磁盘。
- [ ] **关键节点埋点**：入口、出口、关键业务状态、外部调用耗时；🔴 禁止"静默成功"——关键操作无任何日志。
- [ ] **禁止日志吞错**：`defer recover` 里务必记 Error 日志。

**正例**：
```go
g.Log().Ctx(ctx).Infof("payment callback received", g.Map{
    "orderId": orderId, "channel": channel,
})
if err != nil {
    g.Log().Ctx(ctx).Errorf("payment failed: %+v", gerror.Stack(err))
}
```

**反例**：
```go
// ❌ 无 ctx，TraceId 丢失
g.Log().Errorf("err: %v", err)
// ❌ 明文敏感信息
g.Log().Infof("login token=%s", token)
```

## L｜中间件与统一响应（集中式横切关注点）

**规则**：鉴权、CORS、日志、限流、Recovery、统一响应等**横切关注点**全部中间件化，注册集中。

- [ ] **中间件分层**：Pre（请求前，如鉴权/CORS/限流）、Post（响应后，如统一响应/错误处理/日志）；🔴 禁止在 handler 内重复写这些逻辑。
- [ ] **统一响应结构**：本项目自定义 `internal/response.Response{ Code, Message, Data }` + `Success`/`Json`/`SuccessWithPage`；🔴 BLOCKER：禁止各 handler 各自 `Writeln` 不同格式。
- [ ] **两套响应机制并存核对**：本项目大部分 controller 走自定义 `response` 包，`sys-codes` 路由走 GoFrame 内置 `ghttp.MiddlewareHandlerResponse`（router 需挂载该中间件才输出 JSON + Code Wrapper）——审查时分别核对两套机制各自一致性，🔴 禁止在同一接口内混用两套封装、禁止已挂 `MiddlewareHandlerResponse` 的接口再手写 `WriteJson`。
- [ ] **统一错误处理中间件**：后置中间件捕获 `r.GetError()`，据 `gerror.Code(err)` 映射为统一响应 + 记录错误日志；🔴 禁止把内部堆栈返回客户端（友好提示）。
- [ ] **Recovery**：框架默认捕获 panic 不崩溃进程；自定义中间件做额外记录即可，**不要自行 recover 后不重新抛出**打断流程；🔴 禁止 `recover()` 吞掉 panic 导致逻辑错乱。
- [ ] **鉴权中间件**：Token 校验（JWT 等）做成中间件统一注册，从 `Authorization` Header 解析；🔴 禁止在每个 handler 里重复解析 Token。
- [ ] **CORS**：用 `r.Response.CORSDefault()` 或精细配置；🔴 禁止生产 `Access-Control-Allow-Origin: *` 配 `Allow-Credentials: true`（安全漏洞）。
- [ ] **日志/链路中间件**：全局前置记录请求、关联 TraceId；🔴 禁止 404 等未被业务中间件覆盖的请求无日志。
- [ ] **限流/熔断/幂等**：高并发接口必备，做成中间件或拦截器。
- [ ] **注册顺序**：`s.Use(global...)` 全局 + `group.Middleware(...)` 分组；🔴 注意中间件执行顺序（CORS → Auth → ... → ErrorHandler 在后置阶段生效）。

### L 补充｜安全与审计中间件专项

- [ ] **操作日志中间件**：所有写操作（POST/PUT/DELETE）必须有操作日志中间件记录；操作日志需包含：操作人、操作类型、操作对象、操作时间、入参快照（脱敏后）；🔴 禁止写操作无审计日志。
- [ ] **操作日志脱敏**：入参快照中的密码、密钥、token 字段必须脱敏处理（替换为 `[REDACTED]`）；🔴 禁止操作日志记录明文敏感信息。
- [ ] **审计日志关键事件**：登录失败、权限变更、角色修改、用户锁定/解锁、敏感配置变更必须有 `service.Audit().CreateLog` 记录；🔴 禁止安全关键事件无审计。
- [ ] **ErrorHandler 中间件**：统一捕获 `r.GetError()`，据错误码映射为统一响应 + 记录错误日志；🔴 禁止 controller 手动 `r.Response.WriteStatus()` 绕过 ErrorHandler。
- [ ] **Security 中间件**：必须设置 `X-Frame-Options`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`；🔴 禁止缺失安全响应头。
- [ ] **Permission 中间件**：RBAC 权限校验中间件必须覆盖所有写接口，隐式权限映射（`ImplicitPermissionMap`）不得有越权放大；🔴 禁止绕过权限中间件直接访问写接口。

**正例**（统一响应 + 错误处理中间件，对齐本项目 `internal/service/middleware/error_handler.go`）：
```go
func ErrorHandler(r *ghttp.Request) {
    defer func() { // 顶层 recover 收敛为 JSON
        if rec := recover(); rec != nil {
            g.Log().Errorf(r.Context(), "[Panic Recovered]: %+v", rec)
            writeErrorResponse(r, codes.ServerInternal.Code(), "服务内部异常", nil, http.StatusInternalServerError)
        }
    }()
    r.Middleware.Next()
    err := r.GetError()
    if err == nil { return }
    var bizErr codes.BizError
    if gerror.As(err, &bizErr) { // 业务错误：按 BizError 映射
        status := http.StatusOK
        if bizErr.Code() == codes.Unauthorized.Code() { status = http.StatusUnauthorized }
        writeErrorResponse(r, bizErr.Code(), bizErr.Message(), bizErr.Detail(), status)
        return
    }
    // 系统未知错误
    g.Log().Errorf(r.Context(), "System Error: %+v", err)
    writeErrorResponse(r, codes.ServerInternal.Code(), "服务器内部错误", nil, http.StatusInternalServerError)
}
```

**反例**：
```go
// ❌ 各 handler 各自返回格式
func (c *Ctrl) A() { r.Response.Writeln(`{"ok":true}`) }
func (c *Ctrl) B() { r.Response.WriteJson(map[string]any{"success":true}) }
// ❌ 生产 CORS 通配 + 凭据
w.Header().Set("Access-Control-Allow-Origin", "*")
w.Header().Set("Access-Control-Allow-Credentials", "true")
```

## 扫描信号表（本域可自动检测）

| 信号 | 含义 | 严重度 |
|---|---|---|
| `_ = .*err\b` / `if err != nil \{\s*\}` | 忽略错误 | 🔴 |
| `fmt\.Errorf.*%v.*err` / `errors\.New` 裸抛 | 丢堆栈 | 🟠 |
| `panic(` 在业务路径 | 不当 panic | 🟠 |
| `g\.Log\(\)\.(Info\|Error).*\)` 无 `Ctx(ctx)` | 日志丢失 TraceId | 🟠 |
| `context\.TODO\(\)\|context\.Background\(\)` 在数据流 | 切断链路 | 🟠 |
| `Writeln\|WriteJson` 散落在 handler（非中间件） | 响应格式不统一 | 🟠 |
| 已挂 `MiddlewareHandlerResponse` 的接口再手写 `WriteJson` | 双响应机制混用 | 🟠 |
| `Allow-Origin.*\*.*Allow-Credentials.*true` | CORS 安全漏洞 | 🔴 |
| `password\|token\|phone` 进日志（启发式） | 敏感信息未脱敏 | 🟠 |

## 参考资料

GoFrame 官方：《错误处理 `gerror`》《Panic 处理与 GetError》《中间件》《统一响应》《Context 与 Metadata》《链路追踪 `gtrace`（OpenTelemetry）》《日志组件 `glog`》；项目自建《internal/codes 错误码体系》《internal/response 统一响应》。
> 本子文档细则与 `00-main` 铁律冲突时，以主文档为准；与官方文档冲突时，以官方最新文档为准。
