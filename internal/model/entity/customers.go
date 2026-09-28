// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Customers is the golang structure for table customers.
type Customers struct {
	CustomerId    uint        `json:"customerId"    orm:"customer_id"    ` //
	RegionCode    string      `json:"regionCode"    orm:"region_code"    ` // 关联行政区划代码
	CustomerName  string      `json:"customerName"  orm:"customer_name"  ` // 客户名称
	ContactPerson string      `json:"contactPerson" orm:"contact_person" ` //
	ContactPhone  string      `json:"contactPhone"  orm:"contact_phone"  ` //
	Note          string      `json:"note"          orm:"note"           ` //
	CreatedAt     *gtime.Time `json:"createdAt"     orm:"created_at"     ` //
	UpdatedAt     *gtime.Time `json:"updatedAt"     orm:"updated_at"     ` //
	Version       int         `json:"version"       orm:"version"        ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
