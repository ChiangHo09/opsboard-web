// @file internal/logic/logic.go
// @description 逻辑层入口，用于统一导入所有逻辑实现，确保 init() 方法被执行。
// @modification
//   - [Import]: 注册 permission 逻辑。

package logic

import (
	_ "opsboard-backend/internal/logic/audit"
	_ "opsboard-backend/internal/logic/auth" // [Fix]: 修复 Auth 未注册导致的 panic
	_ "opsboard-backend/internal/logic/changelog"
	_ "opsboard-backend/internal/logic/customer"
	_ "opsboard-backend/internal/logic/dashboard"
	_ "opsboard-backend/internal/logic/error_log" // [New] 注册错误日志逻辑
	_ "opsboard-backend/internal/logic/excel"     // [Fix] 注册 excel 逻辑
	_ "opsboard-backend/internal/logic/maintenance"
	_ "opsboard-backend/internal/logic/permission" // [New] 注册权限逻辑
	_ "opsboard-backend/internal/logic/project"
	_ "opsboard-backend/internal/logic/security"
	_ "opsboard-backend/internal/logic/server"
	_ "opsboard-backend/internal/logic/sql_tool" // [New] 注册 SQL 查询工具逻辑
	_ "opsboard-backend/internal/logic/sys_code"
	_ "opsboard-backend/internal/logic/ticket"
	_ "opsboard-backend/internal/logic/todo"
	_ "opsboard-backend/internal/logic/user"
	_ "opsboard-backend/internal/logic/version_log"
)
