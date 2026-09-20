// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Todos is the golang structure of table todos for DAO operations like Where/Data.
type Todos struct {
	g.Meta     `orm:"table:todos, do:true"`
	TodoId     any         // 待办事项ID
	CustomerId any         // 关联客户ID
	Content    any         // 待办内容 (富文本HTML)
	Status     any         // 完成状态
	CreatedAt  *gtime.Time // 创建时间
	UpdatedAt  *gtime.Time // 更新时间
	Version    any         // 乐观锁版本号
}
