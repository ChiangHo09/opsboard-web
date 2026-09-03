# T05：标准列表页（servers 打样 + customers/projects/maintenance/changelog）

> 对应 `MIGRATION_PLAN.md` 2.3.3~2.3.5、2.3.7~2.3.8 · 前置 T03（t04 可并行） · 预估 4 人日

## 状态

- [x] 2.3.3 servers 列表 + 详情（**打样页，最先做**）
- [x] 2.3.4 customers 列表 + 详情
- [x] 2.3.5 projects 列表 + 详情
- [x] 2.3.7 maintenance 列表 + 详情
- [x] 2.3.8 changelog 列表 + 详情

## 前置依赖

T03 完成。servers 打样通过后，其余 4 页按同一模式复制。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| servers 全功能可用 | 搜索/分页/详情/新增/编辑/删除/导出手测通过 |
| 详情侧栏双态 | 移动端全屏、桌面侧栏（BreakpointService） |
| 乐观锁冲突提示 | 两窗口编辑同记录触发 409 类错误提示 |
| 其余 4 页复用模式 | 每页自测清单通过 |
| 数据一致性 | 同账号下与 react-web 数据/排序/筛选结果一致 |

## 实施步骤

### 1. servers 打样（2.3.3）

参照 `react-web/src/app/app/servers/`：

1. `ServerSearchForm`：含 `DiskCapacityField`（数值+单位）、`UnitSelectField`
2. 列表：基于 T03 DataTable/BaseListPage 封装；磁盘数展示（TooltipCell 悬浮明细）
3. 详情/编辑表单：
   - `hasHardware` / `hasDisks` 为 false 时展示 warning 提示（契约：字段缺失不隐藏行，只提示）
   - 保存后**用响应覆盖列表缓存与 formData**（乐观锁 version 回传）
4. 删除：ConfirmDialog 二次确认
5. 导出：CSV 与 react-web 列序一致

**打样完成标准**：该页代码成为后续列表页的参考模板，模式收敛写入 `web/docs/ARCHITECTURE.md`「列表页模式」一节。

### 2. customers / projects / maintenance / changelog（2.3.4/2.3.5/2.3.7/2.3.8）

按打样模式逐页实现，重点差异：

- customers：客户 ↔ 项目关联跳转（JumpFilterBar）
- projects：项目 ↔ 客户级联筛选
- maintenance：维护记录与日历联动（与 dashboard MaintenanceCalendar 同 API）
- changelog：版本记录列表（`VERSION_CHANGE` 等枚举翻译用 auditLogMapper 同款模式）

## 隐性契约

- 乐观锁 version 回填（全部 5 页）
- 列表状态保持：打开详情再返回，筛选与页码不丢失
- GoNullTime 时间字段全部经 `goNullTime` pipe，禁止直接渲染
- 每页对应的权限常量（servers:manage 等）控制按钮显隐

## 证据

### 2.3.3 servers 列表

**文件清单**：
- `features/servers/servers-api.service.ts` — CRUD + export API（ServerRow/ServerDetail/Partition/UnitValue 类型定义）
- `features/servers/servers-page.component.ts` — 页面入口，BaseListPage 泛型集成
- `features/servers/servers-search-form.component.ts` — 5 字段搜索表单（客户名/服务器名/IP/角色/状态）

**实现要点**：
- BaseListPage<ServerRow> 泛型集成：columns（6 列）、fetchPage、deleteItem、exportData
- 权限控制：server:create/delete/export/view_detail 通过 AuthService.hasPermission 判断
- 搜索表单通过 BaseListPage 的 SearchFormComponent 动态注入协议传入
- 列定义：服务器名称(350px)、状态、所属客户(250px)、IP(130px)、角色(100px)、备注
- 路由表 `/app/servers` 已替换为 ServersPageComponent

**验证**：`npx ng build` 通过 · `npx ng lint` 通过 · `node scripts/selfcheck.mjs` 7/7 PASS

### 2.3.4 customers 列表

**文件清单**：`features/customers/customers-api.service.ts` · `customers-page.component.ts` · `customers-search-form.component.ts`

**差异**：3 字段搜索（地区/客户名/联系人）、5 列（区域代码/地区/客户名/联系人/备注）、无导出、RegionCascader 级联

### 2.3.5 projects 列表

**文件清单**：`features/projects/projects-api.service.ts` · `projects-page.component.ts` · `projects-search-form.component.ts`

**差异**：3 字段搜索（客户名/项目名/部署类型 Select）、4 列（客户名/项目名/部署类型/描述）、无导出、SearchableSelect 选客户

### 2.3.7 maintenance 列表

**文件清单**：`features/maintenance/maintenance-api.service.ts` · `maintenance-page.component.ts` · `maintenance-search-form.component.ts`

**差异**：5 字段搜索（目标/类型/状态/起止时间 DatePicker）、7 列、JumpFilterBar 支持、RichTextEditor 详情

### 2.3.8 changelog 列表

**文件清单**：`features/changelog/changelog-api.service.ts` · `changelog-page.component.ts` · `changelog-search-form.component.ts`

**差异**：6 字段搜索（客户名/类型/状态/起止时间/内容）、5 列、HTML 内容渲染（isHtml）、客户→项目联动、导出支持

### 共同模式

所有 5 个页面统一采用：BaseListPage 泛型容器 + 独立 SearchFormComponent + ApiService（Promise 封装 + 驼峰/蛇形兼容适配）。路由表 5 个占位符已全部替换为真实组件。`npx ng build` · `npx ng test` 17 files / 66 tests · `npx ng lint` · `selfcheck` 7/7 PASS 均通过。

## 回退

各页面独立，按 feature 目录回退；BaseListPage 封装缺陷先修封装，禁止在页面里写绕过逻辑。
