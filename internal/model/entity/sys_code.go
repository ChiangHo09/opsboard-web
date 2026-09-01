// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// SysCode is the golang structure for table sys_code.
type SysCode struct {
	Id           int64       `json:"id"           orm:"id"             description:"主键"`
	CodeType     string      `json:"codeType"     orm:"code_type"      description:"代码类型/分类 (如: maintenance_type)"`
	CodeTypeName string      `json:"codeTypeName" orm:"code_type_name" description:"代码类型名称 (如: 维护任务类型)"`
	CodeLabel    string      `json:"codeLabel"    orm:"code_label"     description:"代码显示文本 (前端显示用)"`
	CodeValue    string      `json:"codeValue"    orm:"code_value"     description:"代码键值 (数据库存储用)"`
	Sort         int         `json:"sort"         orm:"sort"           description:"排序"`
	CssClass     string      `json:"cssClass"     orm:"css_class"      description:"样式属性 (其他样式扩展)"`
	ListClass    string      `json:"listClass"    orm:"list_class"     description:"表格回显样式 (如: primary, info等)"`
	Status       string      `json:"status"       orm:"status"         description:"状态 (对应 sys_code: sys_status)"`
	Remark       string      `json:"remark"       orm:"remark"         description:"备注"`
	CreatedAt    *gtime.Time `json:"createdAt"    orm:"created_at"     description:"创建时间"`
	UpdatedAt    *gtime.Time `json:"updatedAt"    orm:"updated_at"     description:"更新时间"`
	Version      int         `json:"version"      orm:"version"        description:"乐观锁版本号"`
}
