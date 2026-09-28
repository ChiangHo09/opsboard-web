// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Maintenance is the golang structure for table maintenance.
type Maintenance struct {
	TaskId          uint        `json:"taskId"          orm:"task_id"           ` //
	TaskName        string      `json:"taskName"        orm:"task_name"         ` //
	TaskType        string      `json:"taskType"        orm:"task_type"         ` // 任务类型 (对应 sys_code: maintenance_type)
	Status          string      `json:"status"          orm:"status"            ` // 状态 (对应 sys_code: task_status)
	ExecutionTime   *gtime.Time `json:"executionTime"   orm:"execution_time"    ` //
	BackupStartDate *gtime.Time `json:"backupStartDate" orm:"backup_start_date" ` // 备份内容起始日期
	BackupEndDate   *gtime.Time `json:"backupEndDate"   orm:"backup_end_date"   ` // 备份内容截止日期
	BackupPath      string      `json:"backupPath"      orm:"backup_path"       ` // 电子档案目录
	TaskDetail      string      `json:"taskDetail"      orm:"task_detail"       ` // 任务详情 (富文本)
	CreatedAt       *gtime.Time `json:"createdAt"       orm:"created_at"        ` //
	UpdatedAt       *gtime.Time `json:"updatedAt"       orm:"updated_at"        ` //
	Version         int         `json:"version"         orm:"version"           ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
