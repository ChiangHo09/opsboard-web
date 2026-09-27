// Package customer 实现客户相关的业务逻辑处理。
//
// @package customer
// @file internal/logic/customer/customer.go
// @description 实现客户资料管理、地区分级维护及多级关联逻辑。
package customer

import (
	"context"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/os/gcache"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/gogf/gf/v2/util/gconv"
)

type sCustomer struct {
	cache *gcache.Cache
}

func init() {
	service.RegisterCustomer(New())
}

func New() service.ICustomer {
	return &sCustomer{
		cache: gcache.New(),
	}
}

/**
 * @file customer.go
 * @description 实现客户资料管理、地区分级维护及多级关联逻辑。
 * @modification
 * - [Refactor]: 迁移关联逻辑，使用 RegionCode (行政区划代码) 代替 RegionId 作为关联键。
 * - [Refactor]: 优化查询语句，确保多表关联时 RegionCode 字段指向正确。
 */

func (s *sCustomer) GetPaginatedCustomers(ctx context.Context, page, pageSize int, params model.CustomerSearchParams) (*model.PaginatedCustomersResult, error) {
	var customers []entity.CustomerWithDetails
	var total int

	m := dao.Customers.Ctx(ctx).As("c").
		LeftJoin(dao.Regions.Table()+" r", "c."+dao.Customers.Columns().RegionCode+" = r."+dao.Regions.Columns().RegionCode)

	if params.CustomerName != "" {
		m = m.WhereLike("c."+dao.Customers.Columns().CustomerName, "%"+params.CustomerName+"%")
	}
	if params.RegionName != "" {
		m = m.WhereLike("r."+dao.Regions.Columns().RegionName, "%"+params.RegionName+"%")
	}
	if params.ContactPerson != "" {
		m = m.WhereLike("c."+dao.Customers.Columns().ContactPerson, "%"+params.ContactPerson+"%")
	}
	if params.Keyword != "" {
		m = m.Where("(c."+dao.Customers.Columns().CustomerName+" LIKE ? OR r."+dao.Regions.Columns().RegionName+" LIKE ? OR c."+dao.Customers.Columns().ContactPerson+" LIKE ?)",
			"%"+params.Keyword+"%", "%"+params.Keyword+"%", "%"+params.Keyword+"%")
	}

	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	err = m.
		Fields("c.*, r."+dao.Regions.Columns().RegionName).
		Page(page, pageSize).
		Order("r." + dao.Regions.Columns().RegionCode + " ASC, c." + dao.Customers.Columns().CustomerId + " ASC").
		Scan(&customers)

	if err != nil {
		return nil, err
	}

	if customers == nil {
		customers = make([]entity.CustomerWithDetails, 0)
	}

	return &model.PaginatedCustomersResult{
		Total: total,
		Data:  customers,
	}, nil
}

// GetCustomerByID 根据 ID 获取客户详情
func (s *sCustomer) GetCustomerByID(ctx context.Context, id string) (*entity.CustomerWithDetails, error) {
	var customer entity.CustomerWithDetails
	err := dao.Customers.Ctx(ctx).As("c").
		LeftJoin(dao.Regions.Table()+" r", "c."+dao.Customers.Columns().RegionCode+" = r."+dao.Regions.Columns().RegionCode).
		Fields("c.*, r."+dao.Regions.Columns().RegionName).
		Where("c."+dao.Customers.Columns().CustomerId, id).
		Scan(&customer)

	if err != nil {
		return nil, err
	}

	if customer.CustomerId == 0 {
		return nil, codes.CustomerNotFound
	}

	return &customer, nil
}

// CreateCustomer 创建客户
func (s *sCustomer) CreateCustomer(ctx context.Context, customer *entity.Customers) error {
	customer.CustomerName = utility.StripHTML(customer.CustomerName)
	customer.ContactPerson = utility.StripHTML(customer.ContactPerson)

	return dao.Customers.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Customers.Ctx(ctx).Data(customer).OmitEmpty().Insert()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.CustomerAlreadyExists
			}
			return err
		}
		return nil
	})
}

// UpdateCustomer 更新客户信息
func (s *sCustomer) UpdateCustomer(ctx context.Context, id string, updates map[string]interface{}) (int, error) {
	var clientVersion *int
	if val, ok := updates["version"]; ok && val != nil {
		v := gconv.Int(val)
		clientVersion = &v
		delete(updates, "version")
	}

	if val, ok := updates["customerName"].(string); ok {
		updates["customerName"] = utility.StripHTML(val)
	}
	if val, ok := updates["contactPerson"].(string); ok {
		updates["contactPerson"] = utility.StripHTML(val)
	}

	newVersion := utility.NextVersion(clientVersion)
	if newVersion > 0 {
		updates[utility.VersionColumn] = newVersion
	}

	var result int
	err := dao.Customers.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query, locked := utility.ApplyVersionLock(
			dao.Customers.Ctx(ctx).Where(dao.Customers.Columns().CustomerId, id),
			dao.Customers.Columns().Version, clientVersion,
		)

		res, err := query.Data(updates).Update()
		if err != nil {
			if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
				return codes.CustomerAlreadyExists
			}
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}
		result = newVersion
		return nil
	})
	return result, err
}

// DeleteCustomerByID 删除客户
func (s *sCustomer) DeleteCustomerByID(ctx context.Context, id string) error {
	return dao.Customers.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Customers.Ctx(ctx).Where(dao.Customers.Columns().CustomerId, id).Delete()
		return err
	})
}

// GetAllRegions 获取所有地区
func (s *sCustomer) GetAllRegions(ctx context.Context) ([]entity.Regions, error) {
	cacheKey := "all_regions"

	if v, _ := s.cache.Get(ctx, cacheKey); !v.IsNil() {
		var cachedRegions []entity.Regions
		if err := v.Structs(&cachedRegions); err == nil {
			return cachedRegions, nil
		}
	}

	var regions []entity.Regions
	err := dao.Regions.Ctx(ctx).Order(dao.Regions.Columns().RegionCode + " ASC").Scan(&regions)
	if err != nil {
		return nil, err
	}
	if regions == nil {
		regions = make([]entity.Regions, 0)
	}

	if err == nil {
		_ = s.cache.Set(ctx, cacheKey, regions, gtime.H*24) // 区域数据极少变动，缓存 24 小时
	}

	return regions, nil
}
