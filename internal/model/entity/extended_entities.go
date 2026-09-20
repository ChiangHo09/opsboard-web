// Package entity contains extended database entities.
package entity

// ServerWithDetails 扩展 Servers 实体，包含关联的客户名称和 ID 列表。
type ServerWithDetails struct {
	Servers
	CustomerName string          `json:"customerName" orm:"customer_name"`
	CustomerIds  []uint          `json:"customerIds"  orm:"-"` // 手动填充，支持多客户
	Hardware     *ServerHardware `json:"hardware" orm:"-"`     // 手动填充，硬件基本信息
	Disks        []ServerDisks   `json:"disks" orm:"-"`        // 手动填充，磁盘分区列表
	RoleName     string          `json:"roleName" orm:"role_name"`
	StatusName   string          `json:"statusName" orm:"status_name"`
}

// ChangelogWithDetails 扩展 Changelogs 实体，包含关联的客户名称和项目名称。
type ChangelogWithDetails struct {
	Changelogs
	CustomerName   string `json:"customerName"   orm:"customer_name"`
	ProjectName    string `json:"projectName"    orm:"project_name"`
	UpdateTypeName string `json:"updateTypeName" orm:"update_type_name"`
	StatusName     string `json:"statusName"     orm:"status_name"`
}

// MaintenanceTargetWithDetails 扩展 MaintenanceTargets 实体，包含关联的目标 IP。
type MaintenanceTargetWithDetails struct {
	MaintenanceTargets
	TargetIP string `json:"targetIp" orm:"target_ip"`
}

// MaintenanceWithDetails 扩展 Maintenance 实体。
type MaintenanceWithDetails struct {
	Maintenance
	TargetNames  string                         `json:"targetNames"   orm:"target_names"`
	CustomerName string                         `json:"customerName"  orm:"customer_name"`
	RegionName   string                         `json:"regionName"    orm:"region_name"`
	TaskTypeName string                         `json:"taskTypeName"  orm:"task_type_name"`
	StatusName   string                         `json:"statusName"    orm:"status_name"`
	Targets      []MaintenanceTargetWithDetails `json:"targets"       orm:"-"` // 手动填充，支持异构目标集合（含 IP）
}

// VTicketsWithDetails 扩展 VTickets 实体。
type VTicketsWithDetails struct {
	VTickets
	RegionName        string                         `json:"regionName"        orm:"region_name"`         // [New] 用于巡检工单打印第一个客户的地区
	OperationTypeName string                         `json:"operationTypeName" orm:"operation_type_name"` // [New] 更新工单操作类别标签
	Targets           []MaintenanceTargetWithDetails `json:"targets"           orm:"-"`                   // 手动填充，支持服务器 IP 显示
}

/**
 * @file extended_entities.go
 * @description 包含基于基础数据库实体的扩展结构，用于关联查询和 API 响应填充。
 * @modification
 * - [Refactor]: 移除 CustomerWithDetails 中的冗余 RegionCode 字段，改用嵌入式 Customers 的字段。
 */

// CustomerWithDetails 扩展 Customers 实体，包含关联的地区信息。
type CustomerWithDetails struct {
	Customers
	RegionName string `json:"regionName" orm:"region_name"`
}

// TodoWithDetails 扩展 Todos 实体，包含关联的客户与地区信息。
type TodoWithDetails struct {
	Todos
	CustomerName string `json:"customerName" orm:"customer_name"`
	RegionCode   string `json:"regionCode"   orm:"region_code"`
	RegionName   string `json:"regionName"   orm:"region_name"`
	StatusName   string `json:"statusName"   orm:"status_name"`
}

// ProjectWithDetails 扩展 Projects 实体，包含关联的客户名称和部署类型名称。
type ProjectWithDetails struct {
	Projects
	CustomerName       string `json:"customerName"       orm:"customer_name"`
	DeploymentTypeName string `json:"deploymentTypeName" orm:"deployment_type_name"`
}

// SysCodeTypeItem 用于存储去重后的代码类型及其名称
type SysCodeTypeItem struct {
	CodeType     string `json:"codeType"     orm:"code_type"`
	CodeTypeName string `json:"codeTypeName" orm:"code_type_name"`
}
