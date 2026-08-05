// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
)

// Regions is the golang structure of table regions for DAO operations like Where/Data.
type Regions struct {
	g.Meta      `orm:"table:regions, do:true"`
	RegionId    any //
	RegionCode  any // 行政区划代码
	RegionName  any // 地区名称
	ParentCode  any // 父级行政区划代码
	RegionLevel any //
	Description any //
}
