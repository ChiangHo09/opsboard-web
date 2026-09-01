// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Maintenance is the golang structure of table maintenance for DAO operations like Where/Data.
type Maintenance struct {
	g.Meta          `orm:"table:maintenance, do:true"`
	TaskId          any         //
	TaskName        any         //
	TaskType        any         // 任务类型 (对应 sys_code: maintenance_type)
	Status          any         // 状态 (对应 sys_code: task_status)
	ExecutionTime   *gtime.Time //
	CompletionTime  *gtime.Time //
	BackupStartDate *gtime.Time // 备份内容起始日期
	BackupEndDate   *gtime.Time // 备份内容截止日期
	BackupPath      any         // 电子档案目录
	TaskDetail      any         // 任务详情 (富文本)
	PublisherId     any         // 发布人ID
	OperatorId      any         // 操作人ID
	CreatedAt       *gtime.Time //
	UpdatedAt       *gtime.Time //
	Version         any         // 乐观锁版本号
}
