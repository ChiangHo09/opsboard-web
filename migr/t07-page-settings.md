# T07：设置模块（7 个 Tab）

> 对应 `MIGRATION_PLAN.md` 2.3.9 · 前置 T03 · 预估 3 人日 · 全项目最大单体模块

## 状态

- [x] 2.3.9.1 UserTab

- [x] 2.3.9.2 PermissionTab

- [x] 2.3.9.3 SysCodeTab

- [x] 2.3.9.4 AuditLogTab

- [x] 2.3.9.5 VersionLogTab

- [x] 2.3.9.6 AboutTab

- [x] 2.3.9.7 DeveloperOptionsTab

## 前置依赖

T03 完成（SettingsListPage 封装）。PermissionTab 依赖 `clr-tree`。

## 目标与验收

| 目标              | 验收标准                                                          |
| --------------- | ------------------------------------------------------------- |
| 7 个 Tab 全部可用    | 逐 Tab 手测清单                                                    |
| 细粒度权限生效         | `role:enabled` 类权限（如 settings:permissions:manage）控制 Tab 与按钮显隐 |
| 权限树选择/回显正确      | 对照 react-web PermissionTab                                    |
| AboutTab 构建信息正确 | buildDate 来自 versionLog 最新一条                                  |
| 多标签页行为一致        | sessionStorage 策略（M7 差异修复沉淀）                                  |

## 实施步骤

参照 `react-web/src/features/settings/Settings.tsx` 及 `features/settings/tabs/`：

1. **路由**：`/app/settings/:tab` 子路由（对照 react-web Tab 路由与 `SETTINGS_TABS` 权限映射），7 个子页懒加载
2. **UserTab**：用户 CRUD；密码重置交互对照原版
3. **PermissionTab**：角色 ↔ 权限树编辑；`clr-tree`（Clarity Tree 组件）映射 react-web 的 MUI TreeView 交互；注意保存时 diff 提交
4. **SysCodeTab**：系统码表 CRUD
5. **AuditLogTab**：审计日志查询；操作类型枚举翻译（auditLogMapper）
6. **VersionLogTab**：版本日志 CRUD
7. **AboutTab**：**buildDate 取 versionLog 最新一条**（契约：不是构建时间戳）
8. **DeveloperOptionsTab**：配置项表单（ClrForm + 自定义，对照原版 DeveloperOptions 层级）
9. 通用：所有 Tab 复用 SettingsListPage 模式；Tab 显隐由权限驱动

## 隐性契约

- M7 多标签页修复：会话相关状态放 sessionStorage（与 react-web 策略一致），验证双标签互不串号

- 权限字符串逐字一致（`settings:user:manage` 等，见总纲 3.4 清单）

- 审计日志的枚举值只增不改（后端契约）

## 证据

**代码级验证（2026-09-04）**：

- `npx ng build` 通过（settings-page-component 独立 lazy chunk 454KB/109KB）

- `npx ng lint` 通过 · `node scripts/selfcheck.mjs` 7/7 PASS

- 路由契约：`app.routes.ts` 注册 `settings` 与 `settings/:tab` 两条兄弟路由（Angular Router 的 `defaultUrlMatcher` 不支持 `:tab?` 可选参数语法——会把 `tab?` 当参数名，导致 `/app/settings` 落到 `**` 兜底显示「页面不存在」；兄弟路由由 `processSegment` 的 NoMatch 回溯逐条匹配），`auth.guard.ts` 按父路径映射权限

- 权限契约：`permissions.ts` 的 7 个 `SETTINGS_*` 常量与 react-web `constants/permissions.ts` 逐字一致（`settings:user` / `settings:rbac` / `settings:syscode` / `settings:logs` / `settings:dev` / `settings:version` / `settings:about`）；Tab 显隐走 `visibleTabs = computed(() => allTabs.filter(t => auth.hasPermission(t.permission)))`

- AboutTab 契约：`settings-page.component.ts` 构造时调 `versionLogApi.getList({ page: 1, pageSize: 1 })`，buildDate 取最新一条（非构建时间戳）

- M7 多标签页契约：accessToken/refreshToken/permissions 均存 sessionStorage（`auth.service.ts` STORAGE\_KEYS）

- 审计日志契约：`shared/utils/audit-log-mapper.ts` 移植 react-web `auditLogMapper`（getFieldLabel/formatValue），枚举字段映射一致

- 实现清单：`features/settings/` 下 7 个 API 服务（user/permission/sys-code/audit-log/version-log/security/settings）+ settings-page 容器 + tabs/ 下 16 个组件（7 个 Tab + 搜索表单 + 详情面板 + 权限树）

- NG0950 修复：`base-list-page` / `settings-list-page` 原在构造函数里 `loadData()` 直接读取 required input `fetchPage()`（输入尚未赋值抛 NG0950）；改为 `effect` 内首次执行加载（effect 首跑在输入赋值后），覆盖全部 8 个使用方（servers/customers/projects/tickets/maintenance/changelog/syscode/audit-log）

**待后端联调手测**（需运行 Go 后端 + 浏览器操作）：7 Tab 手测勾选、权限矩阵对照截图、多标签页双开测试记录。

## 回退

每个 Tab 是独立子路由/组件，按 Tab 回退；路由壳（settings/:tab）回退不影响其他模块。
