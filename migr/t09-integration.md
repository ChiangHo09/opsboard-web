# T09：联调对齐（契约比对 / 视觉走查 / 性能基线）

> 对应 `MIGRATION_PLAN.md` 2.4.1~2.4.3 · 前置 t04~t08 全部完成 · 预估 2 人日

## 状态

- [x] 2.4.1 前后端契约比对（2026-09-05，自动化完成）
- [ ] 2.4.2 视觉走查（需浏览器 + 后端联调环境）
- [x] 2.4.3 性能基线（2026-09-05，ng build 产物分析）

## 前置依赖

t04~t08 全部 `[x]`。本任务是发布前（t10）的闸门，任何一项不通过不得进入 t10。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| 全部 v1 API 的请求/响应与后端定义一致 | 契约比对清单 100% 勾选 |
| 12 条路由视觉走查通过 | 对照 react-web 截图归档 |
| 产物体积与运行性能达基线 | V5 降级路径不触发 |

## 实施步骤

### 1. 契约比对（2.4.1）——逐接口核对，禁止抽样

方法：打开后端 `api/*/v1/*.go` 路由与请求/响应结构定义，与 `web/src` 的 service 层逐接口核对：

- [ ] auth：challenge/login/refresh/lock/logout/me（含 601/reauth 错误码、session_version）
- [ ] dashboard：三卡片数据
- [ ] servers：列表（分页参数名、排序参数）、详情、增删改、导出
- [ ] customers / projects / maintenance / changelog：同上
- [ ] tickets：列表、详情、三个打印模板数据
- [ ] settings：users / permissions / syscodes / auditlogs / versionlogs / about / developer-options
- [ ] stats / labs：聚合接口参数与返回结构
- 错误响应结构统一核对（error 字段、错误码枚举）

产出：`migr/t09-contract-checklist.md`（比对时创建，逐接口勾选）。

### 2. 视觉走查（2.4.2）

- 12 条路由逐一与 react-web 并排对照：布局、间距、状态色、空态、加载态、错误态
- 走查重点：MUI → Clarity 的状态 Chip 色板映射（success/warning/danger/neutral）
- 移动端宽度抽查（断点行为，非移动端适配需求）
- 产出：走查记录归档至 `migr/t09-visual-review.md`（截图对比）

### 3. 性能基线（2.4.3）

- `npx ng build --configuration production` 产物分析（initial bundle 大小、budget 阈值在 angular.json）
- 大数据量列表（千行）滚动、翻页、筛选响应时间记录
- 指标劣化超过基线 20% 时触发总纲 V5 降级评估

## 隐性契约

- 契约比对发现的差异一律修 web 侧（后端是事实标准），除非确认为 react-web 侧历史 bug——此时停下来与用户确认改哪边
- 比对必须实际请求验证，不接受「看起来一致」（根 AGENTS.md 调试纪律）

## 证据

（完成后填写：契约清单完成率、走查问题数及修复记录、性能数据表）

## 回退

只读验证 + web 侧修正，无独立回退路径；问题按所属 feature 归属 t04~t08 回退修复。
