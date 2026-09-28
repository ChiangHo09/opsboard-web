// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Projects is the golang structure for table projects.
type Projects struct {
	ProjectId      uint        `json:"projectId"      orm:"project_id"      ` //
	CustomerId     uint        `json:"customerId"     orm:"customer_id"     ` // 所属客户ID
	ProjectName    string      `json:"projectName"    orm:"project_name"    ` // 项目名称
	Description    string      `json:"description"    orm:"description"     ` // 项目描述
	DeploymentType string      `json:"deploymentType" orm:"deployment_type" ` // 部署类型 (对应 sys_code: project_deployment_type)
	CreatedAt      *gtime.Time `json:"createdAt"      orm:"created_at"      ` //
	UpdatedAt      *gtime.Time `json:"updatedAt"      orm:"updated_at"      ` //
	Version        int         `json:"version"        orm:"version"         ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
