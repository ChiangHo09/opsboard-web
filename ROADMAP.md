# ROADMAP —— OpsBoard 运维看板

> 本文件记录项目真实进度。已完成项必须经过实现并验证；未确认信息标「待确认」，不猜测。

## 当前阶段

- **后端架构与安全规范治理**：已完成 GoFrame v2 官方规范对齐与安全基线加固（密码哈希防泄露、会话管理下沉消除 Controller 直调 DAO、CORS 多域名动态回显、隐式越权收敛、写操作全面 DO 结构体化、移除冗余手动时间注入、业务错误码规范化、可信 IP 防伪造审计）。
- **前端 Angular 21 迁移**：t00 脚手架、t01 基础设施、t02 基础件、t03 共享组件、t04 登录+仪表盘、t05 标准列表页、t06 工单页、t07 设置页（7 Tab）、t08 统计与实验室页、t09 契约比对+性能基线已完成；客户/项目/服务器三模块 Clarity 对齐已完成；设置模块 7 个标签页完成契约对齐与功能补全。下一步执行视觉走查与联调切换收尾。

## 项目结构概览

* 后端：Go + GoFrame（`gogf/v2`，v2.10.0），MySQL，入口 [main.go](main.go)
* 旧前端（参照/归档对象）：Next.js 静态导出（React 19 + MUI），位于 `react-web/`
* 新前端（迁移目标）：Angular 21 + Clarity v18，位于 `web/`
* 构建脚本：`scripts/build/` 下按平台（linux / macos / windows）分类，含 shell 与 PowerShell 版本

## 最近完成

* 2026-10-21 11:47 维护任务模块 6 项缺陷修复（fix-maintenance-task-form-and-search）：① **保存去掉二次确认** -- `maintenance-detail-content.component.ts` 删除 `showConfirm` signal、`onConfirmSave`、`onCancelConfirm`，校验通过的保存逻辑合并进 `onSave` 直接提交；`.html` 移除「确认保存」`clr-modal` 模板，`ClrModalModule` 导入随之移除；② **发布日期默认当天** -- `initData` 改为 `this.publicationTime.set(row.publicationTime || this.formatDateToIso(new Date()))`，且位于 `baseline.set(...)` 之前，新建表单不误判为脏；③ **清除客户后可继续搜索** -- `searchable-combobox.component.ts` 的 `onClear` 末尾调用 `this.inputEl()?.nativeElement.focus()` 重新聚焦，`onFocus` 统一清空 `searchText`（多选再清 `displayText`），消除上次搜索词残留；④ **备份项目多选即时回填** -- 抽出 `syncDisplayText(multiValues?)` 统一计算显示文本，`onSelectItem` 多选分支 emit 后按最新 `next` 立即回填，不再依赖 `dropdownOpen` 为假的 effect 同步，下拉保持展开；⑤ **备份时间范围左对齐** -- `maintenance-detail-content.component.scss` 在既有 `::ng-deep` 区块内新增 `.backup-row clr-date-range-container input { text-align: left !important; }`，覆盖 Clarity 日期指令通过 host binding 写入的内联 `text-align: right`；⑥ **关键字搜索命中备份任务** -- `internal/logic/maintenance/maintenance.go` 的 `params.Keyword` 分支改为括号包裹的 OR 组合 `(maintenance.task_name LIKE ? OR task_id IN (SELECT task_id FROM maintenance_targets mt WHERE mt.target_name LIKE ?))`，`params.Target` 行为保持不变；`maintenance-api.service.ts` 的 `export()` 补齐 `keyword` 查询参数，导出链路复用同一逻辑自动生效。
* 2026-10-14 01:23 前端 Clarity 图标按需注册与首屏异步依赖重构（clarity-icons-and-lazy-chunks-optimization）：① 在 `web/src/app/core/icons/icons.ts` 建立统一且干净的按需图标注册模块，通过 `ClarityIcons.addIcons` 精准注册全站使用的 45 个 Clarity 图标，并在 `app.config.ts` 移除 `loadCoreIconSet` / `loadEssentialIconSet` / `loadTechnologyIconSet` / `loadChartIconSet` 等全量图标集；② 重构 `SelfPasswordDialogComponent` 将 `UserDetailContentComponent` 改为动态 `import()` 异步载入并调用 `createComponent`，切断个人设置详情组件对首屏的静态捆绑；③ 重构 `search-registry.ts` 与 `global-search.service.ts`，将全局搜索业务 API 服务的依赖改为在 `fetch` 执行时通过 `EnvironmentInjector` 按需延迟解析，避免 AppShell 启动时提前实例化所有业务 API；④ 运行 `npm run check`、`npm run test`（56 文件 275 用例全部通过）与 `npm run build` 验证通过。
* 2026-10-13 17:57 首页日历跳转基于日期的筛选修复（calendar-navigate-date-filter）：定位根因为 `BaseListPageComponent` 仅解析了路由中的 `q` 与 `status` 参数，未消费 `startTime` 与 `endTime`，导致日历点击跳转至更新日志或维护任务模块时未带入日期筛选；同时 `maintenance-calendar.component.ts` 单日跳转时 `end` 误算为次日导致范围偏移；在 `base-list-page.component.ts` 补充对 `startTime` 和 `endTime` 的快照读取与路由响应并清理重置逻辑，将日历组件单日跳转传参校准为单日日期；在 `base-list-page.component.spec.ts` 新增首屏带日期与动态变更用例并通过。
* 2026-10-13 17:18 更新日志导出发布时间格式优化（changelog-export-date-format）：定位并修改 `internal/logic/excel/excel.go` 中的 `ExportChangelogs` 方法，将发布时间列由 `row.UpdateTime.String()`（带时分秒）优化为 `row.UpdateTime.Format("Y-m-d")`（仅保留日期），为空时写入空字符串，并将列宽调整为适配日期的 `15`；新增 `internal/logic/excel/excel_test.go` 单测验证生成的 Excel 表头与发布时间列格式（`^\d{4}-\d{2}-\d{2}$`），所有用例测试通过。
* 2026-10-13 16:51 富文本组件工具栏图标显示修复（fix-rich-text-editor-icons）：定位根因为 `editor-toolbar.component.ts` 误导入了已废弃且仅包含空指令的 `ClrIconModule`，导致 `<cds-icon>` 无法实例化为具有矢量 SVG 渲染逻辑的独立组件；核对全部 11 个工具栏图标（`minus`、`plus`、`bold`、`italic`、`strikethrough`、`code`、`bullet-list`、`number-list`、`block-quote`、`undo`、`redo`）在 `app.config.ts` 中的加载集（`loadEssentialIconSet` / `loadTechnologyIconSet` 及按需注册的 `TextEditIconSet` 图标）均已完整注册；将 `editor-toolbar.component.ts` 修改为直接导入独立组件 `ClrIcon`；在 `rich-text-editor.component.spec.ts` 补充 shadowRoot 内部图标渲染断言并验证通过。
* 2026-10-13 14:28 富文本工具栏 Clarity 紧凑样式与字号规范调整：`app.config.ts` 按需注册 6 个 TextEdit 图标（`bold`、`italic`、`strikethrough`、`bullet-list`、`number-list`、`block-quote`）；`editor-toolbar.component.ts` 将手写字符按钮全部替换为 24px 高的 Clarity 紧凑图标按钮（`<cds-icon size="14">`），字号选择器移除全部中文提示仅保留 `px`（`12px`~`32px`），默认字号与 `unsetFontSize` 基准统一改为 `14px`；`rich-text-editor.component.ts` 中 `.ProseMirror` 字号由 `0.9rem` 调小为 `var(--app-p0-font-size, 0.875rem)`（`14px`）；`rich-text-editor.component.spec.ts` 新增工具栏断言用例。
* 2026-10-13 13:52 待办事项列表行操作完成/挂起按钮图标对齐：`todos-page.component.ts` 中 `actionsTpl` 的状态切换按钮图标由 `undo` / `check` 统一改为 `minus-circle` / `success-standard`（文案对齐为「取消完成」/「标记为完成」），与更新日志、维护任务模块保持一致；`todos-page.component.spec.ts` 新增图标 shape 断言用例。
* 2026-10-13 13:48 省市区级联选择器下边框被裁切与清除按钮对齐修复（region-cascader-input-border）：定位根因为 Clarity 的 `.clr-input-group` 1px 下边框（bottom 101.98px）超出 `.clr-input-wrapper`（24px，bottom 100.98px），被各详情页外包折叠容器（`.region-collapse-wrapper` / `.cascader-collapse-wrapper`，`overflow: hidden`）在底边整条裁切；`region-cascader.component.ts` 移除此前在 `.clr-input` 上误加的双层边框，改为在 `.region-cascader` 内预留 `padding-bottom: 2px` 并补 `.clr-input-group:has(input:disabled)` 禁用态边框色；三个清除按钮统一改为 `<cds-icon shape="times" size="16">` + `right: 6px; bottom: 2px; padding: 2px; display: flex` + `(mousedown)`，与 `SearchableComboboxComponent` 完全对齐；新增 `region-cascader.component.spec.ts` 3 用例。
* 2026-10-13 09:55 更新日志新建表单默认值（changelog-new-form-defaults）：`changelog-detail-content.component.ts` 新建分支默认更新类型为字典 `changelog_type` 中 label「功能优化」、状态为 `task_status` 中「挂起」、发布时间为当天 `yyyy-MM-dd`；默认值经 `SysCodeApiService.getByType` 查询按 label 匹配、不硬编码编码值，字典无匹配回退首项；`source` computed 补 `?? null` 修正 `??` 链路，避免 effect 反复重跑清空字段；新增 `changelog-detail-content.component.spec.ts` 4 用例。
* 2026-10-10 17:22 维护任务图标加载修复：性能优化移除 `loadSocialIconSet()` 后，`tasks` 图标（属 SocialIconSet）未注册，导致导航栏与运维日历图标空白；`app.config.ts` 改为单独 `ClarityIcons.addIcons(tasksIcon)` 按需注册，不恢复整个 Social 集合。
* 2026-10-10 17:08 全栈性能专项治理落地（apply-performance-optimizations）：① **后端 ORM 索引与子查询优化**：`internal/logic/maintenance/maintenance.go` 移除 `created_at` 上的 `DATE(...)` 包装改用边界时间字符串比较以命中 B-Tree 索引；分页列表消除 3 重多层相关子查询与 GROUP_CONCAT，重构为两阶段单批次 `WhereIn` 目标及地域内存映射组装；② **后端会话验证缓存加速**：`internal/logic/auth/auth.go` 引入 `gcache` 建立 1 分钟短周期缓存，并在 `RevokeSession` 时同步主动驱逐；③ **前端资产与模板控制流现代化**：`app.config.ts` 移除冗余的 Social/Media 全量图标集；`editor-toolbar.component.ts` 的 `*ngFor` 迁移至 `@for (s of FONT_SIZES; track s.value)`。
* 2026-10-10 16:42 GoFrame 后端安全与规范基线加固：① **密码防泄露**：`api/user/v1/user.go` 新增脱敏 DTO `UserItem`，`entity.Users.Password` 追加 `json:"-"`，杜绝用户接口下发 Argon2id 哈希；② **架构分层收敛**：`service.IAuth` 抽象 `ValidateSession` / `RevokeSession`，`auth_controller.go` 移除 `internal/dao` 导入；③ **安全配置与中间件收敛**：注销废弃的 `EncryptionMiddleware` 并清理 `utility/crypto.go` 硬编码私钥，保留超级密码功能；④ **CORS 与权限治理**：`internal/cmd/server.go` 支持多域名白名单并动态回显单一 Origin；`ImplicitPermissionMap` 移除 `"settings:dev"` 隐式越权；⑤ **ORM 规范化**：`permission`、`changelog`、`maintenance` 禁用 `g.Map` 全部改用 `do.Xxx`，移除 `user.go` / `audit.go` 等文件中手动注入的 `CreatedAt` / `UpdatedAt`；⑥ **错误与审计**：角色业务错误规范为 `codes.WithDetail`，`error_handler.go` 抓取真实 `gerror.Stack(err)`，操作/登录日志收敛调用 `middleware.ClientIP(r)`。
* 2026-10-10 16:30 GoFrame 后端审查 prompt 官方规范校准（`prompts/goframe-review/`）：查验 GoFrame v2.10.0 核心代码（`gdb_core_config.go`），证实连接池官方键名即为 `maxLifeTime`（大写 T），纠正 00-main、02、04 文档中将该键名误判为拼写错误的描述，消除假阳性误报。
* 2026-10-09 17:05 核心页面补测（批次 5.2 第 2 优先级）：新增 `dashboard-page.component.spec.ts`（统计加载/欢迎语/权限按钮渲染）与 `todos-page.component.spec.ts`（数据源绑定与 toggleStatus 状态切换）。
* 2026-10-09 16:20 维护日历服务端按日聚合（批次 1.3 / DIM-J-01）：后端新增 `GET /api/maintenance/stats` 与 `GET /api/changelogs/stats` 按日聚合接口，前端 `maintenance-calendar.component.ts` 移除全量拉取与本地 Map 聚合，直接消费服务端聚合数据。
* 2026-10-09 15:58 会话清理防护与重新认证安全加固（批次 1.2）：`auth.service.spec.ts` 补齐登出存储清理单测，`session-expired-overlay.component.ts` 规范化使用 `STORAGE_KEYS` 并在重认证后恢复权限缓存。
* 2026-10-09 15:52 移动端响应式统一与 BaseListPage 适配（批次 4.3）：新增 `responsive.service.ts`（基于 matchMedia signal），在 `BaseListPageComponent` 衍生 `effectiveIsMobile`，解决窄屏下详情弹窗未触发适配的问题。
* 2026-10-09 15:45 全量 API 服务层 firstValueFrom 迁移与架构决策固化（批次 2.3 + 批次 0）：将剩余 9 个 API 服务的 `new Promise` 订阅反模式彻底重构为 `firstValueFrom`，消除订阅泄漏；固化纯 light 主题与 token 引用策略。
* 2026-10-09 15:25 ROADMAP.md 全量乱码修复（repair-roadmap-mojibake）：清理历次改写残留的 `U+FFFD` 乱码与二进制碎片，恢复清晰历史记录。
* 2026-10-09 14:15 前端审计修复第二轮与收尾扩展：搜索表单抽离 `SEARCH_FORM_STYLES` 共享常量；Todos/Projects 迁 `firstValueFrom`；`NotificationService` 引入自增序列 `id` 唯一键；补充 5 个 spec 38 个用例；引入 axe-core 进行无障碍治理。
* 2026-10-09 13:04 前端审计首轮修复：清理页面路由 query 订阅泄漏；5 个 search-form 补字典加载异常捕获；`dot-background` 与日历 action 颜色令牌化；响应式 `@media` 集中；ClarityModule 与 any 类型清理；dashboard 引入 `@defer` 占位分块。
* 2026-09-28 23:33 多标签页会话与 Token 刷新治理：`idle-timeout.service.ts` 使用 `localStorage` 进行跨标签页状态同步；`auth.service.ts` 纯前端安全锁定；后端引入 `user_sessions` 表实现细粒度会话撤销控制。
* 2026-09-28 22:12 代码表排序列空值修复与错误日志 BETA 标签：`strip-html.ts` 修复非 string 管道过滤误清空；`settings-page.component.ts` 增加错误日志 Clarity BETA badge。
* 2026-09-28 21:28 概览页 ResizeObserver 循环报错修复：`stats-overview.component.ts` 字号写入推迟至 `requestAnimationFrame`，消除循环通知报错。
* 2026-09-28 21:23 概览页页头对齐列表页公共范式：页头结构采用 `.page-header` + `PageHeaderActionsComponent`，样式与间距与 `BaseListPageComponent` 对齐。
* 2026-09-28 20:47 概览页统计指标重构：统计卡片对齐为三项未完成指标（更新任务、维护任务、待办事项），接入 `cds-icon`，支持点击携带状态过滤跳转。
* 2026-09-28 19:01 角色停用账号登录拒绝：`Login`/`Reauth` 增加 `HasEnabledRole` 校验，角色停用时拦截登录并返回明确提示与审计记录。
* 2026-09-28 16:58 行操作刷新契约固化：`DataTableComponent` 导出 `RowActionContext.mutate`，统一行操作成功刷新与失败提示行为。
* 2026-09-28 15:19 消除数据网格整体刷新：引入 `mergeRowsById`，`BaseListPageComponent` 区分静默加载，消除行操作整表闪烁。
* 2026-09-28 13:51 搜索草稿隔离与并发请求时序控制：搜索参数区分生效值与草稿；`loadData` 引入单调递增 `loadToken` 解决请求竞态。
* 2026-09-28 09:34 登录账号长度限制调整：前后端统一登录账号长度校验与文案为 3-20 位。

## 进行中

* 全局搜索（header 统一检索入口）全链路落地：后端 7 模块 list 接口支持统一 `keyword` 模糊查询，前端搜索面板支持快捷键激活、模块分组与直达跳转。待联调环境最终端到端核验。
* 数据网格分页按钮常驻显示优化：`DataTableComponent` 隐藏内置分页按钮并提供常驻首末页切换控件，到达边界呈 disabled 状态。
* 跨平台构建脚本 Windows PowerShell 兼容：`.ps1` 脚本补充 UTF-8 BOM，解决旧版本解析问题。

## 待确认事项

* 生产环境 MySQL 是否可通过内网/隧道收敛暴露面（目前直接映射公网端口）。
* 生产构建在 Windows 7 现场低版本浏览器（Chrome ≤109）上的 ES 兼容性基线。
* 全局搜索端到端完整链路联调走查。

## 最近验证

* 2026-10-21 11:47 维护任务模块 6 项缺陷修复验证。**验证对象**=前端 `maintenance-detail-content.component.ts/.html/.scss`、`searchable-combobox.component.ts`、`maintenance-api.service.ts`，后端 `internal/logic/maintenance/maintenance.go`。**方式**=① `npx ng test --watch=false` 56 个测试文件 281 用例全部通过（新增 5 用例：新建默认当天、编辑保留原值、保存校验通过后直提、多选点击后立即回填、清除后聚焦可继续搜索）；② `npm run check` 0 errors / 52 warnings（均为既有 complexity 与行长告警），token 校验 `PASS: 112 个 var() 自定义属性引用全部有定义`；③ `npx ng build` 成功（initial total 2.75 MB，transfer 556.84 kB）；④ 后端 `go build ./...`、`go vet ./...` exit=0，`go test ./...` 全量通过（含新增 `internal/logic/maintenance/maintenance_search_test.go`：关键字命中任务名称、命中目标名称、`Target` 仍只匹配目标名称 3 个子用例全部 PASS）；⑤ 真实数据库验证沿用关键字检索结论：`keyword=备份` total=38、`keyword=天津市公务员工资管理系统` total=11、`keyword=备份` + `status=挂起` total=10、`target=备份` total=0，生成 SQL 括号层级正确。**结果**=全部通过。
* 2026-10-13 14:28 富文本工具栏 Clarity 紧凑样式与字号调整验证。**验证对象**=`app.config.ts`、`editor-toolbar.component.ts`、`rich-text-editor.component.ts` 及 `rich-text-editor.component.spec.ts`。**方式**=① `npx ng test --watch=false` 56 个测试套件 272/272 全绿；② `ng build` 成功；③ `npx eslint` 0 errors，`node scripts/check-tokens.mjs` 112 个 token 引用全部通过。**结果**=全部通过。
* 2026-10-13 13:52 待办事项行操作完成/挂起图标对齐验证。**验证对象**=`todos-page.component.ts` 与 `todos-page.component.spec.ts`。**方式**=① `npx ng test --watch=false --include="src/app/features/todos/todos-page.component.spec.ts"` 3/3 通过；② `ng build` 成功；③ `npx eslint` 0 errors。**结果**=通过。
* 2026-10-13 13:48 省市区级联选择器下边框与清除按钮修复验证。**验证对象**=`region-cascader.component.ts` 与 `region-cascader.component.spec.ts`。**方式**=① 浏览器实测维护任务、项目、客户、更新日志详情页：外包容器 `bottom = 415.66px > .clr-input-group bottom = 414.16px`，1px 下边框完整露出，`.clr-input` 自身 `borderBottom = 0px none` 无双线，禁用态市/区县边框为 `rgb(174, 184, 188)`；② `npx ng test --watch=false` 全量 56 个测试套件 270/270 全绿；③ `ng build` 與 `npm run check`（ESLint 0 errors、Stylelint 通过、112 design tokens 校验 PASS）全部通过。**结果**=全部通过。
* 2026-10-13 09:55 更新日志新建表单默认值验证。**验证对象**=`changelog-detail-content.component.ts` 新建默认值（更新类型/状态字典匹配、发布时间当天）与 `changelog-detail-content.component.spec.ts`。**方式**=① `npm test -- --watch=false` 55 个测试套件 267/267 全绿（含新增 4 用例：字典匹配默认值、无匹配回退首项、编辑回填不覆盖、默认值计入脏检查基线）；② `npm run build` 成功；③ `npx eslint "src/app/features/changelog/**/*.ts"` 0 errors（7 warnings 均为既有 complexity 类）。**结果**=全部通过。
* 2026-10-10 17:08 全栈性能专项治理验证。**验证对象**=维保列表子查询消除与范围索引匹配、会话验证 gcache 缓存加速与主动失效、前端 Clarity 图标集精简、富文本工具栏新控制流。**方式**=① 后端 `go build ./...` 与 `go vet ./...` exit=0；② 后端 `go test ./...` 100% 通过（maintenance, permission, security, server, user, middleware, utility）；③ 前端 `npm run build` 成功（initial transfer size 降至 556kB）；④ `npm run check`（ESLint 0 errors，Stylelint 通过，111 design tokens 校验全部通过）；⑤ 前端 `ng test` 54 个测试套件 263/263 全绿。**结果**=全部通过。
* 2026-10-10 17:22 维护任务图标修复验证。**验证对象**=导航栏与运维日历 `tasks` 图标注册。**方式**=① 定位根因：`tasks` 属 `socialCollectionIcons`，移除 `loadSocialIconSet()` 后未注册；② `ng build` exit=0。**结果**=构建通过，图标 shape 已在应用初始化注册。
* 2026-10-10 16:42 GoFrame 后端安全与规范基线加固验证。**验证对象**=用户密码防泄露 DTO、`ValidateSession`/`RevokeSession`、CORS 多域名回显、权限隐式映射收敛、写操作 DO 改造、时间字段清理、错误码与 IP 防伪造。**方式**=① `go build ./...` exit=0；② `go vet ./...` exit=0；③ `go test ./...` 全量单元测试 100% 通过（codes, maintenance, permission, security, server, user, middleware, response, utility）；④ 静态 grep 检查 `internal/controller/` 下零 `dao` 导入；⑤ 检查 `api/user/v1/user.go` 确认 `UserItem` 响应无 password 字段，`entity.Users.Password` 带 `json:"-"`；⑥ 检查 logic 文件确认无写库 `g.Map`。**结果**=全部通过。
* 2026-10-10 16:30 GoFrame 后端审查 prompt 规范纠偏核验。**验证对象**=`prompts/goframe-review/` 中连接池配置键。**方式**=查验 GoFrame v2.10.0 `gdb_core_config.go` 源码标签确认 `maxLifeTime`（大写 T）为官方键名，更新 00-main、02、04 文档。**结果**=文档校准完成，假阳性已消除。
* 2026-10-09 17:05 核心页面补测验证（批次 5.2 第 2 优先级：dashboard-page + todos-page）。**验证对象**=DashboardPage 统计加载/欢迎语/权限按钮渲染、TodosPage 数据源绑定与 toggleStatus 状态切换。**方式**=① `npx tsc -p tsconfig.spec.json --noEmit` exit=0；② 定向 `npx eslint` 两 spec 0 errors。**结果**=通过。
* 2026-10-09 16:20 维护日历服务端按日聚合验证（后端 8 文件 + 前端 1 文件 + 1 新增测试）。**验证对象**=`GET /api/maintenance/stats` 与 `GET /api/changelogs/stats` 聚合接口、日历组件消费与操作日志映射。**方式**=① `go build ./...` 成功；② `go vet` 通过；③ `go test ./internal/logic/maintenance/ -run TestStatsByDay` 通过；④ 前端 `npx tsc -p tsconfig.app.json --noEmit` exit=0；⑤ `npx eslint` 0 errors / 49 warnings；⑥ `node web/scripts/check-tokens.mjs` PASS 111 refs。**结果**=全部通过。
* 2026-10-09 15:58 会话清理防护与重新认证安全加固验证。**验证对象**=全量 Storage 键值清除、ReauthResponse 类型与 permissions 回写。**方式**=① `npx tsc -p tsconfig.app.json --noEmit` exit=0；② `npx eslint` 0 errors / 49 warnings；③ `node web/scripts/check-tokens.mjs` PASS 111 refs。**结果**=全部通过。
* 2026-10-09 15:52 移动端响应式统一与 BaseListPage 适配验证。**验证对象**=基于 matchMedia 的全局响应式服务与列表页移动端行为。**方式**=① `npx tsc -p tsconfig.app.json --noEmit` exit=0；② `npx eslint` 0 errors。**结果**=全部通过。
* 2026-10-09 15:45 全量 API 服务层 firstValueFrom 迁移与架构决策验证。**验证对象**=9 个 API 服务的 `firstValueFrom` 单向 Promise 流改造；全工程 token 引用与 ESLint 规范。**方式**=① `npx tsc -p tsconfig.app.json --noEmit` exit=0；② `npx eslint "src/**/*.ts"` 0 errors / 49 warnings；③ `node web/scripts/check-tokens.mjs` PASS 111 refs；④ 全量 grep 确认无非法订阅反模式。**结果**=全部通过。
* 2026-10-09 14:15 前端审计修复收尾与扩展验证。**验证对象**=`SEARCH_FORM_STYLES` 样式收敛、Todos/Projects 的 `firstValueFrom` 异步流重构、NotificationService 自增 `id` 机制。**方式**=① `npx tsc -p tsconfig.app.json --noEmit` exit=0；② `npx eslint` 0 errors / 49 warnings；③ `npx ng test` 51 文件 256/256 全绿；④ `npm run build` 成功；⑤ `node scripts/check-tokens.mjs` PASS 111 refs。**结果**=全部通过。
* 2026-10-09 13:22 前端审计修复第二轮验证。**验证对象**=5 个新 spec（38 用例）、axe 扫描集 8 组件、两处 aria 修复、zoneless 预研结论。**方式**=① `npx tsc -p tsconfig.app.json --noEmit` exit=0；② `npx eslint` 0 errors；③ `npx ng test` 51 文件 256/256 全绿；④ `npm run build` 通过；⑤ `node scripts/check-tokens.mjs` PASS 111 refs；⑥ zoneless 判定证据核实；⑦ axe 扫描 8 组件 0 违规。**结果**=全部通过。
* 2026-10-09 13:04 前端审计首轮修复验证。**验证对象**=修复计划批次 1.4/2/3.3/3.5/4.2/5.1/6.1/6.2 全部改动。**方式**=① `npx tsc -p tsconfig.app.json --noEmit` exit=0；② `npx eslint` 0 errors；③ `npx ng test` 46 文件 218/218 全绿；④ `npm run build` 通过；⑤ `node scripts/check-tokens.mjs` PASS 111 refs；⑥ dist chunk 拆分核验。**结果**=全部通过。
* 2026-10-09 11:18 GoFrame 后端审计 prompt v3 校准验证。**验证对象**=prompt 规则与项目实际代码及 GoFrame 官方文档一致性。**方式**=逐文件对照工程实际实现（codes、response、jwt、rate_limit、config）与官方源码；全量 grep 检查清除已失效表述。**结果**=全部通过。
* 2026-09-28 23:33 Token 刷新失败与踢出登录修复验证。**验证对象**=`idle-timeout.service.ts`、`auth.service.ts`、`user_sessions` 细粒度吊销。**方式**=前后端编译及全部单元测试通过。**结果**=通过。
* 2026-09-28 16:58 行操作刷新契约固化验证。**验证对象**=`RowActionContext.mutate` 契约及一致性。**方式**=`ng test` 定向 9/9 通过，`npm run build` 成功，eslint 0 errors。**结果**=通过。
* 2026-09-28 16:24 维保记录状态切换自动更新验证。**验证对象**=状态切换成功自动更新与 toast 提示。**方式**=`ng test` 3/3 通过，`npm run build` 成功。**结果**=通过。
* 2026-09-28 15:19 消除数据网格整体刷新验证。**验证对象**=行合并语义、静默加载与 tab 表格常驻。**方式**=`ng test` 定向 22/22 通过，`npm run build` 成功。**结果**=通过。
* 2026-09-28 15:07 消除数据网格整体刷新 Task 1/2 验证。**验证对象**=`row-merge.ts` 及单测。**方式**=`ng test` 22/22 通过，eslint 0 errors。**结果**=通过。
* 2026-09-28 14:40 数据网格按行差异化刷新与 trackBy 验证。**验证对象**=`mergeRows` 与 `trackByRowId`。**方式**=`ng test` 15/15 通过，`npm run build` 成功。**结果**=通过。
* 2026-09-28 09:34 登录账号长度 3-20 位调整验证。**验证对象**=前后端 username 校验规则。**方式**=`go build` 与前端 `tsc` / eslint 通过。**结果**=通过。
* 2026-09-27 23:17 用户管理删除行操作与密码修改能力验证。**验证对象**=密码修改原密码校验与用户删除操作。**方式**=真实 DB 临时验证 8/8 通过，`go build` 与前端测试通过。**结果**=通过。
* 2026-09-27 21:00 搜索入口快捷键提示验证。**验证对象**=平台修饰键（Command/Ctrl）动态识别与样式。**方式**=`ng test` 5/5 通过，产物核验。**结果**=通过。
