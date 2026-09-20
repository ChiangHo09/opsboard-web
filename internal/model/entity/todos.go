// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Todos is the golang structure for table todos.
type Todos struct {
	TodoId     uint        `json:"todoId"     orm:"todo_id"     description:"待办事项ID"`
	CustomerId uint        `json:"customerId" orm:"customer_id" description:"关联客户ID"`
	Content    string      `json:"content"    orm:"content"    description:"待办内容 (富文本HTML)"`
	Status     string      `json:"status"     orm:"status"     description:"状态 (对应 sys_code: task_status)"`
	CreatedAt  *gtime.Time `json:"createdAt"  orm:"created_at"  description:"创建时间"`
	UpdatedAt  *gtime.Time `json:"updatedAt"  orm:"updated_at"  description:"更新时间"`
	Version    int         `json:"version"    orm:"version"    description:"乐观锁版本号"`
}
