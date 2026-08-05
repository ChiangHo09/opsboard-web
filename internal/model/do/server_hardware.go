// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// ServerHardware is the golang structure of table server_hardware for DAO operations like Where/Data.
type ServerHardware struct {
	g.Meta         `orm:"table:server_hardware, do:true"`
	Id             any         //
	ServerId       any         // 外键，关联服务器ID
	ProcessorModel any         // 处理器型号 (例如: Intel(R) Xeon(R) Gold 6248R @ 3.00GHz)
	MemoryValue    any         // 内存大小数值
	MemoryUnit     any         // 内存大小单位 (GB / TB)
	DiskTotalValue any         // 总磁盘容量数值
	DiskTotalUnit  any         // 总磁盘容量单位 (GB / TB)
	CreatedAt      *gtime.Time //
	UpdatedAt      *gtime.Time //
}
