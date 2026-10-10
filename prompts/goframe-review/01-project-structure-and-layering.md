# 01-工程结构与代码分层（api/internal/manifest + 三层架构 + 代码生成）

> **所属**：`00-main` 调度域之一｜**维度**：A 工程目录结构 / B 代码分层与依赖方向 / C 代码生成与规范化工件 / D 公共组件与复用
> **本域铁律摘要**（完整版见 `00-main` §0）：
> - 铁律 #1：官方目录结构与分层严格遵守，`internal` 隐藏可见性
> - 铁律 #2：代码生成产物（`do`/`entity`/`dao/internal`）禁止手改
> - 铁律 #4：可配置项走配置中心，禁止硬编码

### 域级 Pre-Audit Alignment（本域扫描前必做）

加载本子文档后，扫描前先完成以下准备：

1. **核对官方脚手架**：打开项目根目录，确认目录树是否包含 `api/`、`internal/{cmd,consts,controller,dao,model,service}`、`manifest/`、`hack/`、`resource/`（官方默认）；本项目另有 `internal/logic/`（v2.4 旧分层扩展）。缺失目录逐一记录。
2. **通读 `go.mod`**：确认 Go 版本 ≥ 1.20、GoFrame 模块路径、依赖列表无异常膨胀（`go list -m all | wc -l`）。
3. **通读 `main.go` → `internal/cmd/`**：理解启动链路——CLI 入口、Server 注册、路由挂载、中间件注册顺序。
4. **通读 `hack/config.yaml`**：确认 gfcli 工具配置（dao 生成路径、包命名）与 `internal/` 目录结构一致。
5. **通读 `manifest/config/` 下配置文件**：本项目为 `config.yaml`（YAML 格式，GoFrame 官方默认），确认核心配置段（`server`/`database`/`logger`/`jwt`/`security`）完整；多环境通过 `GF_MODE` + 环境变量覆盖区分。
6. **对照 ROADMAP「待确认」**：如 `crypto.go` 内嵌占位密钥、refresh token secret 未拆分等问题，标记为结构性风险（密钥未走配置中心）。
7. **扫描 `internal/cmd/` 所有文件**：重点关注 `cli.go`、`server.go`、`service.go`、`daemon_*.go`、`runtime.go`——检查是否存在 `errors.New`/`fmt.Errorf`（违反铁律 #5），以及 `r.Response.Write` 裸写（违反统一响应规范）。

本域是 GoFrame 工程的**地基**，审查优先级最高——结构错了，上层一切皆错。

## A｜工程目录结构（是否符合官方脚手架）

**规则**：目录结构是 GoFrame "工程完备" 理念的直接落地，主体源于三层架构并做了细化。结构必须与 [官方工程目录设计](https://goframe.org/docs/design/project-structure) 对齐。

官方 v2 标准 Single Repo 结构（`service/` 直接承载业务实现，无 `logic/` 目录）：

```
/
├── api/                  # 对外接口：Req/Res 数据结构定义（常按 api/xxx/v1 版本管理）
├── hack/                 # 工具脚本：gfcli 配置(hack/config.yaml)、shell/bat
├── internal/             # 内部逻辑（Golang internal 特性对外隐藏）
│   ├── cmd/              # 命令行/启动入口（引导启动、注册路由、启动 Server）
│   ├── consts/           # 项目常量（错误码、状态码、业务常量）
│   ├── controller/       # 接口处理：接收/解析参数、调 service、封装 Res
│   ├── dao/              # 数据访问（含 dao/internal/ 自动生成 + 外层自定义扩展）
│   ├── model/            # 结构模型
│   │   ├── do/           # 领域对象（dao 操作转换，工具维护，禁止修改）
│   │   └── entity/       # 数据模型（与表一对一，工具维护，禁止修改）
│   └── service/          # 业务实现（官方默认：业务逻辑直接封装在此）
├── manifest/             # 交付清单
│   ├── config/           # 业务配置（config.yaml，YAML 格式）
│   ├── docker/           # Docker 镜像
│   ├── deploy/           # 部署文件（K8s yaml，kustomize）
│   └── protobuf/         # gRPC proto 定义（编译产物入 api/）
├── resource/             # 静态资源（可 gf pack 打入二进制）
├── utility/              # 项目内通用工具函数
├── go.mod                # Go Module 依赖
└── main.go               # 入口（调用 internal/cmd 引导）
```

> **本项目分层差异**：本项目采用 v2.4 旧分层模式——`internal/service/` 为生成的业务接口（`IUser` 等），`internal/logic/` 为接口实现并通过 `logic.go` 统一 `import _` 注册。这是合法的项目约定，但**不是官方默认**。审查时以「单向依赖 + 接口/实现分离」为准，不因存在 `logic/` 而误报违规；同样禁止 `controller` 直连 `dao`、业务层直接读写 HTTP 对象。

- [ ] **目录齐全且职责单一**：无缺失关键目录（`api`、`internal`、`manifest` 必备）；无把 `controller` 业务下沉、`logic` 缺失却写复杂业务等情况。🔴 禁止 `cmd`、`controller`、`logic`、`service`、`dao`、`model` 职责混淆。
- [ ] **`internal/` 可见性**：业务核心放在 `internal/`，外部模块（含 `pkg/`，若有）只能引用 `api/`、`utility/` 等公开包；🔴 禁止从 `internal/` 外反向引用其内部包，禁止把应私有的东西放到 `internal/` 外。
- [ ] **`api/` 只放接口契约**：`api/xxx/v1` 下放 Req/Res 结构体（含 `g.Meta` + `v:"..."` 校验标签）；🔴 禁止在 `api/` 写业务逻辑、禁止 `api/` 依赖 `internal/`。
- [ ] **`hack/` vs `manifest/config/` 分离**：`hack/config.yaml` 是 **gfcli 工具配置**（代码生成规则），`manifest/config/` 是 **业务运行时配置**——两者不可混淆。🔴 禁止把数据库密码写进 `hack/config.yaml` 并提交仓库。
- [ ] **模块形态**：Single Repo（`go.mod` 单模块）或 Mono Repo（`gf init -m`，多 `go.mod`）；🔴 禁止混用导致依赖混乱。各子模块命名/路径清晰。
- [ ] **`cmd/` 职责纯净**：仅做启动引导（初始化、注册路由/中间件、启动 Server、优雅关停）；🔴 禁止在 `cmd/` 写业务。
- [ ] **资源与交付**：`resource/` 静态资源、`manifest/deploy/` K8s 部署、`gf pack` 打包机制合理；配置/密钥不入镜像明文。

**正例**：
```
api/user/v1/user.go          // Req/Res + g.Meta
internal/controller/user/    // 参数解析 + 调 service + 封装 Res
internal/service/user.go      // IUser 接口定义
internal/logic/user/          // Users 结构体实现 IUser
internal/dao/user.go          // 自定义 DAO 扩展（组合 internal.UserDao）
internal/model/do|entity/     // 工具生成，不动
```

**反例**：
```text
❌ controller 里直接写 SQL / 调 g.DB()  ← 越过 service/logic/dao
❌ logic 里直接读 *ghttp.Request       ← 业务层耦合 HTTP
❌ 自建 pkg/dao 绕过 internal/dao       ← 违反 internal 可见性
❌ hack/config.yaml 里写死生产 DB 密码   ← 工具配置 ≠ 业务配置，且硬编码
```

## B｜代码分层与依赖方向（三层架构合规性）

**规则**：请求流转遵循**单向依赖**。官方默认 `cmd → api(Req) → controller → service(实现) → dao → model(do/entity)`；本项目采用 `cmd → api(Req) → controller → service(接口) → logic(实现) → dao → model(do/entity)` 的 v2.4 旧分层，二者都要求单向依赖，不因分层模式不同而放宽。

- [ ] **单向依赖**：`controller → service → logic → dao → model`；🔴 禁止反向（dao 依赖 logic、model 依赖 service）、禁止跨层（controller 直连 dao、logic 直接读写 HTTP 对象）。
- [ ] **接口与实现分离**：`service/` 定义接口，`logic/` 实现并注入；🔴 禁止 logic 直接被 controller 以具体类型耦合（应通过 service 接口，便于测试/替换实现）。
- [ ] **controller 职责单一**：仅做 参数接收/校验（`api.Req` + `v` 标签）→ 调一个或多个 service → 组装 `api.Res`；🔴 禁止在 controller 写事务、SQL、复杂计算。
- [ ] **logic 是业务核心**：业务流程、数据计算、第三方调用、事务控制在此；🔴 禁止 logic 持有 HTTP 对象——需上下文信息时通过 `g.RequestFromCtx(ctx)` 获取，而非直接传 `*ghttp.Request`。
- [ ] **dao 只做 CRUD**：仅基础数据操作，无业务逻辑；🔴 禁止在 dao 写业务规则（应在 logic）。
- [ ] **model 分层清晰**：`entity`（数据模型，与表一一映射）、`do`（领域对象，业务传输，可扩展字段）、`api`（接口 Req/Res）——三者用途不混用。🔴 禁止把 entity 直接作为对外 Res 返回（应转 do/api 结构，避免暴露内部字段）。
- [ ] **充血 vs 贫血取舍**：logic 以领域服务为主；避免过度贫血的 getter/setter 堆砌。
- [ ] **模块边界**：按业务域分包（`internal/logic/order`、`internal/logic/user`），同域高内聚、异域通过 service 接口交互；🔴 禁止循环依赖。

**正例**（标准请求流转）：
```go
// api/user/v1/user.go
type InfoReq struct {
    g.Meta `path:"/user/info" method:"get"`
    Id     uint `v:"required" dc:"用户ID"`
}
type InfoRes struct{ Name string }

// internal/service/user.go
type IUser interface { Info(ctx context.Context, id uint) (*entity.Users, error) }

// internal/logic/user/users.go
type Users struct{}
func (u *Users) Info(ctx context.Context, id uint) (*entity.Users, error) { ... }

// internal/controller/user/user.go
func (c *ControllerV1) Info(ctx context.Context, req *v1.InfoReq) (res *v1.InfoRes, err error) {
    user, err := c.users.Info(ctx, req.Id)  // c.users 是 service.IUser
    ...
}
```

**反例**：
```go
// ❌ controller 直连 dao（跨层）
func (c *Ctrl) List(ctx context.Context, req *Req) (Res, error) {
    var list []entity.X
    dao.X.Ctx(ctx).Scan(&list)  // 应经 service/logic
}

// ❌ logic 直接读 HTTP 对象（业务层耦合传输层）
func (l *Logic) Do(ctx context.Context) error {
    r := g.RequestFromCtx(ctx) // 偶尔可用，但更佳做法是参数化传入所需值
    token := r.Header.Get("Authorization")
}
```

## C｜代码生成与规范化工件（gf CLI 保护）

**规则**：`gf gen dao` 生成的 `dao/do/entity` 是**单一真相源**，必须由工具维护，手写扩展走组合。

- [ ] **生成产物受保护**：`model/do/`、`model/entity/`、`dao/internal/` 头部应有生成标记，**禁止手改**；🔴 BLOCKER：任何对这些文件的手动编辑（加字段、改方法）都会在下次 `gf gen dao` 被覆盖。
- [ ] **自定义 DAO 走组合**：在 `dao/`（外层）定义私有结构体嵌入 `*internal.XxxDao`，添加自定义方法；🔴 禁止修改 `dao/internal/` 来加业务方法。
- [ ] **生成规则配置化**：`hack/config.yaml` 的 `gfcli.gen.dao` 统一管理表、链接、前缀、jsonCase、typeMapping 等；🔴 禁止命令行临时参数散落、禁止每人一套生成规则。
- [ ] **`gf gen ctrl` 协同**：依据 `api/` 自动生成 controller 骨架，手写逻辑在生成的方法体内；🔴 禁止手写的 controller 与 api 定义不一致（Req/Res 字段漂移）。
- [ ] **`gf gen service` 协同**：`gf gen service` 仅在采用 `service` 接口 + `logic` 实现的旧分层模式时适用；官方新项目默认 `service/` 直接实现业务，无此命令。本项目采用旧分层，`gf gen service` 依据 `service/` 接口生成 `logic/` 实现骨架与注入注册；🔴 禁止手写 service 接口后不生成 logic 骨架导致注册遗漏、或接口与实现漂移。
- [ ] **DO 对象正确使用**：写入/更新用 `model/do` 结构体（未设字段为 `nil` 自动忽略）；🔴 禁止用 `g.Map`/`map[string]interface{}` 做数据操作（见维度 E）。
- [ ] **列名常量化**：用 `dao.Xxx.Columns()` 引用列名，🔴 禁止 SQL 里硬编码列名字符串（改表结构时无法编译发现）。
- [ ] **版本化与可重现**：`go generate` / Makefile（`make dao`）保证生成可重现；🔴 禁止提交与本地生成不一致的残缺生成代码。
- [ ] **proto 生成**：gRPC 的 `.proto` 放 `manifest/protobuf/`，编译产物入 `api/`；🔴 禁止手改生成代码。

**正例**（两层 DAO 结构）：
```go
// dao/internal/user.go  —— 工具生成，DO NOT EDIT
type UserDao struct{ ... }
func (d *UserDao) Ctx(ctx) *gdb.Model { ... }

// dao/user.go  —— 开发者维护，可修改
type userDao struct{ *internal.UserDao }  // 组合嵌入
var User = new(userDao)
func (d *userDao) GetByEmail(ctx context.Context, email string) (*entity.User, error) {
    var e entity.User
    err := d.Ctx(ctx).Where(d.Columns().Email, email).Scan(&e)
    return &e, err
}
```

**反例**：
```go
// ❌ 直接在生成文件 dao/internal/user.go 里加方法 → 下次生成被覆盖
// ❌ 绕过 DO：dao.User.Ctx(ctx).Data(g.Map{"name": "x"}).Insert()
```

## D｜公共组件与复用（对应前端"公共组件"）

**规则**：跨业务域通用的能力必须抽象为公共组件，集中定义、统一消费（即"后端设计令牌"的工程落地，见 `00-main` §1.3）。

- [ ] **工具函数归集**：`utility/` 或 `internal/pkg/` 放通用工具（加解密、字符串、时间、校验）；🔴 禁止各业务包重复实现相同工具函数（"复制粘贴式复用"）。
- [ ] **中间件复用**：鉴权、CORS、日志、限流、Recovery、幂等等做成可配置中间件，HTTP 层集中在 `internal/middleware/`，认证/加密/错误处理在 `internal/service/middleware/`，按路由组注册；🔴 禁止在每个 handler 里重复写鉴权/日志逻辑。
- [ ] **公共业务逻辑**：跨域共享的业务规则（如金额计算、状态机）抽为 domain service，避免散落。
- [ ] **扩展性好**：公共组件通过 Option/配置/接口注入参数化，新增变体不改内部；🔴 禁止硬编码业务特例进通用组件。
- [ ] **单一职责**：一个组件一类职责，组合满足多变需求（如限流器 + 鉴权器组合）。
- [ ] **可测试性**：公共组件不隐式依赖全局状态，便于 mock。
- [ ] **命名语义**：包名/函数名直观（`utility/jwt`、`middleware/ratelimit`），避免 `common`/`util` 大杂烩。

### E 补充｜代码风格与排版（铁律 #13 落地）

**规则**：Go 工程的可读性来自一致的排版与命名——风格不是审美偏好，是协作契约。

- [ ] **长参数换行**：参数 > 3 个或单行过长时，定义与调用都换行，每参数单占一行，右括号对齐；🔴 禁止一行塞 8+ 参数。
- [ ] **链式调用对齐**：`dao.User.Ctx(ctx).Where(...).Order(...).Scan(...)` 每个核心动作单占一行；🔴 禁止一整条链写在一行。
- [ ] **接收者命名**：统一用结构体首字母小写（`func (s *sUser)`），严禁 `this`/`self`；🔴 禁止同结构体不同方法混用不同接收者名。
- [ ] **Context 首参**：所有 controller/logic/service/自定义函数第一个参数必须是 `ctx context.Context`；🔴 禁止无 ctx 的业务函数。
- [ ] **魔法值消除**：限流配额、超时时间、阈值、状态码必须定义为常量或提取到 `internal/consts/`；🔴 禁止魔法数字/字符串散落在业务逻辑中。
- [ ] **GoDoc 注释**：所有 exported 的结构体、接口、函数、常量必须有 GoDoc 注释（`// FuncName does...`），描述功能与使用场景；🔴 禁止无注释的导出标识符。
- [ ] **错误类型统一**：禁止 `errors.New`/`fmt.Errorf`，统一 `gerror.New`/`gerror.Wrap` + 项目自建 `codes`（`codes.New`/`WithDetail`）；🔴 禁止 controller 里手动 `r.SetError()` 非 `codes.BizError` 类型。
- [ ] **统一响应**：所有 controller 必须调用 `response.Success`/`response.SuccessWithPage`/`response.Json`；🔴 禁止 controller 直接 `r.Response.Write`/`Writeln`。
- [ ] **框架工具一致**：日志统一 `g.Log()`、时间统一 `gtime`、配置统一 `g.Cfg()`、缓存统一 `gcache`/`gres`；🔴 禁止 `fmt.Println`/`time.Now()` 拼字符串/读环境变量绕过配置。

## 扫描信号表（本域可自动检测）

| 信号（正则/AST） | 含义 | 严重度 |
|---|---|---|
| `internal/\{dao,model\}/.*\.go$` 被修改且含手写痕迹 | 生成产物被手改 | 🔴 |
| `g\.Map\{` / `map\[string\]interface` 出现在数据操作 | 绕过 DO 对象 | 🔴 |
| `controller/.*\.go` 内含 `g\.DB\(\)` / `dao\.` | controller 直连数据层 | 🔴 |
| `logic/.*\.go` 内含 `*ghttp\.Request` 参数 | 业务层耦合 HTTP | 🟠 |
| `hack/config\.yaml` 含 `password\|secret\|token` | 工具配置泄露敏感信息 | 🔴 |
| 硬编码 `http://\|localhost:\d+` 在非配置处 | 硬编码连接串 | 🟠 |
| `Columns\(\)\.\w+` 缺失，SQL 里裸列名字符串 | 列名未常量化 | 🟡 |
| `func \(.*this\b\|func \(.*self\b` | 接收者命名不规范 | 🟡 |
| `errors\.New\|fmt\.Errorf` 在非 util 包 | 错误处理绕过 gerror | 🟠 |
| `fmt\.Print\|log\.Print\|time\.Now\(\)` | 未使用框架工具 | 🟡 |
| `r\.Response\.Write\|\.Writeln\(` 在 controller | 响应格式不统一 | 🟠 |
| exported 函数/结构体无 `// ` 注释 | 缺 GoDoc | 🟡 |

## 参考资料

GoFrame 官方：《工程目录设计》《代码分层设计》《项目脚手架》《CLI 工具（gf init / gen dao / gen ctrl）》《Dao/Do/Entity 生成》《Soft Time / 软删除》。

> 本子文档细则与 `00-main` 铁律冲突时，以主文档为准；与官方文档冲突时，以官方最新文档为准。
