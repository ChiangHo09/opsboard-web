// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Customers is the golang structure of table customers for DAO operations like Where/Data.
type Customers struct {
	g.Meta        `orm:"table:customers, do:true"`
	CustomerId    any         //
	RegionCode    any         // 关联行政区划代码
	CustomerName  any         // 客户名称
	ContactPerson any         //
	ContactPhone  any         //
	Note          any         //
	CreatedAt     *gtime.Time //
	UpdatedAt     *gtime.Time //
	Version       any         // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
