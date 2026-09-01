// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Maintenance is the golang structure for table maintenance.
type Maintenance struct {
	TaskId          uint        `json:"taskId"          orm:"task_id"           description:""`
	TaskName        string      `json:"taskName"        orm:"task_name"         description:""`
	TaskType        string      `json:"taskType"        orm:"task_type"         description:"任务类型 (对应 sys_code: maintenance_type)"`
	Status          string      `json:"status"          orm:"status"            description:"状态 (对应 sys_code: task_status)"`
	ExecutionTime   *gtime.Time `json:"executionTime"   orm:"execution_time"    description:""`
	CompletionTime  *gtime.Time `json:"completionTime"  orm:"completion_time"   description:""`
	BackupStartDate *gtime.Time `json:"backupStartDate" orm:"backup_start_date" description:"备份内容起始日期"`
	BackupEndDate   *gtime.Time `json:"backupEndDate"   orm:"backup_end_date"   description:"备份内容截止日期"`
	BackupPath      string      `json:"backupPath"      orm:"backup_path"       description:"电子档案目录"`
	TaskDetail      string      `json:"taskDetail"      orm:"task_detail"       description:"任务详情 (富文本)"`
	PublisherId     string      `json:"publisherId"     orm:"publisher_id"      description:"发布人ID"`
	OperatorId      string      `json:"operatorId"      orm:"operator_id"       description:"操作人ID"`
	CreatedAt       *gtime.Time `json:"createdAt"       orm:"created_at"        description:""`
	UpdatedAt       *gtime.Time `json:"updatedAt"       orm:"updated_at"        description:""`
	Version         int         `json:"version"         orm:"version"           description:"乐观锁版本号"`
}
