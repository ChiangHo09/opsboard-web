package model

import (
	"opsboard-backend/internal/model/entity"
)

// --- Common Types ---

// LogDetails 用于封装任意的日志详细记录数据结构
type LogDetails interface{}

// --- Audit ---

// AuditLogWithUser 在原始审计日志实体基础上，附加关联的操作用户信息
type AuditLogWithUser struct {
	entity.AuditLogs
	User *entity.Users `json:"user"`
}

// PaginatedAuditLogsResult 封装分页返回的审计日志结果集
type PaginatedAuditLogsResult struct {
	Total int                `json:"total"`
	Data  []AuditLogWithUser `json:"data"`
}

// --- ErrorLog ---

// ErrorLogSearchParams 用于错误日志列表接口的复合查询条件
type ErrorLogSearchParams struct {
	Source    string `json:"source"`
	Level     string `json:"level"`
	Keyword   string `json:"keyword"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
}

// ErrorLogWithUser 在错误日志实体基础上，附加关联用户的显示名
type ErrorLogWithUser struct {
	entity.ErrorLogs
	UserName string `json:"userName"`
}

// PaginatedErrorLogsResult 封装分页返回的错误日志结果集
type PaginatedErrorLogsResult struct {
	Total int                `json:"total"`
	Data  []ErrorLogWithUser `json:"data"`
}

// --- User ---

// PaginatedUsersResult 封装分页返回的用户列表结果集
type PaginatedUsersResult struct {
	Total int            `json:"total"`
	Data  []entity.Users `json:"data"`
}

// --- Project ---

// ProjectSearchParams 用于项目列表接口的复合查询条件
type ProjectSearchParams struct {
	CustomerID     uint   `json:"customerId"`
	ProjectName    string `json:"projectName"`
	CustomerName   string `json:"customerName"`
	DeploymentType string `json:"deploymentType"`
	Keyword        string `json:"keyword"`
}

// PaginatedProjectsResult 封装分页返回的项目列表结果集
type PaginatedProjectsResult struct {
	Total int                         `json:"total"`
	Data  []entity.ProjectWithDetails `json:"data"`
}

// --- Customer ---

// CustomerSearchParams 用于客户管理相关接口的复合查询参数
type CustomerSearchParams struct {
	CustomerName  string `json:"customerName"`
	RegionName    string `json:"regionName"`
	ContactPerson string `json:"contactPerson"`
	Keyword       string `json:"keyword"`
}

// PaginatedCustomersResult 封装分页返回的客户列表结果集
type PaginatedCustomersResult struct {
	Total int                          `json:"total"`
	Data  []entity.CustomerWithDetails `json:"data"`
}

// --- Todo ---

// TodoSearchParams 用于待办事项管理相关接口的复合查询参数
type TodoSearchParams struct {
	CustomerId   uint   `json:"customerId"`
	CustomerName string `json:"customerName"`
	Status       string `json:"status"`
	Keyword      string `json:"keyword"`
}

// PaginatedTodosResult 封装分页返回的待办事项列表结果集
type PaginatedTodosResult struct {
	Total int                      `json:"total"`
	Data  []entity.TodoWithDetails `json:"data"`
}

// --- Server ---

// ServerSearchParams 封装服务器列表搜索时的多维度过滤参数
type ServerSearchParams struct {
	ServerName   string `json:"serverName"`
	IP           string `json:"ip"`
	Role         string `json:"role"`
	CustomerName string `json:"customerName"`
	Status       string `json:"status"`
	Keyword      string `json:"keyword"`
}

// PaginatedServersResult 封装服务器分页查询的返回值结构
type PaginatedServersResult struct {
	Total int                        `json:"total"`
	Data  []entity.ServerWithDetails `json:"data"`
}

// --- Changelog ---

// ChangelogSearchParams 封装变更日志列表搜索时的过滤参数
type ChangelogSearchParams struct {
	ID            string `json:"id"`
	CustomerName  string `json:"customerName"`
	UpdateType    string `json:"updateType"`
	Status        string `json:"status"`
	StartTime     string `json:"startTime"`
	EndTime       string `json:"endTime"`
	UpdateContent string `json:"updateContent"`
	Keyword       string `json:"keyword"`
}

// ChangelogWithCustomer 封装了包含客户关联信息的变更日志结果对象
type ChangelogWithCustomer struct {
	entity.ChangelogWithDetails
}

// PaginatedChangelogsResult 封装了变更日志的分页返回数据集
type PaginatedChangelogsResult struct {
	Total int                           `json:"total"`
	Data  []entity.ChangelogWithDetails `json:"data"`
}

// --- VersionLog ---

// VersionLogSearchParams 封装版本更迭日志列表的查询参数
type VersionLogSearchParams struct {
	Version    string `json:"version"`
	StartTime  string `json:"startTime"`
	EndTime    string `json:"endTime"`
	LogContent string `json:"logContent"`
}

// PaginatedVersionLogsResult 封装了版本构建日志的分页返回体
type PaginatedVersionLogsResult struct {
	Total int                  `json:"total"`
	Data  []entity.VersionLogs `json:"data"`
}

// --- Maintenance ---

// MaintenanceSearchParams 封装工单与维护任务的高级查询模型参数
type MaintenanceSearchParams struct {
	ID        string `json:"id"`
	Type      string `json:"type"`
	Status    string `json:"status"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
	Target    string `json:"target"`
	Keyword   string `json:"keyword"`
}

// PaginatedMaintenanceTasksResult 封装维护工单的分页返回值
type PaginatedMaintenanceTasksResult struct {
	Total int                             `json:"total"`
	Data  []entity.MaintenanceWithDetails `json:"data"`
}

// DayCount 通用按日聚合计数项（date: yyyy-MM-dd）。
type DayCount struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

// --- Ticket ---

// TicketSearchParams 封装支持工单模块的列表搜索入参
type TicketSearchParams struct {
	CustomerName string `json:"customerName"`
	TicketType   string `json:"ticketType"`
	Status       string `json:"status"`
	StartTime    string `json:"startTime"`
	EndTime      string `json:"endTime"`
	Keyword      string `json:"keyword"`
}

// PaginatedTicketsResult 封装支持工单分页结果模型
type PaginatedTicketsResult struct {
	Total int                          `json:"total"`
	Data  []entity.VTicketsWithDetails `json:"data"`
}

// --- Dashboard ---

// RecentActivity 封装仪表盘中的最近更新活动子项
type RecentActivity struct {
	Id            string `json:"id"`
	CustomerName  string `json:"customerName"`
	UpdateContent string `json:"updateContent"`
	UpdateTime    string `json:"updateTime"`
	Status        string `json:"status"`
}

// DashboardStats 封装了首页仪表盘的核心统计数据看板表现层对象
type DashboardStats struct {
	ServerCount             int              `json:"serverCount"`
	WeeklyUpdates           int              `json:"weeklyUpdates"`
	PendingTickets          int              `json:"pendingTickets"`
	PendingChangelogs       int              `json:"pendingChangelogs"`
	PendingMaintenanceTasks int              `json:"pendingMaintenanceTasks"`
	PendingTodos            int              `json:"pendingTodos"`
	RecentActivities        []RecentActivity `json:"recentActivities"`
}

// --- Security ---

// RotateResult 密钥轮转操作的统计结果
type RotateResult struct {
	Total          int    `json:"total"`          // 扫描的数据总数
	Migrated       int    `json:"migrated"`       // 成功迁移到新密钥的数量
	AlreadyCurrent int    `json:"alreadyCurrent"` // 已经是当前主密钥加密的数量
	Failed         int    `json:"failed"`         // 迁移失败的数量
	Message        string `json:"message"`        // 操作结果提示信息
}
