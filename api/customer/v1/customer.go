// Package v1 客户模块 API 协议定义。
//
// @package v1
// @file api/customer/v1/customer.go
// @description 定义客户档案管理、地区分级筛选及客户详情查询的请求与响应结构。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetCustomerListReq struct {
	g.Meta        `path:"/customers/list" method:"get" tags:"Customer" summary:"获取客户列表"`
	Page          int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize      int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	CustomerName  string `json:"customerName"`
	RegionName    string `json:"regionName"`
	ContactPerson string `json:"contactPerson"`
	Keyword       string `json:"keyword"`
}

type GetCustomerListRes struct {
	Total int                          `json:"total"`
	Data  []entity.CustomerWithDetails `json:"data"`
}

type GetCustomerByIDReq struct {
	g.Meta `path:"/customers/:id" method:"get" tags:"Customer" summary:"获取客户详情"`
	ID     string `json:"id" v:"required#客户ID不能为空"`
}

type GetCustomerByIDRes struct {
	*entity.CustomerWithDetails
}

/**
 * @file customer.go
 * @description 定义客户档案管理、地区分级筛选及客户详情查询的请求与响应结构。
 * @modification
 * - [Refactor]: 将 RegionId (int) 替换为 RegionCode (string)，以支持行政区划代码关联。
 */

// CreateCustomerReq 创建客户请求
type CreateCustomerReq struct {
	g.Meta        `path:"/customers" method:"post" tags:"Customer" summary:"创建客户"`
	CustomerName  string `json:"customerName" v:"required#客户名称不能为空"`
	RegionCode    string `json:"regionCode" v:"required#请选择所属地区"`
	ContactPerson string `json:"contactPerson"`
	ContactPhone  string `json:"contactPhone"`
	Note          string `json:"note"`
}

type CreateCustomerRes struct {
	*entity.Customers
}

// UpdateCustomerReq 更新客户请求
type UpdateCustomerReq struct {
	g.Meta        `path:"/customers/:id" method:"put" tags:"Customer" summary:"更新客户"`
	ID            string `json:"id" v:"required#客户ID不能为空"`
	CustomerName  string `json:"customerName" v:"required#客户名称不能为空"`
	RegionCode    string `json:"regionCode" v:"required#请选择所属地区"`
	ContactPerson string `json:"contactPerson"`
	ContactPhone  string `json:"contactPhone"`
	Note          string `json:"note"`
	Version       *int   `json:"version"`
}

type UpdateCustomerRes struct {
	// 保存后的新版本号（version），前端需用它覆盖本地版本，否则下次保存会误报乐观锁冲突
	Version int `json:"version"`
}

type DeleteCustomerReq struct {
	g.Meta `path:"/customers/:id" method:"delete" tags:"Customer" summary:"删除客户"`
	ID     string `json:"id" v:"required#客户ID不能为空"`
}

type DeleteCustomerRes struct{}

type GetAllRegionsReq struct {
	g.Meta `path:"/customers/regions" method:"get" tags:"Customer" summary:"获取所有地区列表"`
}

type GetAllRegionsRes struct {
	Data []entity.Regions `json:"data"`
}
