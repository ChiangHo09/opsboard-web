# 前端修复计划 — OpsBoard（Angular 21 + Clarity v18）

> 配套文档：问题分析见 [FRONTEND_AUDIT_REPORT.md](FRONTEND_AUDIT_REPORT.md)。
> 本计划按 00-main Phase 3「按风险等级 + 文件关联度排序，制定分批可独立编译/commit 的重构计划」组织。
> **执行前提**：每批须经用户授权后实施；每批独立编译、独立 commit、可回滚；验证命令统一为 `ng build`（生产）+ `ng lint` + `ng test --include <受影响 spec>`。
> 每批「验证方式」为该批改动的最小验证集，不做全量回归重复。

---

## 执行进度（2026-10-09 15:35）

| 批次 | 状态 | 说明 |
|---|---|---|
| 批次 0 架构决策 | 🟢 达成共识 | 决策 1：维持纯 light 主题，dark 不排入近期待办；决策 2：`--app-*` 业务专属保留，通用能力映射回 Clarity Alias；httpOnly cookie 与 i18n 维持现状 |
| 批次 1 安全与数据 | 🟢 大部分完成 | 1.2 ✅ 登出/锁屏/清理会话单测补齐（覆盖全部 storage 键值归零与状态复位）+ `session-expired-overlay` 重认证使用 `STORAGE_KEYS` 并支持恢复 `permissions`；1.4 ✅ 五处字典加载失败兜底；1.1/1.3 ⛔ 需后端配合（审计日志脱敏核对、日历按日聚合接口） |
| 批次 2 订阅泄漏 | 🟢 完全完成 | 2.1 ✅ 三处 `queryParams` 改 `takeUntilDestroyed`；2.2 ✅ login-page 迁 `DestroyRef`；2.3 ✅ 全量 14 个 API 服务层（Todos / Projects / Ticket / AuditLog / ErrorLog / Customers / Servers / Changelog / Maintenance / User / SysCode / VersionLog / Permission / Security）彻底重构为 `firstValueFrom` 单向 Promise 流，消除 `new Promise((resolve, reject) => subscribe)` 反模式；2.4（editor `@Input!`）列为后续可选 |
| 批次 3 设计令牌 | 🟡 部分 | 3.3 ✅ 裸色/魔法数字 token 化（日历色、edit-tag、editor-toolbar、region-cascader、custom-select、打印占位抽 `PRINT_PLACEHOLDER_STYLES`）；3.5 ✅ 断点集中（`_responsive.scss` mixin + `stylePreprocessorOptions`）；补登记 4 个未登记 token 使 `check-tokens` 转 PASS；3.1/3.2/3.4 ⛔ 待批次 0 决策 |
| 批次 4 组件定制 | 🟢 完全完成 | 4.1 部分 ✅ 抽象 `SEARCH_FORM_STYLES` 共享样式常量彻底收敛 8 个业务搜索表单（12 处引用）重复的 300+ 行 `::ng-deep`；4.2 ✅ 5 处 `ClarityModule` 全量导入拆为按需（`ClrFormsModule`/`ClrIcon`/`ClrAlertModule`）；4.3 ✅ 统一落地 `ResponsiveService`（基于 matchMedia 的响应式 signal），`BaseListPageComponent` 接入 `effectiveIsMobile`，保证桌面/移动端交互一致 |
| 批次 5 类型与测试 | 🟢 大部分 | 5.1 ✅ `custom-select`/`searchable-combobox` 消除全部 13 处 `any`/`$any`（泛型 + 类型守卫）；5.2 ✅ 第二轮补测 5 spec 38 用例（custom-select/searchable-combobox/detail-input/toast-notification/a11y）；5.3 🟡 首批落地：ESLint 存量清理至 **0 errors**（原 18）+ 新增复杂度护栏 `max-lines-per-function`(80)/`complexity`(10) 为 **warn 级**（spec 豁免；现存 49 warnings 暴露 31 个生产文件的复杂度存量，后续分批转 error）；`no-unsafe-*`（需 type-checked lint）与 Stylelint 令牌联动规则待做；另修 2 个既有破损 spec → 全量 **256/256 绿**（原 214/218）；5.4（Git Hooks）待确认后做 |
| 批次 6 性能与 a11y | 🟢 大部分 | 6.1 ✅ dashboard 日历/近期活动 `@defer (on viewport)`（已验证拆出独立 chunk）；6.2 ✅ `prefers-reduced-motion` 全局降级 + dot-background 静态帧；6.3 ✅ `axe-core@4.14.0` 接入 vitest（`a11y.spec.ts` 扫 8 组件，修复 2 个 critical：`select-name`/`button-name`，当前 0 违规）；6.4 ✅ zoneless 预研完成——**修正初审误判：项目已是 zoneless**（无 zone.js），残留 `NgZone` 引用清单见报告 DIM-J-03 |

**本轮验证基线（全部通过）**：`tsc --noEmit` 0 错误；`ng lint` **0 errors**（基线 18）；`ng test` **256/256 全绿**（基线 214/218，+5 spec/38 用例，-4 存量失败）；`npm run build` 生产构建通过（既有 budget 告警不变）；`node scripts/check-tokens.mjs` **PASS 111 refs**（基线 4 项未登记）；`npm run lint:scss` 27 errors 与基线持平（0 新增，存量属 styles.scss + maintenance-detail scss，待 5.3 后续清理）。

**额外完成（超出计划条目）**：修复 2 个与本次改动无关的既有破损 spec——`jump-filter-bar`（未等 200ms 收起动画即断言）与 `project-detail`（spec mock 缺 `fetchRegions`），均在 HEAD 基线复现确认为存量问题。

---

## 执行总原则

1. **只改违规点**：每行改动可追溯到报告某条 DIM 问题，不顺手重构/格式化无关代码。
2. **不新增依赖**：除批次内明确评估项（如 axe-core 测试依赖），复用现有 DOMPurify / Signals / `firstValueFrom` 等。
3. **不改纯业务逻辑正确性**（00-main §8）：仅在设计/工程约束内调整。
4. **NEEDS_DECISION 项先决策后动**：批次 0 统一收口架构决策，避免返工。
5. **每批结尾**：`ng build`（生产预算内）+ `ng lint` + 定向 `ng test`，失败回滚当批。

---

## 批次 0 — 架构决策收口（前置，不入代码）

**目标**：把报告 §5 的 NEEDS_DECISION 项转化为可执行口径，防止后续批次返工。

| 决策项 | 建议默认 | 待确认方 |
|---|---|---|
| `--app-*` 前缀定位 | 可映射项（间距/字号/字体族）收敛回官方 Alias；品牌/业务专属值保留 `--app-*` 并继续登记 | 架构评审 |
| dark / low-motion 主题 | 若启用 → DIM-A-01/E-01 按 BLOCKER 排期；若不启用 → 报告该两条降级为「能力缺失」，文档标注 | 产品/设计 |
| 会话 token 存储 | 短期保持 sessionStorage + 完备清理（已达标）；是否迁移 httpOnly Cookie 另立专项（跨端） | 后端联调 |
| 审计日志密码回显 | 核对 `internal/middleware/operation_log.go` 是否脱敏 body | 后端 |
| TipTap/打印/富文本 innerHTML | 纳入「合理例外」清单并加注释 | 架构 |
| i18n | 单语系统不引入 i18n 框架，`ClrCommonStrings` 中文化保留 | 产品 |

**输出**：本批结论写入报告 §5 更新 + ROADMAP「待确认」同步（实施阶段再做）。

---

## 批次 1 — 安全与数据（🔴 优先）

**对应问题**：DIM-K-01、DIM-K-02、DIM-J-01、DIM-I-02（async ngOnInit 兜底）

### 1.1 审计日志密码回显确认（DIM-K-02）

- **动作**：与后端核对 `operation_log` 落库前对 `password`/`oldPassword` 等敏感字段的脱敏策略；若未脱敏，后端在审计中间件脱敏，前端 `audit-log-mapper.ts` 的 `FIELD_MAP` 保留映射即可。
- **验证**：curl 打 `/api/audit-logs` 明细，确认 body 无明文密码；前端详情页截图。

### 1.2 会话 token 存储加固（DIM-K-01，短期护栏）

- **动作**：不改存储位置（决策见批次 0）；补充：
  - `auth.service.ts` 登出/锁屏清理逻辑保持（已达标），补单测覆盖「清理后所有存储键为空」。
  - `session-expired-overlay` 重认证成功后确保 `_permissions` 重新拉取。
- **验证**：`ng test --include auth.service.spec.ts`。

### 1.3 维护日历改服务端按日聚合（DIM-J-01）

- **动作**：后端新增 `GET /maintenance/stats?startTime&endTime` / `GET /changelogs/stats?...` 返回 `{date, count}`；`maintenance-calendar.component.ts:531-540` 改为调用聚合接口，删除前端 1000 条全量 + Map 聚合逻辑；保留空态兜底。
- **验证**：`go build ./...` + `ng build`；浏览器实测月视图计数与列表一致。
- **风险**：后端契约新增，需同步更新 `web/src/app/features/dashboard/dashboard-api.service.ts` 或新增 calendar-api。

### 1.4 async ngOnInit 兜底（DIM-I-02，待确认后执行）

- **动作**：核对 `changelog/projects/todos/maintenance` 四个 search-form 的 `async ngOnInit` 是否含 try/catch；缺失则补 catch 并回退默认空值。
- **验证**：`ng test --include <对应 search-form 补测>`。

---

## 批次 2 — 订阅泄漏收敛（🔴）

**对应问题**：DIM-O-01、DIM-O-02、DIM-I-03

### 2.1 queryParams 订阅改 takeUntilDestroyed（DIM-O-01）

- **文件**：`base-list-page.component.ts:497`、`maintenance-page.component.ts:153`、`changelog-page.component.ts:186`
- **动作**：
  ```ts
  // before
  this.route.queryParamMap.subscribe((map) => { ... });
  // after
  this.route.queryParamMap
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe((map) => { ... });
  ```
  三个文件统一注入 `DestroyRef`（`base-list-page` 已注入 `injector`，可 `inject(DestroyRef)`）。
- **验证**：`ng test --include base-list-page.component.spec.ts` + 两页面冒烟；`ng lint`。

### 2.2 login-page 自定义 Subscription 容器迁移 DestroyRef（DIM-O-01 关联）

- **文件**：`login-page.component.ts:154,176-178,181,255-258`
- **动作**：`private readonly destroyRef = { subscriptions: new Subscription() }` → `private readonly destroyRef = inject(DestroyRef)`；`add(...)` 改 `takeUntilDestroyed(this.destroyRef)`；删除 `ngOnDestroy` 手写 unsubscribe。
- **验证**：`ng test --include login-page`（如无 spec 则补）。

### 2.3 API 服务层 firstValueFrom 收敛（DIM-O-02，可选优化）

- **动作**：将 `todos/changelog/customers/projects/maintenance/permission/sys-code/user/version-log/audit/error-log/servers/ticket` 各 api.service 的 `subscribe({next,error})` Promise 包裹统一为 `return firstValueFrom(this.api.get<T>(...))`。
- **取舍**：改动面广、行为等价；建议放到本批次末或独立批次，逐服务提交。
- **验证**：每服务改完 `ng test --include <api.service.spec>` + 相关页面冒烟。

### 2.4 editor-toolbar 非空断言迁移（DIM-I-03）

- **动作**：`@Input() editor!: Editor` → 若上下文允许改 signal input（需与模板同步）；否则仅去掉 `!` 并加守卫。标注：第三方薄封装，优先级低。
- **验证**：`ng test --include rich-text-editor.component.spec.ts`。

---

## 批次 3 — 设计令牌收敛（🟠）

**对应问题**：DIM-A-01/02/03/04、DIM-C-01/02/03、DIM-E-01、DIM-F-01/02/03

### 3.1 tokens.css 双作用域 + 覆盖值令牌化（DIM-A-01/02、DIM-E-01）

- **动作**（先做批次 0 决策）：
  - 若启用 dark：新增 `[cds-theme~='dark'] { ... }` 块重映射 `--cds-alias-status-*`、`--clr-header-*`、`--clr-vertical-nav-*` 等。
  - 组件级覆盖（`tokens.css:204-222`）改为 `--clr-xxx: var(--app-xxx)` 或 `var(--cds-global-*)` 引用，杜绝裸值。
  - 若仅 light：至少将 `--clr-*` 覆盖值引用 `--app-*`/Global，为未来 dark 预留。
- **验证**：`npm run lint:scss`（stylelint）+ `ng build`；浏览器实测 light 下侧边栏/顶栏颜色不变。

### 3.2 业务引用 Global 裸阶改 Alias（DIM-A-03/F-01）

- **动作**：对 `custom-select`、`base-list-page`、`data-table`、`detail-form-styles`、`not-found`、`error-fallback` 等文件中 `var(--cds-global-color-gray-*)` 的**业务消费**改引用 `--cds-alias-typography-color-*`/语义 alias；Global 定义本身不动。
- **验证**：`ng build` + 相关组件冒烟（视觉无变化）。

### 3.3 组件内裸色/魔法数字 token 化（DIM-C-01/02）

- **动作**（分批小步）：
  - `maintenance-calendar.component.ts:166-168,237-241` 裸 `rgba(0,114,163,...)` → `var(--app-color-action-*)`。
  - `base-list-page.component.ts:346-352` `8px/12px/4px` → `var(--app-spacing-*)` / `var(--clr-basemap-border-radius)`。
  - `app-shell.component.ts:213-214` `28px` → `var(--app-action-btn-size)`。
  - `editor-toolbar.component.ts:55-106` 私有间距 → 已有 token；字号列表（TipTap 语义）保留并加注释豁免。
  - 占位模板（ticket-page/ticket-detail/ticket-print-host）内联样式抽 `.print-placeholder` 类走 token（DIM-C-01）。
- **验证**：每处 `ng build` + 浏览器实测对应页面。

### 3.4 `--app-*` 收敛映射（DIM-F-02，批次 0 决策后）

- **动作**：间距刻度（`--app-spacing-1..10`）→ `var(--cds-global-layout-space-*)` 别名层继承（保留 `--app-*` 作为兼容名，避免大范围改名）；字号 scale → `--cds-alias-typography-*` 映射；品牌/业务专属值（action 色、行操作、下拉菜单）保留 `--app-*` 并更新登记。
- **验证**：`node scripts/check-tokens.mjs`（如存在）无未登记引用；`ng build`。

### 3.5 断点集中化（DIM-C-03/N-01）

- **动作**：将 `detail-form-styles.ts:31,48`、`todo-detail-content.component.ts:117` 的内嵌 `@media` 迁移到 `_responsive.scss`（按项目约定），组件内改用共享 mixin。
- **验证**：`ng build`；浏览器窄窗实测。

---

## 批次 4 — 组件定制收敛（🟠）

**对应问题**：DIM-B-01/02/03/04、DIM-D-01、DIM-L-01

### 4.1 `::ng-deep` 重灾区替换（DIM-B-01）

- **动作**（优先级排序，逐组件提交）：
  1. `data-table.component.ts:196-300`：`.datagrid-*` 内部类覆盖尽量改用官方组件级 token（`--clr-datagrid-row-height`、`--clr-datagrid-margin-top` 等）；确需布局微调的窄幅 `::ng-deep` 保留并加「合理例外」注释。
  2. `detail-form-styles.ts:108-136` + 8 个 search-form：抽 `SEARCH_FORM_STYLES` 共享常量（DIM-B-03/L-01），样式口径单点维护。
  3. `detail-input/session-expired-overlay/region-cascader/recent-activities/toast/page-header-actions/search-panel-actions/self-password-dialog` 等：逐处评估 → token 或豁免注释。
  4. `rich-text-editor.component.ts:62-175`（TipTap）与打印组件：列入合理例外，加边界注释（DIM-B-01 豁免）。
- **验证**：每组件 `ng test --include <对应 spec>` + `ng build`；浏览器实测 datagrid/搜索表单/详情表单视觉无回归。
- **风险**：datagrid 内部类替换可能引发列宽/行高细节回归，需浏览器对照（可先用截图基线）。

### 4.2 ClarityModule 拆分按需（DIM-B-02/G-01）

- **动作**：`login-page/session-expired-overlay/maintenance-calendar/maintenance-detail-content/ticket-detail-content/toast-notification` 的 `ClarityModule` 改为具体 secondary entry（`ClrButtonModule`、`ClrInputModule`、`ClrModalModule`、`ClrAlertModule`、`ClrIcon` 等）。
- **验证**：`ng build`（关注 bundle 体积下降）；`ng test` 受影响组件。

### 4.3 isMobile 响应式统一（DIM-D-01/N-01，跨批次）

- **动作**：新增 `core/layout/responsive.service.ts`（`isMobile` signal，由 matchMedia 驱动），`base-list-page`/`app-shell`/各页面改用该服务，删除重复的 `isMobile` input 传递。
- **验证**：`ng build`；浏览器窗口缩放实测详情跳转行为一致。

---

## 批次 5 — 类型与测试（🟠/🟡）

**对应问题**：DIM-I-01、DIM-M-01/02/03、DIM-Q-01

### 5.1 `any`/`$any` 收敛（DIM-I-01）

- **动作**：`searchable-combobox.component.ts` 与 `custom-select.component.ts` 改为泛型组件（`<T, V>`）+ `unknown` + 类型守卫收窄字段访问；模板 `$any(opt)` 移除。
- **验证**：`ng lint`（no-explicit-any 0 error）+ `ng build` + 相关页面冒烟。

### 5.2 测试补缺（DIM-M-01，按优先级）

- **动作**：
  1. 高复用公共组件：`searchable-combobox`、`custom-select`、`tooltip-cell`、`toast-notification`、`detail-input`。
  2. 核心页面：`dashboard-page`、`settings-page`、`todos-page`、`changelog-page`、`maintenance-page`（已有 spec 则补用例）。
  3. 关键 api.service：`todos/changelog/customers/projects/maintenance/servers/ticket`。
  4. 断言质量：对照 04-M1 检查空断言/恒真断言。
- **验证**：`ng test` 新增 spec 全绿；必要时在 `angular.json` 加 `coverage` 阈值（先 `--coverage` 摸底再设线）。

### 5.3 工具链规则补强（DIM-Q-01）

- **动作**：ESLint 补 `max-lines-per-function`（warn）、`cyclomatic-complexity`、`@typescript-eslint/no-unsafe-*`（逐步降噪）；Stylelint 增加禁裸色/裸像素规则（与 01 令牌约束联动）。
- **验证**：`ng lint` + `npm run lint:scss`；存量报错先记白名单分批清理。

### 5.4 Git Hooks（DIM-Q-02，可选）

- **动作**：引入 `husky` + `lint-staged`（`pre-commit: lint-staged` 跑 `eslint --fix` + `prettier --write`）。属「新增 devDependency」，按红线先确认。
- **验证**：提交一次触发钩子。

---

## 批次 6 — 性能与响应式（🟡）

**对应问题**：DIM-J-02/03、DIM-H-01/02/03、DIM-N-02/03

### 6.1 dashboard 非关键区 `@defer`（DIM-J-02）

- **动作**：`dashboard-page.component.ts` 的 `recent-activities`、`maintenance-calendar` 包 `@defer (on viewport)` + `placeholder`；stats 保持即时。
- **验证**：`ng build`；浏览器实测滚动到下方才触发加载。

### 6.2 reduced-motion 降级（DIM-H-01）

- **动作**：`styles.scss` 加 `@media (prefers-reduced-motion: reduce)` 关闭侧边栏 transition/搜索面板 slide-in；`dot-background.component.ts:204` 在 reduced-motion 下暂停 rAF。
- **验证**：系统开「减弱动态效果」后浏览器实测动画关闭。

### 6.3 a11y 扫描（DIM-H-02/03、DIM-N-02）

- **动作**：引入 `axe-core`（devDependency，评估）写一次性扫描脚本或接入 vitest；产出 a11y 报告，修复对比度/焦点环问题。
- **验证**：axe 扫描 0 critical 违规。

### 6.4 zoneless 预研（DIM-J-03）

- **动作**：不改代码，产出《zoneless 迁移影响清单》：清点 `NgZone.run`/`cdr.markForCheck`/第三方组件（TipTap/Clarity）依赖面，评估 `provideZonelessChangeDetection` 可行性。
- **验证**：清单纳入 ROADMAP「进行中」；需用户决定是否排期。

---

## 批次依赖与执行顺序总结

```
批次 0（决策）→ 批次 1（安全/数据）→ 批次 2（订阅）→ 批次 3（令牌）
            → 批次 4（组件定制）→ 批次 5（类型/测试）→ 批次 6（性能/a11y）
```

- **可并行**：批次 2（订阅）与批次 3（令牌）无强依赖，可并行开展（不同文件面）。
- **批次 4.1**（datagrid `::ng-deep`）依赖批次 3.1（token 基线）先行，避免 token 与穿透样式冲突。
- **批次 5.2**（补测）与批次 2/4 同文件有交集，建议在对应功能批之后补测。
- 每批独立 commit；若某批中途发现方案需架构决策，回滚该批并回到批次 0 决策。

---

## 每批验证与风险评估（汇总）

| 批次 | 最小验证 | 主要风险 | 回滚方式 |
|---|---|---|---|
| 0 | 决策评审记录 | 决策分歧 | 无代码 |
| 1 | go build + ng build + 浏览器实测 | 后端契约变更 | revert 该批 commit |
| 2 | ng test 定向 + lint | 订阅行为语义变化 | revert 该批 commit |
| 3 | stylelint + ng build + 视觉对照 | 主题/颜色回归 | revert；保留 token 基线 |
| 4 | ng test 定向 + ng build + 截图对照 | datagrid 列宽/行高细节回归 | revert；token 基线不回滚 |
| 5 | ng lint + ng test | `any` 收敛引入类型错误 | revert 该批 |
| 6 | ng build + 浏览器实测 + axe | 懒加载时序/a11y 修复回归 | revert 该批 |

---

## 实施后文档同步

- 每批完成并验证后更新 `ROADMAP.md`（按项目「更新文档执行流程」）与 `web/docs/ARCHITECTURE.md`（如批次 4.1 引入「合理例外清单」）。
- 全部完成后更新 `FRONTEND_AUDIT_REPORT.md` 的「待确认/NEEDS_DECISION」清单，标记已决策项。
- 长期版本变化（如 token 结构）按需写入 `CHANGELOG.md`。

---

*本计划为建议性修复方案；实施前需逐批获得授权，且不改纯业务逻辑正确性。*
