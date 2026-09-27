// Package controller 处理与客户相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/customer_controller.go
// @description 提供客户（Customer）的资料维护、地区管理及关联关系的 API 服务。
package controller

import (
	v1 "opsboard-backend/api/customer/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/gconv"
)

func GetCustomerList(r *ghttp.Request) {
	var req *v1.GetCustomerListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.CustomerSearchParams{
		CustomerName:  req.CustomerName,
		RegionName:    req.RegionName,
		ContactPerson: req.ContactPerson,
		Keyword:       req.Keyword,
	}

	result, err := service.Customer().GetPaginatedCustomers(r.Context(), req.Page, req.PageSize, params)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetCustomerByID 获取单个客户详情
func GetCustomerByID(r *ghttp.Request) {
	var req *v1.GetCustomerByIDReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	customer, err := service.Customer().GetCustomerByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}

	if customer == nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "未找到该客户"))
		return
	}

	response.Success(r, customer)
}

// CreateCustomer 创建新客户
func CreateCustomer(r *ghttp.Request) {
	var req *v1.CreateCustomerReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	// 转换为 entity 结构体
	var customer *entity.Customers
	if err := gconv.Struct(req, &customer); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "数据格式转换失败: "+err.Error()))
		return
	}

	if err := service.Customer().CreateCustomer(r.Context(), customer); err != nil {
		// [Fix]: 针对“已存在”类错误返回包装后的业务错误
		if strings.Contains(err.Error(), "已存在") {
			r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
			return
		}
		r.SetError(err)
		return
	}

	response.Success(r, customer)
}

// UpdateCustomer 更新客户信息
func UpdateCustomer(r *ghttp.Request) {
	var req *v1.UpdateCustomerReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	// 过滤掉不应更新的字段，转换为 map
	data := gconv.Map(req)
	delete(data, "id")
	delete(data, "v") // 移除 metadata 字段

	newVersion, err := service.Customer().UpdateCustomer(r.Context(), req.ID, data)
	if err != nil {
		if strings.Contains(err.Error(), "已存在") {
			r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
			return
		}
		r.SetError(err)
		return
	}

	response.Success(r, &v1.UpdateCustomerRes{Version: newVersion})
}

// DeleteCustomer 删除客户
func DeleteCustomer(r *ghttp.Request) {
	var req *v1.DeleteCustomerReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Customer().DeleteCustomerByID(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// GetAllRegions 获取所有地区
func GetAllRegions(r *ghttp.Request) {
	regions, err := service.Customer().GetAllRegions(r.Context())
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, regions)
}
