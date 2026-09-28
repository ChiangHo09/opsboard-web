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
	g.Meta        `orm:"table:changelogs, do:true"`
	LogId         any         //
	CustomerId    any         //
	ProjectId     any         // 所属项目ID
	UpdateTime    *gtime.Time //
	UpdateType    any         // 更新类型 (对应 sys_code: changelog_type)
	UpdateContent any         //
	Status        any         // 状态 (对应 sys_code: task_status)
	CreatedAt     *gtime.Time //
	UpdatedAt     *gtime.Time //
	Version       any         // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
