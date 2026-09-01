// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Changelogs is the golang structure for table changelogs.
type Changelogs struct {
	LogId          uint        `json:"logId"          orm:"log_id"          description:""`
	CustomerId     uint        `json:"customerId"     orm:"customer_id"     description:""`
	ProjectId      uint        `json:"projectId"      orm:"project_id"      description:"所属项目ID"`
	PublisherId    string      `json:"publisherId"    orm:"publisher_id"    description:"发布人ID"`
	OperatorId     string      `json:"operatorId"     orm:"operator_id"     description:"操作人ID (点击完成的人)"`
	UpdateTime     *gtime.Time `json:"updateTime"     orm:"update_time"     description:""`
	UpdateType     string      `json:"updateType"     orm:"update_type"     description:"更新类型 (对应 sys_code: changelog_type)"`
	UpdateContent  string      `json:"updateContent"  orm:"update_content"  description:""`
	Status         string      `json:"status"         orm:"status"          description:"状态 (对应 sys_code: task_status)"`
	CompletionTime *gtime.Time `json:"completionTime" orm:"completion_time" description:""`
	CreatedAt      *gtime.Time `json:"createdAt"      orm:"created_at"      description:""`
	UpdatedAt      *gtime.Time `json:"updatedAt"      orm:"updated_at"      description:""`
	Version        int         `json:"version"        orm:"version"         description:"乐观锁版本号"`
}
