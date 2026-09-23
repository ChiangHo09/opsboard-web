// Package v1 系统代码模块 API 协议定义。
//
// @package v1
// @file api/sys_code/v1/sys_code.go
// @description 定义系统数据字典、分类代码及配置项管理的请求与响应结构。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetSysCodeByTypeReq struct {
	g.Meta   `path:"/type/:codeType" method:"get" tags:"SysCode" summary:"获取某种编码类型下的选项列表"`
	CodeType string `json:"codeType" in:"path" v:"required#代码类型不能为空"`
}

type GetSysCodeByTypeRes struct {
	Data []entity.SysCode `json:"data"`
}

type GetSysCodeListReq struct {
	g.Meta `path:"/" method:"get" tags:"SysCode" summary:"获取系统代码项列表"`
	Page   int    `json:"page" in:"query" d:"1" description:"页码"`
	Size   int    `json:"size" in:"query" d:"15" description:"每页数量"`
	Type   string `json:"type" in:"query" description:"代码类型过滤"`
	Name   string `json:"name" in:"query" description:"代码名称过滤"`
	Label  string `json:"label" in:"query" description:"显示标签过滤"`
	Value  string `json:"value" in:"query" description:"存储键值过滤"`
}

type GetSysCodeListRes struct {
	Data  []entity.SysCode `json:"data"`
	Total int              `json:"total"`
}

type CreateSysCodeReq struct {
	g.Meta       `path:"/" method:"post" tags:"SysCode" summary:"创建系统代码项"`
	CodeType     string `json:"codeType" v:"required#代码类型不能为空"`
	CodeTypeName string `json:"codeTypeName"`
	CodeLabel    string `json:"codeLabel" v:"required#代码显示文本不能为空"`
	CodeValue    string `json:"codeValue" v:"required#代码键值不能为空"`
	Sort         int    `json:"sort"`
	Status       string `json:"status" d:"0"`
	Remark       string `json:"remark"`
	CssClass     string `json:"cssClass"`
	ListClass    string `json:"listClass"`
}

type CreateSysCodeRes struct {
	Id int64 `json:"id"`
}

type UpdateSysCodeReq struct {
	g.Meta       `path:"/:id" method:"put" tags:"SysCode" summary:"更新系统代码项"`
	Id           int64  `json:"id" in:"path" v:"required"`
	CodeType     string `json:"codeType"`
	CodeTypeName string `json:"codeTypeName"`
	CodeLabel    string `json:"codeLabel"`
	CodeValue    string `json:"codeValue"`
	Sort         int    `json:"sort"`
	Status       string `json:"status"`
	Remark       string `json:"remark"`
	CssClass     string `json:"cssClass"`
	ListClass    string `json:"listClass"`
	Version      *int   `json:"version"`
}

type UpdateSysCodeRes struct {
	// 保存后的新版本号（version），前端需用它覆盖本地版本，否则下次保存会误报乐观锁冲突
	Version int `json:"version"`
}

type DeleteSysCodeReq struct {
	g.Meta `path:"/:id" method:"delete" tags:"SysCode" summary:"删除系统代码项"`
	Id     int64 `json:"id" in:"path" v:"required"`
}

type DeleteSysCodeRes struct{}

type GetSysCodeReq struct {
	g.Meta `path:"/:id" method:"get" tags:"SysCode" summary:"获取单个系统代码项详情"`
	Id     int64 `json:"id" in:"path" v:"required#代码ID不能为空"`
}

type GetSysCodeRes struct {
	*entity.SysCode
}

type GetDistinctTypesReq struct {
	g.Meta `path:"/distinct-types" method:"get" tags:"SysCode" summary:"获取所有唯一的代码类别及匹配的名称"`
}

type SysCodeTypeItem struct {
	CodeType     string `json:"codeType"`
	CodeTypeName string `json:"codeTypeName"`
}

type GetDistinctTypesRes struct {
	Data []SysCodeTypeItem `json:"data"`
}

type GetMaxSortReq struct {
	g.Meta   `path:"/max-sort/:codeType" method:"get" tags:"SysCode" summary:"获取指定代码类别下的最大排序号"`
	CodeType string `json:"codeType" in:"path" v:"required"`
}

type GetMaxSortRes struct {
	MaxSort int `json:"maxSort"`
}
