// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Projects is the golang structure of table projects for DAO operations like Where/Data.
type Projects struct {
	g.Meta         `orm:"table:projects, do:true"`
	ProjectId      any         //
	CustomerId     any         // 所属客户ID
	ProjectName    any         // 项目名称
	Description    any         // 项目描述
	DeploymentType any         // 部署类型 (对应 sys_code: project_deployment_type)
	CreatedAt      *gtime.Time //
	UpdatedAt      *gtime.Time //
	Version        any         // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
