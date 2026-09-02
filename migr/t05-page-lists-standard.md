# T05：标准列表页（servers 打样 + customers/projects/maintenance/changelog）

> 对应 `MIGRATION_PLAN.md` 2.3.3~2.3.5、2.3.7~2.3.8 · 前置 T03（t04 可并行） · 预估 4 人日

## 状态

- [ ] 2.3.3 servers 列表 + 详情（**打样页，最先做**）
- [ ] 2.3.4 customers 列表 + 详情
- [ ] 2.3.5 projects 列表 + 详情
- [ ] 2.3.7 maintenance 列表 + 详情
- [ ] 2.3.8 changelog 列表 + 详情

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

（完成后填写：每页手测清单勾选、乐观锁冲突复现记录、与 react-web 数据对比截图）

## 回退

各页面独立，按 feature 目录回退；BaseListPage 封装缺陷先修封装，禁止在页面里写绕过逻辑。
