// Package router 负责项目全量 API 路由的分发与聚合。
//
// @package router
// @file internal/router/router.go
// @description 定义系统所有的路由分组（如 Auth, User, Server 等），并挂载对应的业务控制器与公共中间件。
package router

import (
	"opsboard-backend/internal/controller"
	"opsboard-backend/internal/middleware"
	serviceMiddleware "opsboard-backend/internal/service/middleware"
	"time"

	"github.com/gogf/gf/v2/net/ghttp"
)

const (
	GlobalAPIRateLimit   = 100 // 全局 API 基础防 CC 限流
	AuthLoginRateLimit   = 20  // 登录接口限流
	AuthRefreshRateLimit = 60  // 令牌刷新接口限流
	ErrorReportRateLimit = 30  // 错误上报接口限流
)

// RegisterRoutes 注册所有 API 路由
func RegisterRoutes(group *ghttp.RouterGroup) {
	versionLogController := controller.NewVersionLogController()

	api := group.Group("/api")
	api.Middleware(middleware.SecurityHeaders)
	// [Security]: 移除基于 Origin hostname 的强校验(CSRF)
	// 因为系统使用纯 JWT(Header) 认证，且在 CORS 中已禁用 AllowCredentials(Cookie)，本身天然免疫常见跨站请求伪造
	// 这允许多 IP、跨网段、动静分离域名的直接访问。
	api.Middleware(middleware.RateLimit(GlobalAPIRateLimit, time.Minute)) // [Security]: 全局 API 基础防 CC 限流
	// [Security B-SEC-02]: 前端已废弃传输层 AES/RSA 握手，注销全局 EncryptionMiddleware 挂载。
	// 传输层加密由 HTTPS 承担，此处不再做应用层载荷加解密。
	// api.Middleware(serviceMiddleware.EncryptionMiddleware)
	{
		// 权限管理 (前置注册，确保优先级)
		// [Fix M3]: 读/写权限按细粒度拆分，替换原来的单一 settings:rbac gate
		api.Group("/permission", func(g *ghttp.RouterGroup) {
			g.Middleware(serviceMiddleware.AuthMiddleware)
			g.Middleware(middleware.OperationLog)
			// Read: 角色列表 & 权限树列表
			g.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("role:view"))
				g.GET("/roles", controller.GetRoles)
				g.GET("/list", controller.GetPermissions)
			})
			// Read: 角色详情权限分配
			g.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("role:view_detail"))
				g.GET("/role-permissions/:roleId", controller.GetRolePermissions)
			})
			// Write: 创建角色
			g.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("role:create"))
				g.POST("/roles", controller.CreateRole)
			})
			// Write: 角色状态启停
			g.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("role:enabled"))
				g.PUT("/roles/:roleId/status", controller.UpdateRoleStatus)
			})
			// Write: 更新角色权限分配
			g.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("role:update"))
				g.POST("/role-permissions", controller.UpdateRolePermissions)
			})
			// Write: 删除角色
			g.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("role:delete"))
				g.DELETE("/roles/:roleId", controller.DeleteRole)
			})
		})

		// 登录
		auth := api.Group("/auth")
		{
			auth.GET("/public-key", controller.GetPublicKey) // [New]: 获取加密公钥
			auth.GET("/challenge", controller.GetChallenge)  // [New]: 获取登录 Challenge（蜜罐+时间戳验证）

			auth.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RateLimit(AuthLoginRateLimit, time.Minute)) // [Fix]: 大幅放宽登录限流 (原 5 次过紧)
				g.POST("/login", controller.Login)
			})

			auth.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RateLimit(AuthRefreshRateLimit, time.Minute)) // [Fix]: 放宽刷新限流
				g.POST("/refresh", controller.RefreshToken)
			})

			// [New]: 会话续接接口，使用 refreshToken + 密码验证续接会话
			auth.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RateLimit(AuthLoginRateLimit, time.Minute))
				g.POST("/reauth", controller.Reauth)
			})

			// [New]: 安全锁定接口，前端会话超时触发，使 refresh token 失效
			auth.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RateLimit(AuthRefreshRateLimit, time.Minute))
				g.POST("/lock", controller.Lock)
			})
		}

		// 用户管理模块路由
		users := api.Group("/users")
		users.Middleware(serviceMiddleware.AuthMiddleware)
		users.Middleware(middleware.OperationLog)
		{
			users.GET("/me", controller.GetMe)
			users.PUT("/me", controller.UpdateMe)

			// 对于需要特定权限的路由，使用子组以确保中间件链条完整
			users.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("user:view"))
				g.GET("/list", controller.GetUserList)
			})
			users.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("user:view_detail", "user:view"))
				g.GET("/:id", controller.GetUserByID)
			})

			users.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("user:create"))
				// [关键修复]: 使用最原始的路径匹配，直接在组下绑定 POST
				g.POST("/", controller.CreateUser)
			})

			users.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("user:update"))
				g.PUT("/:id", controller.UpdateUser)

			})

			users.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("user:delete"))
				g.DELETE("/:id", controller.DeleteUser)
			})
		}

		// 服务器管理
		servers := api.Group("/servers")
		servers.Middleware(serviceMiddleware.AuthMiddleware)
		servers.Middleware(middleware.OperationLog)
		{
			// Read
			servers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("server:view"))
				g.GET("/list", controller.GetServerList)
			})
			servers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("server:view_detail", "server:view"))
				g.GET("/:id", controller.GetServerByID)
			})
			// Export with separate RateLimit
			servers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("server:export"))
				g.Middleware(middleware.RateLimit(3, time.Minute))
				g.GET("/export", controller.ExportServers)
			})
			// Create
			servers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("server:create"))
				g.POST("/", controller.CreateServer)
			})
			// Update
			servers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("server:update"))
				g.PUT("/:id", controller.UpdateServer)
			})
			// Delete
			servers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("server:delete"))
				g.DELETE("/:id", controller.DeleteServer)
			})
		}

		// 客户管理
		customers := api.Group("/customers")
		customers.Middleware(serviceMiddleware.AuthMiddleware)
		customers.Middleware(middleware.OperationLog)
		{
			// Read
			customers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("customer:view"))
				g.GET("/list", controller.GetCustomerList)
				g.GET("/regions", controller.GetAllRegions)
			})
			customers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("customer:view_detail", "customer:view"))
				g.GET("/:id", controller.GetCustomerByID)
			})
			// Create
			customers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("customer:create"))
				g.POST("/", controller.CreateCustomer)
			})
			// Update
			customers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("customer:update"))
				g.PUT("/:id", controller.UpdateCustomer)
			})
			// Delete
			customers.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("customer:delete"))
				g.DELETE("/:id", controller.DeleteCustomer)
			})
		}

		// 待办事项管理
		todos := api.Group("/todos")
		todos.Middleware(serviceMiddleware.AuthMiddleware)
		todos.Middleware(middleware.OperationLog)
		{
			// Read
			todos.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("todo:view"))
				g.GET("/list", controller.GetTodoList)
			})
			todos.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("todo:view_detail", "todo:view"))
				g.GET("/:id", controller.GetTodoByID)
			})
			// Create
			todos.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("todo:create"))
				g.POST("/", controller.CreateTodo)
			})
			// Update
			todos.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("todo:update"))
				g.PUT("/:id", controller.UpdateTodo)
				g.PUT("/:id/status", controller.ToggleTodoStatus)
			})
			// Delete
			todos.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("todo:delete"))
				g.DELETE("/:id", controller.DeleteTodo)
			})
		}

		// 项目管理
		projects := api.Group("/projects")
		projects.Middleware(serviceMiddleware.AuthMiddleware)
		projects.Middleware(middleware.OperationLog)
		{
			// Read
			projects.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("project:view"))
				g.GET("/list", controller.GetProjectList)
			})
			projects.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("project:view_detail", "project:view"))
				g.GET("/:id", controller.GetProjectByID)
			})
			// Create
			projects.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("project:create"))
				g.POST("/", controller.CreateProject)
			})
			// Update
			projects.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("project:update"))
				g.PUT("/:id", controller.UpdateProject)
			})
			// Delete
			projects.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("project:delete"))
				g.DELETE("/:id", controller.DeleteProject)
			})
		}

		// 更新日志
		changelogs := api.Group("/changelogs")
		changelogs.Middleware(serviceMiddleware.AuthMiddleware)
		changelogs.Middleware(middleware.OperationLog)
		{
			// Read (收紧权限，允许业务查看权或 Dashboard 访问权)
			changelogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("changelog:view", "menu:dashboard"))
				g.GET("/list", controller.GetChangelogList)
				g.GET("/stats", controller.GetChangelogStats)
			})
			changelogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("changelog:view_detail", "changelog:view", "menu:dashboard"))
				g.GET("/:id", controller.GetChangelogByID)
			})
			// Export with separate RateLimit
			changelogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("changelog:export"))
				g.Middleware(middleware.RateLimit(3, time.Minute))
				g.GET("/export", controller.ExportChangelogs)
			})
			// Create
			changelogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("changelog:create"))
				g.POST("/", controller.CreateChangelog)
			})
			// Update
			changelogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("changelog:update"))
				g.PUT("/:id", controller.UpdateChangelog)
				g.PUT("/:id/complete", controller.CompleteChangelog)
				g.PUT("/:id/uncomplete", controller.UncompleteChangelog)
			})
			// Delete
			changelogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("changelog:delete"))
				g.DELETE("/:id", controller.DeleteChangelog)
			})
		}

		// 维护任务
		maintenance := api.Group("/maintenance")
		maintenance.Middleware(serviceMiddleware.AuthMiddleware)
		maintenance.Middleware(middleware.OperationLog)
		{
			// Read (收紧权限，允许业务查看权或 Dashboard 访问权)
			maintenance.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("maintenance:view", "menu:dashboard"))
				g.GET("/list", controller.GetMaintenanceTaskList)
				g.GET("/stats", controller.GetMaintenanceStats)
			})
			maintenance.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("maintenance:view_detail", "maintenance:view", "menu:dashboard"))
				g.GET("/:id", controller.GetMaintenanceTaskByID)
			})
			// Export with separate RateLimit
			maintenance.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("maintenance:export"))
				g.Middleware(middleware.RateLimit(3, time.Minute))
				g.GET("/export", controller.ExportMaintenanceTasks)
			})
			// Create
			maintenance.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("maintenance:create"))
				g.POST("/", controller.CreateMaintenanceTask)
			})
			// Update
			maintenance.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("maintenance:update"))
				g.PUT("/:id", controller.UpdateMaintenanceTask)
				g.PUT("/:id/complete", controller.CompleteMaintenanceTask)
				g.PUT("/:id/uncomplete", controller.UncompleteMaintenanceTask)
			})
			// Delete
			maintenance.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("maintenance:delete"))
				g.DELETE("/:id", controller.DeleteMaintenanceTask)
			})
		}

		// 工单
		tickets := api.Group("/tickets")
		tickets.Middleware(serviceMiddleware.AuthMiddleware)
		tickets.Middleware(middleware.OperationLog)
		{
			tickets.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("ticket:view"))
				g.GET("/list", controller.GetTicketList)
			})
			tickets.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("ticket:view_detail", "ticket:view"))
				g.GET("/:id", controller.GetTicketByID)
			})
		}

		// 统计
		dashboard := api.Group("/dashboard")
		dashboard.Middleware(serviceMiddleware.AuthMiddleware)
		dashboard.Middleware(middleware.OperationLog)
		{
			dashboard.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("menu:dashboard", "menu:stats"))
				g.GET("/stats", controller.GetDashboardStats)
			})
		}

		// 版本日志
		versionLogs := api.Group("/version-logs")
		versionLogs.Middleware(serviceMiddleware.AuthMiddleware)
		versionLogs.Middleware(middleware.OperationLog)
		{
			// Read
			versionLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("version_log:view"))
				g.GET("/list", versionLogController.GetAllVersionLogs)
			})
			versionLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresAnyPermission("version_log:view_detail", "version_log:view"))
				g.GET("/:id", versionLogController.GetVersionLog)
			})
			// Create
			versionLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("version_log:create"))
				g.POST("/", versionLogController.CreateVersionLog)
			})
			// Update
			versionLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("version_log:update"))
				g.PUT("/:id", versionLogController.UpdateVersionLog)
			})
			// Delete
			versionLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("version_log:delete"))
				g.DELETE("/:id", versionLogController.DeleteVersionLog)
			})
		}

		// 审计日志
		auditLogs := api.Group("/audit-logs")
		auditLogs.Middleware(serviceMiddleware.AuthMiddleware)
		auditLogs.Middleware(middleware.OperationLog)
		{
			auditLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("settings:logs"))
				g.GET("/list", controller.GetAuditLogList)
				g.GET("/:id", controller.GetAuditLog)
			})
		}

		// 错误日志
		errorLogs := api.Group("/error-logs")
		{
			// Report: 免登录（登录前的错误也要能收集），独立限流
			errorLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RateLimit(ErrorReportRateLimit, time.Minute))
				g.POST("/report", controller.ReportError)
			})
			// Read
			errorLogs.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(serviceMiddleware.AuthMiddleware)
				g.Middleware(middleware.OperationLog)
				g.Middleware(middleware.RequiresPermission("settings:errors"))
				g.GET("/list", controller.GetErrorLogs)
				g.GET("/detail", controller.GetErrorLogDetail)
			})
		}

		// 安全操作（密钥轮转等）
		security := api.Group("/security")
		security.Middleware(serviceMiddleware.AuthMiddleware)
		security.Middleware(middleware.OperationLog)
		{
			security.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("settings:dev"))
				g.POST("/rotate-keys", controller.RotateKeys)
			})
		}

		// SQL 查询工具（实验性功能）
		sqlTool := api.Group("/sql-tool")
		sqlTool.Middleware(serviceMiddleware.AuthMiddleware)
		sqlTool.Middleware(middleware.OperationLog)
		{
			// 查询/取消/元数据/连接信息
			sqlTool.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("sql:query"))
				g.POST("/query", controller.SqlToolQuery)
				g.POST("/cancel", controller.SqlToolCancel)
				g.GET("/meta", controller.SqlToolGetMeta)
				g.GET("/refresh", controller.SqlToolRefreshMeta)
				g.GET("/connection", controller.SqlToolConnection)
			})
			// 数据编辑/批量/导出审计
			sqlTool.Group("/", func(g *ghttp.RouterGroup) {
				g.Middleware(middleware.RequiresPermission("sql:edit"))
				g.POST("/data/insert", controller.SqlToolInsertData)
				g.POST("/data/update", controller.SqlToolUpdateData)
				g.POST("/data/delete", controller.SqlToolDeleteData)
				g.POST("/data/bulk-update", controller.SqlToolBulkUpdate)
				g.POST("/export-audit", controller.SqlToolExportAudit)
			})
		}

		// 数据字典/系统代码
		api.Group("/sys-codes", func(g *ghttp.RouterGroup) {
			// [Fix]: GoFrame 严格路由必须挂载内置的响应解析中间件，否则无法向客户端写入 JSON 和 Code Wrapper。
			g.Middleware(ghttp.MiddlewareHandlerResponse)
			g.Middleware(serviceMiddleware.AuthMiddleware)
			g.Middleware(middleware.OperationLog)

			// 对于增删改操作进行权限拦截
			g.Middleware(func(r *ghttp.Request) {
				if r.Method == "POST" || r.Method == "PUT" || r.Method == "DELETE" {
					middleware.RequiresPermission("settings:syscode")(r)
				} else {
					r.Middleware.Next()
				}
			})

			g.Bind(&controller.SysCode)
		})
	}
}
