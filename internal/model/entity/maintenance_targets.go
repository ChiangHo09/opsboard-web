// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

// MaintenanceTargets is the golang structure for table maintenance_targets.
type MaintenanceTargets struct {
	Id         uint   `json:"id"         orm:"id"          description:""`
	TaskId     uint   `json:"taskId"     orm:"task_id"     description:"关联的维护任务ID"`
	TargetType string `json:"targetType" orm:"target_type" description:"目标类型：SERVER, PROJECT, CUSTOMER 等"`
	TargetId   string `json:"targetId"   orm:"target_id"   description:"目标的唯一标识ID"`
	TargetName string `json:"targetName" orm:"target_name" description:"目标的直观名称，用于脱离联表查询直接在界面展示"`
}
