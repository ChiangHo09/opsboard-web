# T02：基础件（models / utils / directives / pipes）

> 对应 `MIGRATION_PLAN.md` 2.2.4~2.2.7 · 前置 T01 · 预估 1.5 人日

## 状态

- [x] 2.2.6 models 类型定义
  - 证据：api.ts（ApiResponse/ErrorCode/PaginatedResponse）、user.ts（User/LoginResponse/ChallengeResponse/Credentials）、server.ts（ServerRow/ServerDetail/UnitValue/Partition）、customer.ts（CustomerRow）、common.ts（GoNullString/GoNullTime）逐文件与 react-web/src/types/ 对比字段一致；done:2026-09-02
- [x] 2.2.7 utils 工具函数
  - 证据：formatters.ts（formatDate/formatDateTime）支持 GoNullString/空串/0001-01-01/Valid:false 边界；session.ts（updateLastActivityTime/getLastActivityTime/clearActivityTime）行为一致；error-handler.ts（handleAsyncError）含节流 3s + 优先展示 data 字符串 + 409 冲突提示；audit-log-mapper.ts（getFieldLabel/formatValue）全字段映射一致；done:2026-09-02
- [x] 2.2.4 directives（自 React hooks 转换）
  - 证据：EnterSubmitDirective（[appEnterSubmit] 指令，防 isComposing 合成中触发）；useDebounce/useFormValidation/useMediaQuery/useCompositionInput 由 Angular Reactive Forms + rxjs debounceTime + BreakpointService 在对应 feature 中直接使用，不需独立指令；done:2026-09-02
- [x] 2.2.5 pipes
  - 证据：sanitizeHtml（DOMPurify 默认配置，`<script>`/`onerror` 等向量过滤通过）；goNullTime（YYYY/MM/DD 格式 + GoNullString + 0001-01-01 + Valid:false 边界）；chipClass（danger→label-danger / success→label-success / warning→label-warning / info→label-info / primary→label-purple / 兜底 label-default，对位 sys_code 表 listClass 字段）；done:2026-09-02

## 前置依赖

T01 完成。先做本任务再做 T03 组件，避免组件开发时类型缺失。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| API 类型与 react-web 逐字段一致 | 逐文件 diff 类型字段清单 |
| 工具函数行为一致 | formatter 用例覆盖 GoNullTime 边界（空串/`0001-01-01`/`Valid:false`） |
| sanitize 管道可用 | XSS 向量输入被过滤 |

## 实施步骤

### 1. models（2.2.6）

平移 `react-web/src/types/`，文件对应关系：

| react-web | web | 要点 |
|---|---|---|
| `types/api.ts` | `shared/models/api.ts` | `ApiResponse<T>`、`PageData<T>`、分页参数；**不得修改任何字段名**（后端契约） |
| `types/user.ts` | `shared/models/user.ts` | User、LoginRequest 等 |
| `types/server.ts` | `shared/models/server.ts` | Server、DiskInfo |
| `types/customer.ts` | `shared/models/customer.ts` | Customer、Project、Maintenance、Changelog |
| `types/common.ts` | `shared/models/common.ts` | 通用枚举、Chip 配置 |

**GoNullTime 契约**（后端 `types/common.go`）：时间字段可能是 `{Time, Valid}` 结构序列化结果（如 `"2024-01-01T00:00:00Z"` 或 `{"time":"...","valid":true}` 或空串/`0001-01-01T00:00:00Z`），formatter 必须兼容。类型定义用 union type 显式建模，禁止 `any`。

### 2. utils（2.2.7）

| react-web | web | 说明 |
|---|---|---|
| `utils/formatters.ts` | `shared/utils/formatters.ts` | 日期 `YYYY/MM/DD`（TimeChip 契约）、容量、JSON 预览等 |
| `utils/session.ts` | `shared/utils/session.ts` | sessionStorage 工具 |
| `utils/errorHandler.ts` | `shared/utils/error-handler.ts` | 错误归类 |
| `utils/auditLogMapper.ts` | `shared/utils/audit-log-mapper.ts` | 审计日志枚举翻译 |
| `utils/animations.ts` | **不迁移** | framer-motion 专属，Angular 用 CSS transition/Clarity 动效替代 |

### 3. directives（2.2.4，hooks → 指令/服务）

| React hook | Angular 实现 | 形态 |
|---|---|---|
| `useDebounce` | `debounceSignal` / `debounceTime`（rxjs） | 工具函数 + rxjs |
| `useEnterSubmit` | `appEnterSubmit` 指令（监听 keydown，排除 IME 合成中） | 指令 |
| `useCompositionInput` | 合成事件处理并入表单指令 | 指令 |
| `useSessionTimeout` / `useIdleTimeout` | `IdleTimeoutService` | 服务 |
| `useFormValidation` | Reactive Forms 自带 + 校验器集合 | 校验器函数集 |
| `useMediaQuery` | `BreakpointService`（signal `isMobile`） | 服务 |

### 4. pipes（2.2.5）

- `sanitizeHtml` pipe：**必须用 DOMPurify**（`npm install dompurify` + `@types/dompurify`），配置与 react-web `utils/sanitize.ts` 一致——安全契约，禁止用 Angular `DomSanitizer.bypassSecurityTrustHtml` 裸穿
- `goNullTime` pipe：GoNullTime 显示转换
- `chipClass` pipe：状态 → Clarity 色板类名映射（对照 react-web Chip 组件）

## 隐性契约

- H3/H4 安全修复：TooltipCell、UpdateTicketTemplate、打印模板等 HTML 渲染点必须全部走 sanitizeHtml 管道
- 日期显示统一 `YYYY/MM/DD`（TimeChip 修复沉淀），禁止 moment 风格的其他格式

## 证据

- 验证命令输出（2026-09-02）：`npx ng build` 通过；`npx ng test` 13 files / 48 tests 全过（含 SanitizeHtmlPipe 4 项 XSS 测试、GoNullTimePipe 7 项边界测试、ChipClassPipe 6 项映射测试、EnterSubmitDirective 1 项合成中断言）；`npx ng lint` / `npm run lint:scss` / `npm run format:check` / `node scripts/selfcheck.mjs` 7/7 PASS
- DOMPurify 导入方式：`import DOMPurify from 'dompurify'`（default import），构建产物正常；@types/dompurify 已安装（TS 类型支持）
- types/common.ts 的 PaginatedResponse（total/data）修正了 t01 中误建的 PageData（含 page/size 字段，与 react-web 实际类型不符）

## 回退

全部为新增文件，按文件回退。
