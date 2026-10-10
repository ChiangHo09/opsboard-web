# 02-数据访问与业务逻辑（ORM/DO · 事务 · 配置中心）

> **所属**：`00-main` 调度域之一｜**维度**：E ORM 与 DO 对象 / F 事务与数据一致性 / G 版本迁移 / H 配置管理
> **本域铁律摘要**（完整版见 `00-main` §0）：
> - 铁律 #3：数据访问必须走 DO 对象 + ORM，禁止 `g.Map` / SQL 拼接
> - 铁律 #4：可配置项走配置中心，禁止硬编码
> - 铁律 #7：事务优先用闭包 `Transaction(ctx, func)`
> - 铁律 #8：禁止手动设置 `created_at`/`updated_at`/`deleted_at`

### 域级 Pre-Audit Alignment（本域扫描前必做）

加载本子文档后，扫描前先完成以下准备：

1. **通读 `internal/dao/` 外层文件**：确认是否有手写自定义 DAO 方法，标记为手工审查重点。
2. **通读 `internal/model/do/` 与 `internal/model/entity/` 头部注释**：确认是否为 `gf gen dao` 生成（含时间戳和生成命令），有无手改痕迹。
3. **通读 `scripts/sql/schema.sql`**（如存在）：建立表结构基线——字段名、索引、外键、软删除字段，用于后续事务与索引审查。
4. **通读 `manifest/config/config.yaml` 中 `[database]` 段**：确认连接池参数（`maxIdle`、`maxOpen`、`maxLifeTime`；官方键名即 `maxLifeTime` 大写 T，经 GoFrame v2.10.0 `gdb_core_config.go` 的 `json:"maxLifeTime"` 标签核验），本项目 `example.config.yaml` 写法与官方一致，**不得**以「应为小写 t」为由报缺陷。
5. **核对 ROADMAP「待确认」中的事务相关已知问题**：如 `user_sessions` 会话更新（`sid` 失效）的锁等待事故记录、跨表更新死锁风险等。
6. **扫描 `internal/logic/` 中所有事务块**：搜索 `Transaction(` 和 `Begin(`，建立事务清单，逐个标记待审查。
7. **扫描 `utility/crypto.go`**：确认 RSA/AES 密钥是否从配置读取（ ROADMAP 标注的内嵌占位密钥问题），标记为配置硬编码风险。

本域聚焦**数据正确性**——GoFrame 工程最容易出生产事故的环节（SQL 注入、事务遗漏、连接泄漏、配置硬编码）。

## E｜ORM 与 DO 对象（数据访问规范性）

**规则**：所有数据库操作通过 `dao.Xxx.Ctx(ctx)` + `model/do` 结构体，链式 API，参数化查询。

- [ ] **DO 对象优先**：写入/更新用 `model/do` 结构体，未设置的字段为 `nil` 会被 ORM 自动忽略；🔴 BLOCKER：禁止 `g.Map` / `map[string]interface{}` 拼数据（`dao.X.Ctx(ctx).Data(g.Map{...})`）。
- [ ] **参数化查询**：所有条件值通过链式方法传入（`Where(cols.Id, id)`），🔴 BLOCKER：禁止字符串拼接 SQL（`"id="+id`、`fmt.Sprintf` 拼 SQL）——SQL 注入高危。
- [ ] **`ctx` 传递**：每个 DB 调用必须 `dao.Xxx.Ctx(ctx)`；🔴 禁止 `dao.Xxx.Ctx(context.TODO())` 滥用（丢失链路/超时/事务上下文）。事务闭包内的操作必须用闭包传入的 `tx.Ctx(ctx)`。
- [ ] **列名常量化**：用 `dao.Xxx.Columns()` 引用，🔴 禁止裸列名字符串。
- [ ] **结果绑定**：`Scan(&struct)` / `Structs(&slice)` 自动映射；🔴 禁止手写逐字段赋值、禁止 `All()` 后手动转型。空结果用 nil 指针判断（官方最佳实践：`Scan(&out)` 后判 `out == nil`），🔴 禁止预初始化返回对象再判 `sql.ErrNoRows`（默认值干扰 + 增加错误处理复杂度）。
- [ ] **禁止绕过 ORM**：🔴 禁止 `g.DB().Query("SELECT ..." + userInput)`；确需原生 SQL 时用 `g.DB().DoQuery(ctx, sql, args...)` 参数化。
- [ ] **软删除与时间字段自动化**：表含 `created_at`/`updated_at`/`deleted_at` 时，ORM 自动维护；🔴 BLOCKER：禁止手动 `Set("created_at", gtime.Now())`、禁止 `WhereNull("deleted_at")` 手动过滤（框架自动加 `deleted_at IS NULL`）。
- [ ] **删除即软删除**：`Delete()` 自动转为 `UPDATE ... SET deleted_at=NOW()`；🔴 确需物理删除须显式 `Unscoped()` 并有充分理由。
- [ ] **批量/分页**：大批量用分批、`Chunk`；列表必做分页（`Page/Limit`），🔴 禁止 `FindAll` 全表加载。
- [ ] **连接组**：多库用 `g.DB("group")` + 配置组名；🔴 禁止硬编码 DSN。

**正例**：
```go
// 用 DO 对象，未设字段自动忽略
data := do.User{}
if password != "" { data.PasswordHash = hash }
if isAdmin != nil { data.IsAdmin = *isAdmin }
_, err := dao.Users.Ctx(ctx).Where(cols.Id, id).Data(data).Update()

// 条件查询，参数化
var user entity.User
err := dao.Users.Ctx(ctx).Where(cols.Email, email).Scan(&user)

// 显式 NULL
dao.Instances.Ctx(ctx).Where(cols.Id, id).Data(do.Instance{
    IdleSince: gdb.Raw("NULL"),
}).Update()
```

**反例**：
```go
// ❌ g.Map 拼数据
dao.Users.Ctx(ctx).Data(g.Map{"name": name, "age": age}).Insert()
// ❌ 字符串拼接 SQL（注入）
dao.Users.Ctx(ctx).Where("name = '" + name + "'").Scan(&u)
// ❌ 手动时间字段（冗余，框架自动处理）
dao.Users.Ctx(ctx).Data(do.User{Name: "john", CreatedAt: gtime.Now()}).Insert()
// ❌ 手动软删除过滤（冗余）
dao.User.Ctx(ctx).Where(do.User{Status: 1}).WhereNull(cols.DeletedAt).Scan(&list)
```

## F｜事务与数据一致性（ACID 保障）

**规则**：多步写操作必须原子化；**优先使用闭包事务**，自动 Commit/Rollback，杜绝遗漏。

- [ ] **闭包事务优先**：`g.DB().Transaction(ctx, func(ctx, tx) error { ...; return err })`——返回 `nil` 自动 Commit，返回 `err` 自动 Rollback，panic 也自动回滚；🔴 MAJOR：禁止在无充分理由时使用手动 `Begin/Commit/Rollback`（易漏写、连接泄漏）。
- [ ] **事务内只放必要 DB 操作**：参数校验、数据准备、外部 HTTP 调用**放在事务外**；🔴 禁止在事务内调外部服务/耗时操作——长事务持锁、拖垮并发。
- [ ] **事务范围最小化**：只把必须原子的操作放进事务；🔴 禁止把无关读操作裹进事务。
- [ ] **错误处理**：事务闭包内每一步 DB 操作都检查 `err` 并返回以触发回滚；🔴 禁止吞掉闭包内错误。
- [ ] **嵌套事务**：闭包形式天然支持嵌套（基于 ctx 传递 savepoint）；🔴 手动嵌套需正确传递 `tx` 对象，极易出错。
- [ ] **手动事务的正确姿势**（确需时）：`defer` + `recover` 确保 `Rollback`，`err != nil` 时回滚、`recover` 时回滚并重新 panic；🔴 禁止忘记 `defer rollback` 导致连接泄漏。
- [ ] **隔离级别**：按业务选择（默认 `REPEATABLE READ`）；高并发热点账户考虑 `READ COMMITTED`；🔴 禁止无脑最高隔离级别牺牲性能。
- [ ] **分布式事务**：跨服务一致性用消息队列 + 本地消息表 / Saga / TCC；🔴 禁止用单库事务覆盖跨服务场景。
- [ ] **幂等设计**：写接口（支付/下单）具备幂等键，防重试重复扣款。
- [ ] **长事务锁等待**：事务内操作不得持锁跨网络调用；🔴 禁止会话更新（`user_sessions` 的 `sid` 失效/删除）类操作在事务内发起 RPC/HTTP——已知锁等待事故风险。
- [ ] **死锁防护**：跨表更新操作必须保持一致的表访问顺序（A→B 与 B→A 不可交叉）；🔴 禁止循环等待锁。

**正例**（闭包事务）：
```go
err := g.DB().Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
    // 事务【前】的准备（校验/组装）已在外部完成，此处只放 DB 操作
    if _, err := tx.Ctx(ctx).Model("accounts").Where("id", 1).Decrement("balance", 100); err != nil {
        return err // 返回 err → 自动 Rollback
    }
    if _, err := tx.Ctx(ctx).Model("accounts").Where("id", 2).Increment("balance", 100); err != nil {
        return err
    }
    return nil // 自动 Commit
})
```

**反例**：
```go
// ❌ 手动事务漏 defer rollback → 连接泄漏
tx, _ := g.DB().Begin(ctx)
tx.Ctx(ctx).Model("orders").Insert(...)  // 若此处 err 未处理，连接永远不释放

// ❌ 事务内调外部 HTTP → 长事务持锁
g.DB().Transaction(ctx, func(ctx, tx) error {
    tx.Ctx(ctx).Update(...)
    http.Post("https://3rd-party/notify", ...) // 耗时外部调用，绝不该在事务内
    return nil
})
```

## G｜版本对齐与迁移合规

**规则**：Go / GoFrame 版本明确、依赖收敛、废弃 API 不残留。

- [ ] **版本明确**：`go.mod` 中 Go 版本（`go 1.20+`）、`github.com/gogf/gf/v2` 版本明确且锁定；🔴 禁止混用 v1/v2、禁止 `latest` 浮动。
- [ ] **依赖收敛**：`go.sum` 完整；第三方库版本统一；🔴 禁止同一库多版本共存、禁止未使用的依赖（`go mod tidy`）。
- [ ] **废弃 API 清理**：无已移除/废弃的组件用法（如旧版 `gvalid` → `goframe.org.cn` 迁移项）；🔴 禁止依赖已归档的 `gogf/gf` v1 包。
- [ ] **升级路径**：`gf up` 可用，重大版本有迁移方案；🔴 禁止长期停留在 EOL 版本。
- [ ] **CGO 注意**：Oracle 等驱动需 CGO，影响交叉编译；🔴 禁止无说明引入 CGO 依赖。
- [ ] **Go 语言规范**：用 `embed`、`context`、`errors.Is/As` 等现代特性；🔴 禁止 `io/ioutil`（已 deprecated）。

## H｜配置管理（多环境 · 敏感信息 · 后端设计令牌）

**规则**：配置是"后端设计令牌"的第一支柱——**集中定义、按环境覆盖、敏感项走环境变量**。

- [ ] **配置中心化**：所有可变项（端口、DB DSN、Redis、JWT 密钥、第三方 Key、超时、限流阈值）走 `g.Cfg()`（本项目 `manifest/config/config.yaml`）；🔴 BLOCKER：禁止硬编码、禁止散布在各 `.go` 文件里的魔法值。
- [ ] **多环境隔离**：本项目为单一 `config.yaml` + 环境变量覆盖（`GF_MODE=product` 等区分环境，`GF_GCFG_FILE`/`GF_GCFG_PATH` 切换配置文件）；🔴 注意：环境变量覆盖是**整项替换而非嵌套合并**，`prod` 环境若用环境变量覆盖 `pool_size` 等项，未覆盖项保持默认值。
- [ ] **环境激活**：通过 `GF_MODE` 显式区分环境（本项目 config.yaml 头注释约定 `GF_MODE=product jwt_secret=xxx ./opsboard`），或 `GF_GCFG_FILE`/`GF_GCFG_PATH` 切换配置文件；🔴 BLOCKER：禁止未显式声明环境导致生产加载开发配置。
- [ ] **加载优先级链**：命令行 > 环境变量 > 配置文件；🔴 禁止依赖不确定的覆盖顺序。
- [ ] **敏感信息**：DB 密码、JWT Secret、API Key 用环境变量 / 密钥管理服务注入（`genv`、`GF_GCFG_FILE` 切生产配置），**禁止入库明文**；🔴 BLOCKER：`config.yaml` 含明文生产密码、`hack/config.yaml` 提交密钥。
- [ ] **`hack/config.yaml` vs `manifest/config/`**：前者是 gfcli 工具配置（代码生成规则），后者是业务配置——🔴 禁止混用。
- [ ] **配置校验**：启动时校验必填项、格式、取值范围，早失败（fail-fast）；🔴 禁止用到时才发现配置缺失。
- [ ] **动态配置**：热加载场景用 `gcfg` 监听 + 回调；🔴 禁止业务代码缓存配置值导致不生效。
- [ ] **配置即文档**：关键配置项有注释说明含义、默认值、取值范围。

**正例**：
```go
// 读取配置（本项目 YAML + GF_MODE 环境区分 + 环境变量覆盖）
port := g.Cfg().MustGet(ctx, "server.address").String()
dsn  := g.Cfg().MustGet(ctx, "database.default.link").String()
// 环境变量覆盖（生产）：GF_GCFG_FILE=config.prod.yaml ./main
//                      或 GF_MODE=product jwt_secret=xxx ./opsboard
```

**反例**：
```go
// ❌ 硬编码（应进 config.yaml + 环境变量）
const DSN = "root:123456@tcp(127.0.0.1:3306)/prod"
// ❌ 未显式声明环境，生产加载开发配置（本项目须 GF_MODE=product 或 GF_GCFG_FILE 切换）
// ❌ config.yaml 明文密码提交入库
database:
  default:
    link: "mysql:root:ProdPass@tcp(db:3306)/app"
```

## I｜查询性能与资源管理（性能审计专项）

**规则**：数据库查询是后端性能的核心瓶颈，必须系统性防范 N+1、深分页、资源泄漏。

- [ ] **N+1 查询检测**：列表接口内不得循环查子表；🔴 禁止 `for _, item := range list { dao.Xxx.Ctx(ctx).Where("id", item.Id).Scan(&sub) }` 模式——必须用 `WhereIn` 批量查询或 JOIN。
- [ ] **深分页**：offset > 10000 时必须改用游标分页 `WHERE id > last_id`；🔴 禁止深 offset 分页（随 offset 增大扫描行线性增长）。
- [ ] **COUNT 与 SCAN 分离**：列表查询中 COUNT（总数）与 SCAN（数据）不应在同一事务内重复执行同一条件；🟡 无谓的双重查询浪费资源。
- [ ] **索引覆盖**：`WHERE`、`ORDER BY`、`JOIN` 字段必须有索引（对照 `schema.sql`）；🔴 禁止无索引的大表查询。
- [ ] **全表加载**：`FindAll` / `Select().Scan` 无分页必须禁止；🔴 禁止全表加载。
- [ ] **批量操作**：大批量写入/更新必须分批处理；🔴 禁止单次万级 INSERT/UPDATE 拖垮数据库。
- [ ] **资源释放**：`db.Rows`、`file`、`http.Response.Body` 下一行必须有 `defer x.Close()`；🔴 禁止资源泄漏。
- [ ] **连接池配置**：`database.default.maxOpen`（官方键名，建议 25–100，本项目 100）、`maxIdle`（建议 5–25，本项目 10）、`maxLifeTime`（官方键名即大写 T，经 GoFrame v2.10.0 `gdb_core_config.go` 的 `json:"maxLifeTime"` 标签核验，本项目 `example.config.yaml` 写法与官方一致，不得以「应为小写 t」为由报缺陷）必须合理配置；🔴 禁止无限制打开连接。
- [ ] **COUNT/SCAN 复用**：分页查询优先用官方 `ScanAndCount`/`AllAndCount`（一次完成数据 + 总数，避免两套条件重复查询）；🔴 禁止两套不同条件的查询分别做 COUNT 和 SCAN。
- [ ] **关联查询**：有主子表关联时，优先用 `gdb With`（自动关联子表）减少手写 JOIN 与 N+1；🔴 禁止循环内逐条查子表。

## 扫描信号表（本域可自动检测）

| 信号 | 含义 | 严重度 |
|---|---|---|
| `g\.Map\{` / `map\[string\]interface` | 绕过 DO 对象 | 🔴 |
| 字符串拼接进 `Where`/`Query`（`'"\+'`） | SQL 注入风险 | 🔴 |
| `context\.TODO\(\)` 用于 DB 调用 | 丢失链路上下文 | 🟠 |
| `CreatedAt:\s*gtime|\bSet.*created_at` | 手动时间字段 | 🟠 |
| `WhereNull.*[Dd]eleted` | 手动软删除过滤 | 🟡 |
| `g\.DB\(\)\.Begin\(` 无对应 `defer` | 手动事务可能泄漏 | 🟠 |
| `password\|secret\|token.*=.*"[^"]{4,}"` 在 toml/yaml/go | 硬编码敏感信息 | 🔴 |
| 未设 `GF_MODE` / 未显式声明环境 | 环境未显式激活 | 🟠 |
| `for.*range.*\.Scan\|for.*range.*\.Find` | N+1 查询 | 🟠 |
| `\.Offset\(\d{4,}\)` | 深分页 | 🟠 |
| `Rows\|\.Body` 无后续 `defer` | 资源泄漏 | 🟠 |
| 无 `maxOpen`/`maxIdle` 配置 | 连接池未配置 | 🟡 |
| `FindAll\|Select\(\)\.Scan` 无分页 | 全表加载 | 🟠 |

## 参考资料

GoFrame 官方：《ORM 组件 `gdb`》《Transaction 闭包》《Dao/Do/Entity 生成》《软删除与时间维护》《配置管理 `gcfg`》《多环境配置（`GF_MODE`/`GF_GCFG_FILE`/`GF_GCFG_PATH`）》《ScanAndCount/AllAndCount》《`gdb With` 关联查询》《版本升级》。
> 本子文档细则与 `00-main` 铁律冲突时，以主文档为准；与官方文档冲突时，以官方最新文档为准。
