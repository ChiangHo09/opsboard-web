// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
)

// MaintenanceTargets is the golang structure of table maintenance_targets for DAO operations like Where/Data.
type MaintenanceTargets struct {
	g.Meta     `orm:"table:maintenance_targets, do:true"`
	Id         any //
	TaskId     any // 关联的维护任务ID
	TargetType any // 目标类型：SERVER, PROJECT, CUSTOMER 等
	TargetId   any // 目标的唯一标识ID
	TargetName any // 目标的直观名称，用于脱离联表查询直接在界面展示
}
