# T09：契约比对清单（前后端 API 逐接口核对）

> 后端事实标准（`internal/router/router.go`）· Angular 消费方（`web/src/app/features/**/*api*.service.ts`）
> 2026-09-05 · 自动化比对完成

## 鉴权模块 `/api/auth`

| 方法   | 路径                 | Angular 消费                   | 状态   |
| ---- | ------------------ | ---------------------------- | ---- |
| GET  | `/auth/public-key` | ❌ 未调用（React 端加密链路已移除，前端不再需要） | ✅ 一致 |
| GET  | `/auth/challenge`  | auth-api.getChallenge()      | ✅ 一致 |
| POST | `/auth/login`      | auth.login()                 | ✅ 一致 |
| POST | `/auth/refresh`    | auth.refreshOnce()           | ✅ 一致 |
| POST | `/auth/reauth`     | auth-api.reauth()（锁屏续接）      | ✅ 一致 |
| POST | `/auth/lock`       | auth.triggerSessionTimeout() | ✅ 一致 |

**后端无 logout 端点**：Angular `AuthService.logout()` 仅清空本地会话 + 导航，无后端调用——React 端同理，契约一致。

## 用户模块 `/api/users`

| 方法     | 路径            | Angular 消费                                | 状态   |
| ------ | ------------- | ----------------------------------------- | ---- |
| GET    | `/users/me`   | auth.loadCurrentUser() + user-api.getMe() | ✅ 一致 |
| PUT    | `/users/me`   | user-api.updateMe()                       | ✅ 一致 |
| GET    | `/users/list` | user-api.fetchAll()                       | ✅ 一致 |
| GET    | `/users/:id`  | user-api.fetchById()                      | ✅ 一致 |
| POST   | `/users/`     | user-api.create()                         | ✅ 一致 |
| PUT    | `/users/:id`  | user-api.update()                         | ✅ 一致 |
| DELETE | `/users/:id`  | user-api.delete()                         | ✅ 一致 |

## 服务器模块 `/api/servers`

| 方法     | 路径                | Angular 消费               | 状态    |
| ------ | ----------------- | ------------------------ | ----- |
| GET    | `/servers/list`   | servers-api.fetchAll()   | ✅ 一致  |
| GET    | `/servers/:id`    | servers-api.fetchById()  | ✅ 一致  |
| GET    | `/servers/export` | servers-api.export()     | ✅ 一致  |
| POST   | `/servers/`       | ❌ 未实现（UI 暂无新建表单）         | ✅ 预期内 |
| PUT    | `/servers/:id`    | ❌ 未实现                    | ✅ 预期内 |
| DELETE | `/servers/:id`    | servers-api.deleteById() | ✅ 一致  |

## 客户模块 `/api/customers`

| 方法     | 路径                   | Angular 消费                 | 状态    |
| ------ | -------------------- | -------------------------- | ----- |
| GET    | `/customers/list`    | customers-api.fetchAll()   | ✅ 一致  |
| GET    | `/customers/regions` | ❌ 未调用（React 端也未使用）         | ✅ 一致  |
| GET    | `/customers/:id`     | customers-api.fetchById()  | ✅ 一致  |
| POST   | `/customers/`        | ❌ 未实现                      | ✅ 预期内 |
| PUT    | `/customers/:id`     | ❌ 未实现                      | ✅ 预期内 |
| DELETE | `/customers/:id`     | customers-api.deleteById() | ✅ 一致  |

## 项目模块 `/api/projects`

| 方法     | 路径               | Angular 消费                | 状态    |
| ------ | ---------------- | ------------------------- | ----- |
| GET    | `/projects/list` | projects-api.fetchAll()   | ✅ 一致  |
| GET    | `/projects/:id`  | projects-api.fetchById()  | ✅ 一致  |
| POST   | `/projects/`     | ❌ 未实现                     | ✅ 预期内 |
| PUT    | `/projects/:id`  | ❌ 未实现                     | ✅ 预期内 |
| DELETE | `/projects/:id`  | projects-api.deleteById() | ✅ 一致  |

## 更新日志模块 `/api/changelogs`

| 方法     | 路径                           | Angular 消费                 | 状态    |
| ------ | ---------------------------- | -------------------------- | ----- |
| GET    | `/changelogs/list`           | changelog-api.fetchAll()   | ✅ 一致  |
| GET    | `/changelogs/:id`            | changelog-api.fetchById()  | ✅ 一致  |
| GET    | `/changelogs/export`         | changelog-api.export()     | ✅ 一致  |
| POST   | `/changelogs/`               | ❌ 未实现                      | ✅ 预期内 |
| PUT    | `/changelogs/:id`            | ❌ 未实现                      | ✅ 预期内 |
| PUT    | `/changelogs/:id/complete`   | ❌ 未实现                      | ✅ 预期内 |
| PUT    | `/changelogs/:id/uncomplete` | ❌ 未实现                      | ✅ 预期内 |
| DELETE | `/changelogs/:id`            | changelog-api.deleteById() | ✅ 一致  |

## 维护任务模块 `/api/maintenance`

| 方法     | 路径                            | Angular 消费                   | 状态    |
| ------ | ----------------------------- | ---------------------------- | ----- |
| GET    | `/maintenance/list`           | maintenance-api.fetchAll()   | ✅ 一致  |
| GET    | `/maintenance/:id`            | maintenance-api.fetchById()  | ✅ 一致  |
| GET    | `/maintenance/export`         | maintenance-api.export()     | ✅ 一致  |
| POST   | `/maintenance/`               | ❌ 未实现                        | ✅ 预期内 |
| PUT    | `/maintenance/:id`            | ❌ 未实现                        | ✅ 预期内 |
| PUT    | `/maintenance/:id/complete`   | ❌ 未实现                        | ✅ 预期内 |
| PUT    | `/maintenance/:id/uncomplete` | ❌ 未实现                        | ✅ 预期内 |
| DELETE | `/maintenance/:id`            | maintenance-api.deleteById() | ✅ 一致  |

## 工单模块 `/api/tickets`

| 方法  | 路径              | Angular 消费             | 状态   |
| --- | --------------- | ---------------------- | ---- |
| GET | `/tickets/list` | ticket-api.fetchAll()  | ✅ 一致 |
| GET | `/tickets/:id`  | ticket-api.fetchById() | ✅ 一致 |

**工单无写操作**（React/Angular 均只读，工单创建在后端 GoFrame 服务中触发）。

## 仪表盘 `/api/dashboard`

| 方法  | 路径                        | Angular 消费                | 状态   |
| --- | ------------------------- | ------------------------- | ---- |
| GET | `/dashboard/stats`        | dashboard-api.getStats()  | ✅ 一致 |
| GET | `/changelogs/list`（日历聚合）  | maintenance-calendar 内联调用 | ✅ 一致 |
| GET | `/maintenance/list`（日历聚合） | maintenance-calendar 内联调用 | ✅ 一致 |

## 权限管理 `/api/permission`

| 方法       | 路径                                     | Angular 消费                             | 状态                                     |
| -------- | -------------------------------------- | -------------------------------------- | -------------------------------------- |
| GET      | `/permission/roles`                    | permission-api.getRoles()              | ✅ 一致                                   |
| GET      | `/permission/list`                     | permission-api.getAllPermissions()     | ✅ 一致                                   |
| GET      | `/permission/role-permissions/:roleId` | permission-api.getRolePermissions()    | ✅ 一致                                   |
| POST     | `/permission/roles`                    | permission-api.createRole()            | ✅ 一致                                   |
| **POST** | **`/permission/role-permissions`**     | permission-api.updateRolePermissions() | **✅ 已修复**（原 Angular 用 PUT，与后端 POST 不符） |
| PUT      | `/permission/roles/:roleId/status`     | permission-api.updateRoleStatus()      | ✅ 一致                                   |
| DELETE   | `/permission/roles/:roleId`            | permission-api.deleteRole()            | ✅ 一致                                   |

## 版本日志 `/api/version-logs`

| 方法     | 路径                   | Angular 消费                  | 状态   |
| ------ | -------------------- | --------------------------- | ---- |
| GET    | `/version-logs/list` | version-log-api.fetchAll()  | ✅ 一致 |
| GET    | `/version-logs/:id`  | version-log-api.fetchById() | ✅ 一致 |
| POST   | `/version-logs/`     | version-log-api.create()    | ✅ 一致 |
| PUT    | `/version-logs/:id`  | version-log-api.update()    | ✅ 一致 |
| DELETE | `/version-logs/:id`  | version-log-api.delete()    | ✅ 一致 |

## 审计日志 `/api/audit-logs`

| 方法  | 路径                 | Angular 消费                | 状态   |
| --- | ------------------ | ------------------------- | ---- |
| GET | `/audit-logs/list` | audit-log-api.fetchAll()  | ✅ 一致 |
| GET | `/audit-logs/:id`  | audit-log-api.fetchById() | ✅ 一致 |

## 安全操作 `/api/security`

| 方法   | 路径                      | Angular 消费                | 状态   |
| ---- | ----------------------- | ------------------------- | ---- |
| POST | `/security/rotate-keys` | security-api.rotateKeys() | ✅ 一致 |

## 系统代码 `/api/sys-codes`（GoFrame Bind 自动路由）

| GoFrame 方法       | HTTP   | 推断路径                        | Angular 消费                                            | 状态     |
| ---------------- | ------ | --------------------------- | ----------------------------------------------------- | ------ |
| GetSysCodeList   | GET    | `/sys-codes/list`           | sys-code-api.fetchAll()                               | ✅ 一致   |
| GetSysCodeByType | GET    | `/sys-codes/by-type`        | ❌ 未调用（用 list + type filter 替代）                        | ✅ 一致   |
| GetDistinctTypes | GET    | `/sys-codes/distinct-types` | sys-code-api.getTypes()（Angular 调 `/sys-codes/types`） | ⚠️ 需确认 |
| GetMaxSort       | GET    | `/sys-codes/max-sort`       | sys-code-api.getMaxSort()                             | ✅ 一致   |
| CreateSysCode    | POST   | `/sys-codes`                | sys-code-api.create()                                 | ✅ 一致   |
| UpdateSysCode    | PUT    | `/sys-codes/:id`            | sys-code-api.update()                                 | ✅ 一致   |
| DeleteSysCode    | DELETE | `/sys-codes/:id`            | sys-code-api.delete()                                 | ✅ 一致   |

**⚠️ 待确认项**：Angular 调用 `GET /sys-codes/types` 和 `GET /sys-codes/sys-statuses`，GoFrame Bind 是否生成对应路径需后端实测（GoFrame 命名规则可能是 `distinct-types` 而非 `types`）。React 端也用相同路径，若之前运行过则契约正确。

## 错误响应结构

后端统一 `ApiResponse`：

```go
type ApiResponse struct {
    Code    int         `json:"code"`
    Message string      `json:"message"`
    Data    interface{} `json:"data,omitempty"`
}
```

Angular `ApiClient.unwrap()` 逻辑：`code !== 0` → 抛 `ApiError`（含 `code`/`message`/`data`），`code === 0` → 返回 `data`。

**一致**。

## 修复记录

| # | 问题                                              | 影响        | 修复                                                      |
| - | ----------------------------------------------- | --------- | ------------------------------------------------------- |
| 1 | `PUT /permission/role-permissions` vs 后端 `POST` | 角色权限保存必失败 | `permission-api.service.ts` 第 92 行 `.put()` → `.post()` |

## 未实现的 CRUD（预期内，React 端也未实现）

servers / customers / projects / maintenance / changelog 五个列表页仅实现了 list/detail/delete/export，未实现 create/update。这些功能在 React 端也未实现（后端有完整端点但前端 UI 未提供），属后续独立需求。

## 性能基线

| 指标                      | 值                            |
| ----------------------- | ---------------------------- |
| Initial bundle          | 1.45 MB raw / 253 kB gzipped |
| 最大 lazy chunk（settings） | 454 kB raw / 109 kB gzipped  |
| 懒加载路由数                  | 15 条                         |
| angular.json budget     | 未显式配置（默认警告阈值 500 kB initial） |

