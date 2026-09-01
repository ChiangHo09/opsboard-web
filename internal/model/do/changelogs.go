// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Changelogs is the golang structure of table changelogs for DAO operations like Where/Data.
type Changelogs struct {
	g.Meta         `orm:"table:changelogs, do:true"`
	LogId          any         //
	CustomerId     any         //
	ProjectId      any         // 所属项目ID
	PublisherId    any         // 发布人ID
	OperatorId     any         // 操作人ID (点击完成的人)
	UpdateTime     *gtime.Time //
	UpdateType     any         // 更新类型 (对应 sys_code: changelog_type)
	UpdateContent  any         //
	Status         any         // 状态 (对应 sys_code: task_status)
	CompletionTime *gtime.Time //
	CreatedAt      *gtime.Time //
	UpdatedAt      *gtime.Time //
	Version        any         // 乐观锁版本号
}
