// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Todos is the golang structure for table todos.
type Todos struct {
	TodoId     uint        `json:"todoId"     orm:"todo_id"     ` // 待办事项ID
	CustomerId uint        `json:"customerId" orm:"customer_id" ` // 关联客户ID
	Content    string      `json:"content"    orm:"content"     ` // 待办内容 (富文本HTML)
	Status     string      `json:"status"     orm:"status"      ` // 状态 (对应 sys_code: task_status)
	CreatedAt  *gtime.Time `json:"createdAt"  orm:"created_at"  ` // 创建时间
	UpdatedAt  *gtime.Time `json:"updatedAt"  orm:"updated_at"  ` // 更新时间
	Version    int         `json:"version"    orm:"version"     ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
