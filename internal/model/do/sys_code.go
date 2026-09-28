// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// SysCode is the golang structure of table sys_code for DAO operations like Where/Data.
type SysCode struct {
	g.Meta       `orm:"table:sys_code, do:true"`
	Id           any         // 主键
	CodeType     any         // 代码类型/分类 (如: maintenance_type)
	CodeTypeName any         // 代码类型名称 (如: 维护任务类型)
	CodeLabel    any         // 代码显示文本 (前端显示用)
	CodeValue    any         // 代码键值 (数据库存储用)
	Sort         any         // 排序
	CssClass     any         // 样式属性 (其他样式扩展)
	ListClass    any         // 表格回显样式 (如: primary, info等)
	Status       any         // 状态 (对应 sys_code: sys_status, 1:启用, 0:停用)
	Remark       any         // 备注
	CreatedAt    *gtime.Time // 创建时间
	UpdatedAt    *gtime.Time // 更新时间
	Version      any         // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
