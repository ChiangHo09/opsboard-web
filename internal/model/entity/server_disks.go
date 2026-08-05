// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// ServerDisks is the golang structure for table server_disks.
type ServerDisks struct {
	Id         uint        `json:"id"         orm:"id"          description:""`
	ServerId   uint        `json:"serverId"   orm:"server_id"   description:"外键，关联服务器ID"`
	DiskPath   string      `json:"diskPath"   orm:"disk_path"   description:"磁盘挂载点/盘符 (例如: /dev/sda1 或 C盘)"`
	UsedValue  float64     `json:"usedValue"  orm:"used_value"  description:"已用空间数值"`
	UsedUnit   string      `json:"usedUnit"   orm:"used_unit"   description:"已用空间单位 (GB / TB)"`
	TotalValue float64     `json:"totalValue" orm:"total_value" description:"总空间数值"`
	TotalUnit  string      `json:"totalUnit"  orm:"total_unit"  description:"总空间单位 (GB / TB)"`
	CreatedAt  *gtime.Time `json:"createdAt"  orm:"created_at"  description:""`
	UpdatedAt  *gtime.Time `json:"updatedAt"  orm:"updated_at"  description:""`
}
