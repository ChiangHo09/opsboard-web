// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

// Regions is the golang structure for table regions.
type Regions struct {
	RegionId    uint   `json:"regionId"    orm:"region_id"    description:""`
	RegionCode  string `json:"regionCode"  orm:"region_code"  description:"行政区划代码"`
	RegionName  string `json:"regionName"  orm:"region_name"  description:"地区名称"`
	ParentCode  string `json:"parentCode"  orm:"parent_code"  description:"父级行政区划代码"`
	RegionLevel int    `json:"regionLevel" orm:"region_level" description:""`
	Description string `json:"description" orm:"description"  description:""`
}
