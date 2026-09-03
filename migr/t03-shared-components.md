# T03：共享组件（native / wrap / custom 三层）

> 对应 `MIGRATION_PLAN.md` 2.2.1~2.2.3 · 前置 T02 · 预估 3 人日

## 状态

- [x] 2.2.1 native 组件（Clarity 直接映射）
- [x] 2.2.2 wrap 组件（DataTable / BaseListPage 等封装）
- [x] 2.2.3 custom 组件（无 Clarity 等价物）

## 前置依赖

T02 完成（models/utils/pipes 可用）。本任务是所有页面（t04~t08）的硬前置，质量决定后续效率。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| native 组件与 Clarity 组件逐一对位 | 每个组件有渲染截图 + 对应总纲 7 章映射行 |
| DataTable 封装支持 v18 新选择 API | 单选/多选/排序/翻页手测通过 |
| BaseListPage 可承载完整列表页 | servers 打样前完成骨架（t05 首页联测） |
| 全部 OnPush + signals 输入输出 | `npx ng test` 通过，无 Zone 依赖 |

## 实施步骤

### 1. native 组件（2.2.1）

对照总纲 7 章映射表，注意：

- `ConfirmDialog` → `clr-modal` 封装（替代 MUI Dialog）
- `TooltipCell` → `clr-tooltip` + **内容必须经 sanitizeHtml 管道**
- `DetailLoading` → `clr-spinner`
- `NoDataMessage` → 自定义空状态模板（Clarity 无现成组件）
- 图标一律用 `cds-icon`（导入自 `@clr/angular/icon`，v18 变化）

### 2. wrap 组件（2.2.2）——核心任务

**DataTable（对应 react-web `components/ui/DataTable.tsx`）**：

- 基于 `ClrDatagrid` 封装；**v18 单选 API 重构**：`clrDgSingleSelected` 已移除，必须用 `clrDgSelected` + 必填 `clrDgSelectionType`（'none' | 'single' | 'multi'），单选传数组
- 虚拟滚动：`@tanstack/react-virtual` → ClrDatagrid 内置 virtual scroll，验证大数据量（千行级）滚动性能
- 翻页回顶行为保持（ROADMAP 修复沉淀）
- 列定义类型：`DataGridColumn<T>` 迁移，模板列用 `*clrDgCell` ng-template

**BaseListPage（对应 `components/ui/BaseListPage.tsx`）**——本项目最高频模式，7 个列表页复用：

- 职责：搜索面板 + 列表区 + 详情侧栏（`useResponsiveDetailView` → `BreakpointService` 双态）+ 导出 + Modal 集成
- 状态流：搜索条件 signal → API service → 列表数据 signal；详情打开时保持列表筛选状态（SPA 行为契约）
- 导出按钮：CSV 导出逻辑平移（`utils/csv.ts` 如有）
- **乐观锁契约**：保存成功后用响应数据覆盖列表缓存与表单 formData，`version` 字段原样回传（7 个模块通用，丢此契约会出现「保存后再次保存报版本冲突」）

**其余 wrap**：`ClickableTableRow`（行点击事件）、`ActionButtons`（权限显隐）、`SearchableSelect`（`clr-combobox` 或 `clr-select`，注意 v18 combobox 新增 `clrEditable`）、`JumpFilterBar`。

### 3. custom 组件（2.2.3）

- `RichTextEditor`：TipTap 无官方 Angular 等价物，**已定案使用 ngx-editor**。契约：协议白名单（仅 https）、粘贴清洗
- `RegionCascader`：级联选择自实现（结合 `clr-combobox` 分列）
- `DetailHeader` / `SettingsListPage` / `DiskCapacityField` / `UnitSelectField`：按 react-web 对应文件逐一平移交互

## 隐性契约

- v18 Datagrid 破坏性变更清单见总纲 4.3（SelectionType 字符串化、unsort 状态、行详情锚样式移除）
- 所有 HTML 注入点走 sanitize（H3/H4）
- 移动端断点由 `BreakpointService` 统一提供，组件不自行 matchMedia

## 证据

### 组件清单
| 类型 | 组件 | 文件 | 状态 |
|---|---|---|---|
| native | ConfirmDialog | confirm-dialog.component.ts | ✅ |
| native | TooltipCell | tooltip-cell.component.ts | ✅ |
| native | DetailLoading | detail-loading.component.ts | ✅ |
| native | NoDataMessage | no-data-message.component.ts | ✅ |
| native | ActionButtons | action-buttons.component.ts | ✅ |
| wrap | DataTable | data-table.component.ts | ✅ |
| wrap | BaseListPage | base-list-page.component.ts | ✅ |
| wrap | ClickableTableRow | clickable-table-row.component.ts | ✅ |
| wrap | SearchableSelect | searchable-select.component.ts | ✅ |
| wrap | JumpFilterBar | jump-filter-bar.component.ts | ✅ |
| custom | RichTextEditor | rich-text-editor.component.ts | ✅ |
| custom | RegionCascader | region-cascader.component.ts | ✅ |
| custom | DetailHeader | detail-header.component.ts | ✅ |
| custom | SettingsListPage | settings-list-page.component.ts | ✅ |
| custom | DiskCapacityField | disk-capacity-field.component.ts | ✅ |
| custom | UnitSelectField | unit-select-field.component.ts | ✅ |

### 验证输出
- `npx ng build`: Application bundle generation complete.
- `npx ng test`: 17 test files, 66 tests passed.
- `npx ng lint`: All files pass linting.

## 回退

全部为新增文件，按文件回退；BaseListPage 若设计返工，不影响 t02 产出。
