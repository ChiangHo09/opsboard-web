// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// ServerHardware is the golang structure for table server_hardware.
type ServerHardware struct {
	Id             uint        `json:"id"             orm:"id"               ` //
	ServerId       uint        `json:"serverId"       orm:"server_id"        ` // 外键，关联服务器ID
	ProcessorModel string      `json:"processorModel" orm:"processor_model"  ` // 处理器型号 (例如: Intel(R) Xeon(R) Gold 6248R @ 3.00GHz)
	MemoryValue    float64     `json:"memoryValue"    orm:"memory_value"     ` // 内存大小数值
	MemoryUnit     string      `json:"memoryUnit"     orm:"memory_unit"      ` // 内存大小单位 (GB / TB)
	DiskTotalValue float64     `json:"diskTotalValue" orm:"disk_total_value" ` // 总磁盘容量数值
	DiskTotalUnit  string      `json:"diskTotalUnit"  orm:"disk_total_unit"  ` // 总磁盘容量单位 (GB / TB)
	CreatedAt      *gtime.Time `json:"createdAt"      orm:"created_at"       ` //
	UpdatedAt      *gtime.Time `json:"updatedAt"      orm:"updated_at"       ` //
}
