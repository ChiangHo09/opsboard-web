// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
)

type (
	ICustomer interface {
		GetPaginatedCustomers(ctx context.Context, page int, pageSize int, params model.CustomerSearchParams) (*model.PaginatedCustomersResult, error)
		// GetCustomerByID 根据 ID 获取客户详情
		GetCustomerByID(ctx context.Context, id string) (*entity.CustomerWithDetails, error)
		// CreateCustomer 创建客户
		CreateCustomer(ctx context.Context, customer *entity.Customers) error
		// UpdateCustomer 更新客户信息
		UpdateCustomer(ctx context.Context, id string, updates map[string]interface{}) (int, error)
		// DeleteCustomerByID 删除客户
		DeleteCustomerByID(ctx context.Context, id string) error
		// GetAllRegions 获取所有地区
		GetAllRegions(ctx context.Context) ([]entity.Regions, error)
	}
)

var (
	localCustomer ICustomer
)

func Customer() ICustomer {
	if localCustomer == nil {
		panic("implement not found for interface ICustomer, forgot register?")
	}
	return localCustomer
}

func RegisterCustomer(i ICustomer) {
	localCustomer = i
}
