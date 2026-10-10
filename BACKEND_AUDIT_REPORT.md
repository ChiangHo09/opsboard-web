# OpsBoard 后端代码深度审查报告

> **审查日期**：2026-10-10  
> **框架基线**：GoFrame v2.10.0 (`go 1.25.0`)，架构模式：Single Repo，接口规范：RESTful API  
> **审查依据**：GoFrame v2 官方工程规范、`goframe-v2` Skill 铁律 #1～#13、`prompts/goframe-review/` 审查架构与 OWASP Top 10 安全基线。  
> **审查范围**：`api/`、`internal/`（cmd, controller, dao, logic, model, middleware, response, router, service）、`utility/`、`manifest/config/`、`hack/`。  
> **执行模式**：静态审查与深度代码审计（本阶段不修改任何业务代码）。

---

## 目录

- [一、总体审查结论](#一总体审查结论)
- [二、问题全景统计](#二问题全景统计)
- [三、架构分层与依赖流向审计 (Task 1.1)](#三架构分层与依赖流向审计-task-11)
- [四、数据访问与 ORM 规范审计 (Task 1.2)](#四数据访问与-orm-规范审计-task-12)
- [五、安全、认证与中间件审计 (Task 2.1)](#五安全认证与中间件审计-task-21)
- [六、错误处理与响应规范审计 (Task 2.2)](#六错误处理与响应规范审计-task-22)
- [七、配置管理与基础设施审计 (Task 2.3)](#七配置管理与基础设施审计-task-23)
- [八、项目架构与实现亮点](#八项目架构与实现亮点)
- [九、规范与事实纠偏说明](#九规范与事实纠偏说明)

---

## 一、总体审查结论

经过全链路扫描与逐文件定点排查，OpsBoard 后端在核心工程架构、参数校验与闭包事务应用上具备良好基础。项目 100% 落实了**事务闭包化**（零裸事务），构建了**统一乐观锁机制**与严谨的**可信代理 IP 防伪造限流体系**。

但代码库中仍暴露了若干**阻断级（BLOCKER）**安全风险与架构合规缺陷，核心矛盾集中在：
1. **敏感数据暴露**：用户查询接口全量下发 Argon2id 密码哈希，存在账号凭据被批量抓取的阻断级风险；
2. **分层穿透**：Controller 存在跨层直连 DAO 进行会话校验与吊销的违规行为，破坏分层契约；
3. **安全防线配置矛盾**：生产配置文件中显式启用了超级密码后门，且使用了占位密钥；硬编码 RSA 私钥尚未完全剥离；
4. **ORM 强类型退化**：部分模块在数据更新链路中以 `map[string]interface{}` 贯穿 Controller 至 Logic 层，绕过 GoFrame DO 对象的强类型保护，并存在多处手动维护 `created_at`/`updated_at` 时间字段的冗余。

---

## 二、问题全景统计

| 严重度等级 | 数量 | 核心分布领域 | 风险特征 |
|---|:---:|---|---|
| 🔴 **BLOCKER** | 4 | 安全数据泄露、分层违规、密钥配置 | 存在直接漏洞利用面、阻断合规上线、严重架构穿透 |
| 🟠 **MAJOR** | 15 | 认证/会话生命周期、ORM使用、错误体系、CORS | 破坏框架最佳实践、削弱安全基线、影响系统可靠性 |
| 🟡 **MINOR** | 15 | 代码风格、死配置键、HTTP状态语义、配置冗余 | 不影响核心功能，但增加认知与维护负担 |

---

## 三、架构分层与依赖流向审计 (Task 1.1)

### 🔴 BLOCKER

#### [B-ARCH-01] Controller 直接访问 DAO 层，绕过 Service 业务抽象
- **文件路径**：[`internal/controller/auth_controller.go:80-84, 182-185`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/controller/auth_controller.go#L80-L84)
- **代码片段**：
  ```go
  // RefreshToken (L80-84)
  count, err := dao.UserSessions.Ctx(r.Context()).Where(dao.UserSessions.Columns().SessionId, tokenSid).Count()
  if err != nil || count == 0 {
      r.SetError(codes.WithDetail(codes.Unauthorized, "会话已失效，请重新登录"))
      return
  }
  // Lock (L182-185)
  if _, err := dao.UserSessions.Ctx(r.Context()).Where(dao.UserSessions.Columns().SessionId, tokenSid).Delete(); err != nil {
      g.Log().Warningf(r.Context(), "[Lock] Delete user_session failed for sid %s: %v", tokenSid, err)
  }
  ```
- **违规分析**：违反审查铁律 #1（禁止 Controller 直连 DAO）。全工程仅此一处 Controller 导入了 `internal/dao`。会话有效性判定与吊销属于认证领域的核心业务规则，泄露在 Controller 层后无法被复用、测试，且跳过了过期时间校验。
- **修复建议**：在 `service.IAuth` 抽象出 `ValidateSession(ctx, sid) (bool, error)` 与 `RevokeSession(ctx, sid) error`，Controller 仅做请求编排与响应包装。

---

### 🟠 MAJOR

#### [M-ARCH-01] Controller 向 Service 接口透传 `map[string]interface{}` 更新载荷
- **文件路径**：
  - [`internal/service/project.go:19`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/service/project.go#L19)
  - [`internal/service/todo.go:18`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/service/todo.go#L18)
  - [`internal/service/server.go:21`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/service/server.go#L21)
  - [`internal/controller/server_controller.go:132-189`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/controller/server_controller.go#L132-L189)
- **代码片段**：
  ```go
  // server_controller.go:132
  updates := r.GetMap() // 未绑定 api.Req 结构体校验
  // L182-L189 依赖手工 delete 黑名单过滤安全字段
  delete(updates, "id")
  delete(updates, "created_at")
  delete(updates, "updated_at")
  ```
- **违规分析**：Controller 绕过了 `api.Req` 结构体标签校验（`v` 校验机制失效），且为了防止更新只读字段，在 Controller 层使用 `delete()` 黑名单修剪。如果前端传入未知字段，将直接透传至 SQL Update 报错。
- **修复建议**：接口签名应改为统一接收 `*do.Servers` 或领域内强类型 `model.*UpdateInput`；DO 结构体中未被赋值的指针字段为 `nil`，ORM 自动忽略，天然免除黑名单修剪。

#### [M-ARCH-02] Logic 层通过 `g.RequestFromCtx` 反向耦合 HTTP 请求上下文
- **文件路径**：[`internal/logic/user/user.go:158, 409`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/user/user.go#L158)
- **代码片段**：
  ```go
  currentUserId := g.RequestFromCtx(ctx).GetCtxVar("user_id").String()
  ```
- **违规分析**：违反单向依赖设计。若在 CLI 批处理任务、消息队列消费或纯单元测试上下文中调用 `UpdateUser` 或 `DeleteUserByID`，`g.RequestFromCtx(ctx)` 将返回 `nil` 并引发 panic。
- **修复建议**：将操作人身份作为显式参数传入方法：`UpdateUser(ctx, req, operatorId string)`，彻底解耦传输协议。

#### [M-ARCH-03] Service 与 Logic 循环式初始化注册，依赖空白导入与运行期 Panic 兜底
- **文件路径**：[`internal/logic/logic.go`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/logic.go)、[`internal/cmd/cmd.go:12-14`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/cmd/cmd.go#L12-L14)
- **违规分析**：`service` 接口包暴露全局变量，由各 `logic` 包在 `init()` 中注册。若开发者新增模块却遗漏在 `logic.go` 引入，编译期无法察觉，运行期首次调用即触发 `panic("implement not found...")`。且 `cmd.go` 与 `logic.go` 存在对 `excel`/`permission` 的重复导入。
- **修复建议**：收敛空白导入入口至统一初始化链；并在应用启动引导流程增加自检断言，实现 fail-fast。

---

### 🟡 MINOR

#### [Y-ARCH-01] Controller 残留复杂业务解构与实体映射逻辑
- **文件路径**：[`internal/controller/server_controller.go:143-194`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/controller/server_controller.go#L143-L194)
- **说明**：在 Controller 中包含约 50 行的多层 Map 解构与硬件磁盘配置类型断言，应下沉至 Logic 模块处理。

---

## 四、数据访问与 ORM 规范审计 (Task 1.2)

### 🟠 MAJOR

#### [M-ORM-01] 违规使用 `g.Map` / `g.List` 进行数据库更新与插入
- **文件路径**：
  - [`internal/logic/permission/permission.go:341-348, 426-427`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/permission/permission.go#L341-L348)
  - [`internal/logic/changelog/changelog.go:181-185, 190-194`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/changelog/changelog.go#L181-L185)
  - [`internal/logic/maintenance/maintenance.go:388-392, 397-401`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/maintenance/maintenance.go#L388-L392)
- **代码片段**：
  ```go
  // permission.go:426
  _, err = dao.Roles.Ctx(ctx).Data(g.Map{
      dao.Roles.Columns().Status: status,
  }).Where(dao.Roles.Columns().RoleId, roleId).Update()
  ```
- **违规分析**：违反审查铁律 #3 及 `goframe-v2` Skill 规范（严禁使用 `g.Map` 写库，必须使用 DO 对象）。脱离了类型安全保障。
- **修复建议**：替换为对应 DO 结构体：
  ```go
  dao.Roles.Ctx(ctx).Where(cols.RoleId, roleId).Data(do.Roles{Status: status}).Update()
  ```

#### [M-ORM-02] 手动设置 `CreatedAt` / `UpdatedAt` 时间字段
- **文件路径**：
  - [`internal/logic/user/user.go:129-130, 155, 293, 437, 454, 512`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/user/user.go#L129-L130)
  - [`internal/logic/audit/audit.go:49`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/audit/audit.go#L49)
  - [`internal/logic/error_log/error_log.go:51, 64`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/error_log/error_log.go#L51)
  - [`internal/logic/maintenance/maintenance.go:333`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/maintenance/maintenance.go#L333)
- **代码片段**：
  ```go
  // user.go:129-130
  CreatedAt: gtime.Now(), // 冗余：框架 ORM 自动维护
  UpdatedAt: gtime.Now(), // 冗余：框架 ORM 自动维护
  ```
- **违规分析**：违反审查铁律 #8。GoFrame ORM 针对含有标准时间命名的表自动注入当前时间戳。手写注入不仅代码冗余，还会引起应用服务器时钟与数据库时钟不一致的问题。
- **修复建议**：直接移除 DO 赋值中多余的 `CreatedAt`/`UpdatedAt` 字段赋值。

#### [M-ORM-03] 事务闭包内部弃用 `tx` 形参，依赖隐式 `ctx` 传播
- **文件路径**：全工程各模块涉及事务闭包处（如 [`internal/logic/todo/todo.go:109-116`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/todo/todo.go#L109-L116)、`customer.go`、`project.go`）
- **代码片段**：
  ```go
  err := dao.Todos.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
      res, err := dao.Todos.Ctx(ctx).Data(todo).Insert() // tx 参数被闲置
      return err
  })
  ```
- **违规分析**：GoFrame ORM 支持通过 `ctx` 隐式传递事务句柄，功能上有效；但闲置形参会导致静态代码分析发出警告，且降低代码可读性，甚至诱发嵌套函数未传参 `ctx` 时脱离事务的隐患。
- **修复建议**：闭包内显式规范调用 `tx.Ctx(ctx)`。

#### [M-ORM-04] 单表单行 CRUD 包裹无意义事务
- **文件路径**：
  - `internal/logic/customer/customer.go:118-128, 176-181`
  - `internal/logic/project/project.go:105-115, 154-159`
  - `internal/logic/changelog/changelog.go:137-141, 174-178`
  - `internal/logic/todo/todo.go:109-116, 172-177`
- **违规分析**：单条 Insert/Delete 自身已具原子性。包裹事务闭包徒增数据库 `BEGIN`/`COMMIT` 网络往返与连接持有时间。
- **修复建议**：单语句操作去除外层 `Transaction` 闭包包装。

---

### 🟡 MINOR

#### [Y-ORM-01] 分页查询未采用框架 `ScanAndCount` / `AllAndCount`
- **文件路径**：全工程各分页列表查询（如 `todo.go:54`、`customer.go:67`、`changelog.go:68` 等 10+ 处）
- **违规分析**：均采用 `Count()` 执行一次之后再 `Page().Scan()` 执行一次，构造了两次独立查询。特别在 `changelog.go:68` 中，`Count()` 位于追加 `LEFT JOIN` 之前执行，导致计数与查询数据集的过滤条件不一致。
- **修复建议**：改用官方推荐的 `m.Page(page, pageSize).AllAndCount(&list)`，并校准关联条件组装顺序。

#### [Y-ORM-02] 实体模型无软删除字段定义
- **说明**：全工程实体均无 `deleted_at` 字段，且代码中无任何手动 `WhereNull("deleted_at")`（此项本身合规）。需确认业务上是否认可物理删除。

---

## 五、安全、认证与中间件审计 (Task 2.1)

### 🔴 BLOCKER

#### [B-SEC-01] 用户查询接口全量返回密码哈希 (Argon2id Hash Leaked)
- **文件路径**：
  - [`internal/model/entity/users.go:15`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/model/entity/users.go#L15)
  - [`api/user/v1/user.go:18-21, 67-70, 77-79`](file:///Users/jianghe/Documents/Projects/opsboard-web/api/user/v1/user.go#L18-L21)
  - [`internal/controller/user_controller.go:46, 87, 137`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/controller/user_controller.go#L46)
- **代码片段**：
  ```go
  // entity/users.go:15
  Password string `json:"password" orm:"password"` // 序列化标签直接暴露！
  ```
- **漏洞分析**：违反审查铁律 #9（密码绝对禁止出现在响应中）。`GetMeRes`、`GetListRes`、`GetUserRes` 均直接嵌入 `entity.Users`。普通具备 `user:view` 权限的员工或被盗凭证，调用用户列表接口即可导出系统中所有管理员与普通用户的 Argon2id 密码哈希，面临离线撞库破解威胁。
- **修复建议**：在 `api` 响应层定义脱敏的 `UserItem` DTO（排除 Password 字段），禁止直接返回 ORM Entity 对象；并在 `entity.Users` 上配置 `json:"-"` 兜底。

#### [B-SEC-02] `utility/crypto.go` 硬编码 RSA 私钥常量
- **文件路径**：[`utility/crypto.go:21-77`](file:///Users/jianghe/Documents/Projects/opsboard-web/utility/crypto.go#L21-L77)、[`internal/service/middleware/encryption.go:31`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/service/middleware/encryption.go#L31)
- **代码片段**：
  ```go
  // [SECURITY WARNING]: 下述为开发期硬编码占位密钥，严禁在生产环境直接使用！
  serverPrivateKeyPEM = `-----BEGIN RSA PRIVATE KEY-----
  MIIEpAIBAAKCAQEA0FvR690xJ+6U/0R77vR690xJ+6U/0R77...`
  ```
- **漏洞分析**：违反审查铁律 #9（禁止在源码硬编码 RSA/AES 密钥）。前端已在前期重构中去除了传输层混合加密，但后端仍保留了该硬编码私钥及全局 `EncryptionMiddleware` 挂载，形成陈旧脆弱面。
- **修复建议**：经用户授权后彻底移除 `EncryptionMiddleware` 及其硬编码私钥常量。

#### [B-SEC-03] 生产配置显式开启超级密码后门与占位密钥
- **文件路径**：
  - [`manifest/config/config.yaml:103, 108, 121, 140-143`](file:///Users/jianghe/Documents/Projects/opsboard-web/manifest/config/config.yaml#L103)
  - [`internal/logic/auth/auth.go:328-366`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/auth/auth.go#L328-L366)
- **代码片段**：
  ```yaml
  secret: "your-super-secret-key-change-me-in-production-2026"
  refresh_secret: "your-refresh-secret-key-change-me-in-production-2026"
  customKey: "ChangeMeToYourCustomSecretKey@20XX"
  superPassword: "oK5wSDBCpZgHiJZnH0+PzmECSNJ6SQ/..."
  superPasswordEnabled: true # 显式开启状态！
  ```
- **漏洞分析**：
  1. 配置文件中配置了真实生产数据库连接地址，但 JWT 秘钥与 `customKey` 全为公开占位符；
  2. `ValidateJWTSecrets` 仅在 `GF_MODE=product` 校验密钥，但完全未校验 `customKey`；
  3. `auth.go` 中，只要环境非 `product`，超级密码后门即被激活。而因为占位 JWT 秘钥会导致 `product` 模式无法启动，极易导致线上直接以非 product 模式运行，从而使后门全面暴露。
- **修复建议**：配置中永久禁用超级密码（`superPasswordEnabled: false`），将密钥改为环境配置化注入，并在服务启动时强校验全部密钥非占位符。

---

### 🟠 MAJOR

#### [M-SEC-01] CORS 多域名白名单未正确解析，导致浏览器端跨域失效
- **文件路径**：[`internal/cmd/server.go:154-165`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/cmd/server.go#L154-L165)
- **代码片段**：
  ```go
  allowOrigins := strings.TrimSpace(g.Cfg().MustGet(ctx, "server.corsAllowOrigins").String())
  if allowOrigins != "" {
      corsOptions.AllowOrigin = allowOrigins // 逗号分隔串直接赋给单值头部
  }
  ```
- **分析**：HTTP 规范禁止 `Access-Control-Allow-Origin` 返回逗号分隔的多域名列表。这会导致前端多个合法子域跨域请求被浏览器直接拒绝拦截。
- **修复建议**：根据请求中的 `Origin` 头部与白名单切片比对后，动态回写单一合法 Origin。

#### [M-SEC-02] 隐式权限映射使得普通菜单权限越权获取密钥轮转权限
- **文件路径**：[`internal/middleware/permission.go:17-31`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/middleware/permission.go#L17-L31)
- **代码片段**：
  ```go
  "settings:dev": {"menu:settings"},
  ```
- **分析**：`settings:dev` 保护着全系统最敏感的 `POST /api/security/rotate-keys`（全系统密钥轮转与服务器数据批量重写）。将其加入 `menu:settings` 的隐式继承，意味着仅仅获得“查看系统设置菜单”的基础账号，便能调用高危轮转写接口。
- **修复建议**：将 `settings:dev` 移出隐式菜单继承表，必须由超管显式授权。

#### [M-SEC-03] 会话 Refresh 刷新链路缺乏状态核查与 Token 轮转机制
- **文件路径**：[`internal/controller/auth_controller.go:53-94`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/controller/auth_controller.go#L53-L94)、[`internal/logic/user/user.go:406-425`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/user/user.go#L406-L425)
- **分析**：
  1. 调用 `/api/auth/refresh` 时未查验该用户是否已被停用或删除，被禁用账号可在 Token 7 天有效期内无限制续约；
  2. 刷新接口未对 Refresh Token 进行轮转换发；
  3. `DeleteUserByID` 未同步清理关联的 `user_sessions`。
- **修复建议**：在刷新流程中加入用户有效性复核；实现 Refresh Token 单次消费换发；删除用户时在同一事务内级联吊销对应会话。

#### [M-SEC-04] `GetClientIp()` 直读 XFF 链首导致审计日志被伪造污染
- **文件路径**：[`internal/middleware/operation_log.go:204`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/middleware/operation_log.go#L204)、[`internal/controller/auth_controller.go:37`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/controller/auth_controller.go#L37)
- **分析**：限流中间件中已严谨使用了基于可信代理的 `resolveClientIP`，但在操作日志与登录审计记录中却调用了框架原生的 `r.GetClientIp()`，后者无条件信任 `X-Forwarded-For` 首部，攻击者伪造 Header 即可篡改审计日志中的来源 IP。
- **修复建议**：统一收敛为中间件中的安全 IP 解析器：`middleware.ClientIP(r)`。

---

### 🟡 MINOR

#### [Y-SEC-01] 关键写操作接口缺少细粒度限流策略
- **说明**：创建用户、删除角色、批量授权仅挂载全局宽松限流（100次/分），建议对高危接口施加更严格的限流配额。

#### [Y-SEC-02] 响应头配置规范微调
- **说明**：CSP 中包含 `unsafe-inline`；`X-Frame-Options: DENY` 与 CSP 的 `frame-ancestors 'self'` 存在严格度冲突；缺少生产 `Strict-Transport-Security` (HSTS) 头。

---

## 六、错误处理与响应规范审计 (Task 2.2)

### 🟠 MAJOR

#### [M-ERR-01] 业务预期的客户端错误使用裸 `gerror.New` 构造，被误判为 HTTP 500
- **文件路径**：
  - [`internal/logic/permission/permission.go:389, 420, 423, 447, 450`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/permission/permission.go#L389)
  - [`internal/logic/audit/audit.go:131`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/logic/audit/audit.go#L131)
- **代码片段**：
  ```go
  return gerror.Newf("角色编码 '%s' 已存在", code) // 创建角色重名
  return gerror.New("角色不存在")                   // 角色不存在
  ```
- **分析**：统一异常中间件 `ErrorHandler` 仅对实现 `codes.BizError` 的异常按业务状态码输出；未包装的裸 `gerror` 一律落入系统未知异常分支，向前端返回 HTTP 500 及 `code: 10000`（服务器内部错误），并错误地向 `error_logs` 数据库表刷入脏数据。
- **修复建议**：业务预期错误统一使用 `codes.WithDetail(codes.AlreadyExists, ...)` 或 `codes.NotFound` 构造。

#### [M-ERR-02] 系统错误日志表记录的调用栈属于后置中间件废栈
- **文件路径**：[`internal/service/middleware/error_handler.go:78-79`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/service/middleware/error_handler.go#L78-L79)
- **代码片段**：
  ```go
  recordBackendError(r, err.Error(), string(debug.Stack()))
  ```
- **分析**：在 `r.Middleware.Next()` 之后抓取 `debug.Stack()`，只记录到中间件拦截层自身的调用栈帧，真正的业务报错发生点已被丢弃，导致入库的 `error_logs` 无法定位真实根因。
- **修复建议**：将 `string(debug.Stack())` 改为抓取错误本身的堆栈信息：`gerror.Stack(err)`。

---

### 🟡 MINOR

#### [Y-ERR-01] 双套响应封装机制并存，接口规范契约分裂
- **文件路径**：[`internal/router/router.go:450-466`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/router/router.go#L450-L466)
- **说明**：`sys-codes` 字典组使用 GoFrame 内置 `MiddlewareHandlerResponse`，而其他全部业务接口走自定义 `internal/response` 封装。两者在校验失败时产生的错误格式及 Detail 字段不一致。

#### [Y-ERR-02] 异常状态码一律折叠为 HTTP 200
- **文件路径**：[`internal/service/middleware/error_handler.go:64-71`](file:///Users/jianghe/Documents/Projects/opsboard-web/internal/service/middleware/error_handler.go#L64-L71)
- **说明**：除 Unauthorized 映射为 401 外，403/404/409/429 均按 HTTP 200 + 自定义业务 Code 下发。这是项目自定契约，前端可正常消费，但偏离标准 RESTful 语义。

---

## 七、配置管理与基础设施审计 (Task 2.3)

### 🟠 MAJOR

#### [M-CFG-01] `hack/config.yaml` 包含真实公网数据库凭据
- **文件路径**：[`hack/config.yaml:75`](file:///Users/jianghe/Documents/Projects/opsboard-web/hack/config.yaml#L75)
- **内容片段**：`link: "mysql:opsboard:000929He.xy@tcp(chiangho.top:9999)/opsboard_db?loc=Local&parseTime=true"`
- **风险分析**：开发工具配置文件中明文存放了可直连公网数据库的账号密码。若该文件此前或今后误提交至公共仓库，将导致数据库完全被劫持。
- **修复建议**：必须立即在生产数据库中轮换该密码，并确保工具目录仅保留 `example.config.yaml` 模板。

#### [M-CFG-02] 配置文件声称的环境变量覆盖机制并不生效
- **文件路径**：[`manifest/config/config.yaml:12-13`](file:///Users/jianghe/Documents/Projects/opsboard-web/manifest/config/config.yaml#L12-L13)
- **分析**：注释注明支持 `GF_MODE=product jwt_secret=xxxx` 覆盖。但项目在读取配置时全部使用 `g.Cfg().MustGet()`，未调用支持环境变量回退的 `MustGetWithEnv()`；且 GoFrame 环境变量转换规则为全大写下划线（如 `JWT_SECRET`），注释所给小写示例有误。

---

### 🟡 MINOR

#### [Y-CFG-01] 存在已弃用/未被框架识别的无效配置键
- **文件路径**：[`manifest/config/config.yaml:31-49`](file:///Users/jianghe/Documents/Projects/opsboard-web/manifest/config/config.yaml#L31-L49)
- **说明**：`server.proxyAllow` 与 `server.debug` 在 GoFrame v2.10.0 的 `ghttp.ServerConfig` 中并无对应映射字段，被框架静默忽略，属陈旧配置。

---

## 八、项目架构与实现亮点

在审查过程中，也发现本项目在诸多安全与工程实现上具备优异水准，值得继续保留：

1. **事务 100% 闭包化覆盖**：全项目共计 73 处事务，无一处裸 `Begin/Commit/Rollback`，有效杜绝事务遗漏提交导致的锁持有泄漏。
2. **乐观锁机制集中封装**：通过 `utility/optimistic_lock.go` 的 `ApplyVersionLock` 统一治理多模块的高并发更新，避免手写版本比对。
3. **真实客户端 IP 防伪造体系**：`internal/middleware/ip_resolver.go` 正确限制了只有来自 `trustedProxies` 的 XFF 首部才会被信任，具备完善的边界单元测试。
4. **Argon2id 高强度密码存储**：`utility/password.go` 采用 Argon2id（内存 64MB、3 轮迭代、2 并行度），并使用常量时间比较防范时序侧信道攻击。
5. **登录防暴力破解综合治理**：完备结合了 HMAC Challenge 验签、一次性 Token 消费、防机器人 PoW 计算、动态蜜罐字段与连续失败锁定。
6. **参数化查询零注入**：全项目未发现任何 `fmt.Sprintf` 拼接 SQL 的漏洞，全量数据访问均通过 ORM 链式参数化调用。

---

## 九、规范与事实纠偏说明

在审查过程中，我们特别对项目原有审查提示词规范进行了事实核验：

- **关于 `maxLifeTime` 的大小写争议**：
  原 `prompts/goframe-review/` 曾将 `maxLifeTime` 列为「大小写拼写错误，框架会静默忽略」。经查阅 GoFrame v2.10.0 核心代码（`gdb_core_config.go:107`），框架结构体标签为：
  ```go
  MaxConnLifeTime time.Duration `json:"maxLifeTime"`
  ```
  **证实项目配置中的 `maxLifeTime`（大写 T）完全正确有效，并非拼写缺陷**。此前 Prompt 描述有误，报告已予纠正。
