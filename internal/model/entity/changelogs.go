// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Changelogs is the golang structure for table changelogs.
type Changelogs struct {
	LogId         uint        `json:"logId"         orm:"log_id"         ` //
	CustomerId    uint        `json:"customerId"    orm:"customer_id"    ` //
	ProjectId     uint        `json:"projectId"     orm:"project_id"     ` // 所属项目ID
	UpdateTime    *gtime.Time `json:"updateTime"    orm:"update_time"    ` //
	UpdateType    string      `json:"updateType"    orm:"update_type"    ` // 更新类型 (对应 sys_code: changelog_type)
	UpdateContent string      `json:"updateContent" orm:"update_content" ` //
	Status        string      `json:"status"        orm:"status"         ` // 状态 (对应 sys_code: task_status)
	CreatedAt     *gtime.Time `json:"createdAt"     orm:"created_at"     ` //
	UpdatedAt     *gtime.Time `json:"updatedAt"     orm:"updated_at"     ` //
	Version       int         `json:"version"       orm:"version"        ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
