// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Customers is the golang structure for table customers.
type Customers struct {
	CustomerId    uint        `json:"customerId"    orm:"customer_id"    description:""`
	RegionCode    string      `json:"regionCode"    orm:"region_code"    description:"关联行政区划代码"`
	CustomerName  string      `json:"customerName"  orm:"customer_name"  description:"客户名称"`
	ContactPerson string      `json:"contactPerson" orm:"contact_person" description:""`
	ContactPhone  string      `json:"contactPhone"  orm:"contact_phone"  description:""`
	Note          string      `json:"note"          orm:"note"           description:""`
	CreatedAt     *gtime.Time `json:"createdAt"     orm:"created_at"     description:""`
	UpdatedAt     *gtime.Time `json:"updatedAt"     orm:"updated_at"     description:""`
	Version       int         `json:"version"       orm:"version"        description:"乐观锁版本号"`
}
