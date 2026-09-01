// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Projects is the golang structure for table projects.
type Projects struct {
	ProjectId      uint        `json:"projectId"      orm:"project_id"      description:""`
	CustomerId     uint        `json:"customerId"     orm:"customer_id"     description:"所属客户ID"`
	ProjectName    string      `json:"projectName"    orm:"project_name"    description:"项目名称"`
	Description    string      `json:"description"    orm:"description"     description:"项目描述"`
	DeploymentType string      `json:"deploymentType" orm:"deployment_type" description:"部署类型 (对应 sys_code: project_deployment_type)"`
	CreatedAt      *gtime.Time `json:"createdAt"      orm:"created_at"      description:""`
	UpdatedAt      *gtime.Time `json:"updatedAt"      orm:"updated_at"      description:""`
	Version        int         `json:"version"        orm:"version"         description:"乐观锁版本号"`
}
