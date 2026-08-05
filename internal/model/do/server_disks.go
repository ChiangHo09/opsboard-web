// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// ServerDisks is the golang structure of table server_disks for DAO operations like Where/Data.
type ServerDisks struct {
	g.Meta     `orm:"table:server_disks, do:true"`
	Id         any         //
	ServerId   any         // 外键，关联服务器ID
	DiskPath   any         // 磁盘挂载点/盘符 (例如: /dev/sda1 或 C盘)
	UsedValue  any         // 已用空间数值
	UsedUnit   any         // 已用空间单位 (GB / TB)
	TotalValue any         // 总空间数值
	TotalUnit  any         // 总空间单位 (GB / TB)
	CreatedAt  *gtime.Time //
	UpdatedAt  *gtime.Time //
}
