// Package syscode 实现系统字典代码相关的业务逻辑处理。
//
// @package syscode
// @file internal/logic/sys_code/sys_code.go
// @description 实现系统代码（SysCode）的分类检索、详情管理及字典表维护。
package syscode

import (
	"context"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/os/gcache"
	"github.com/gogf/gf/v2/os/gtime"
)

type sSysCode struct {
	cache *gcache.Cache
}

func init() {
	service.RegisterSysCode(New())
}

func New() service.ISysCode {
	return &sSysCode{
		cache: gcache.New(),
	}
}

func (s *sSysCode) GetSysCodeByType(ctx context.Context, codeType string) ([]entity.SysCode, error) {
	cacheKey := "sys_code_" + codeType

	// 尝试从缓存中获取
	if v, _ := s.cache.Get(ctx, cacheKey); !v.IsNil() {
		var cachedList []entity.SysCode
		if err := v.Structs(&cachedList); err == nil {
			return cachedList, nil
		}
	}

	var codesList []entity.SysCode
	err := dao.SysCode.Ctx(ctx).
		Where(dao.SysCode.Columns().CodeType, codeType).
		Where(dao.SysCode.Columns().Status, "1").
		OrderAsc(dao.SysCode.Columns().Sort).
		Scan(&codesList)

	if codesList == nil {
		codesList = make([]entity.SysCode, 0)
	}

	if err == nil {
		// 查询成功则写入缓存，设置 1 小时过期
		_ = s.cache.Set(ctx, cacheKey, codesList, gtime.H)
	}

	return codesList, err
}

func (s *sSysCode) GetSysCodeList(ctx context.Context, page, size int, codeType, codeName, codeLabel, codeValue string) ([]entity.SysCode, int, error) {
	m := dao.SysCode.Ctx(ctx)

	if codeType != "" {
		m = m.WhereLike(dao.SysCode.Columns().CodeType, "%"+codeType+"%")
	}
	if codeName != "" {
		m = m.WhereLike(dao.SysCode.Columns().CodeTypeName, "%"+codeName+"%")
	}
	if codeLabel != "" {
		m = m.WhereLike(dao.SysCode.Columns().CodeLabel, "%"+codeLabel+"%")
	}
	if codeValue != "" {
		m = m.WhereLike(dao.SysCode.Columns().CodeValue, "%"+codeValue+"%")
	}

	total, err := m.Count()
	if err != nil {
		return nil, 0, err
	}

	var codesList []entity.SysCode
	err = m.Page(page, size).OrderDesc(dao.SysCode.Columns().CreatedAt).Scan(&codesList)

	if codesList == nil {
		codesList = make([]entity.SysCode, 0)
	}

	return codesList, total, err
}

func (s *sSysCode) CreateSysCode(ctx context.Context, in entity.SysCode) (int64, error) {
	var lastId int64
	err := dao.SysCode.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		id, err := dao.SysCode.Ctx(ctx).InsertAndGetId(in)
		lastId = id
		return err
	})
	if err == nil {
		// 清除缓存
		cacheKey := "sys_code_" + in.CodeType
		_, _ = s.cache.Remove(ctx, cacheKey)
	}
	return lastId, err
}

func (s *sSysCode) UpdateSysCode(ctx context.Context, in entity.SysCode, clientVersion *int) (int, error) {
	newVersion := utility.NextVersion(clientVersion)
	if newVersion > 0 {
		in.Version = newVersion
	}

	var result int
	err := dao.SysCode.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query, locked := utility.ApplyVersionLock(
			dao.SysCode.Ctx(ctx).Where(dao.SysCode.Columns().Id, in.Id),
			dao.SysCode.Columns().Version, clientVersion,
		)

		res, err := query.Data(in).OmitEmpty().Update()
		if err != nil {
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}
		result = newVersion
		return nil
	})

	if err == nil {
		// 清除缓存
		cacheKey := "sys_code_" + in.CodeType
		_, _ = s.cache.Remove(ctx, cacheKey)
	}
	return result, err
}

func (s *sSysCode) DeleteSysCode(ctx context.Context, id int64) error {
	// 先查出原来的类型，以便能够清除对应的缓存
	var codeType string
	sysCode, _ := dao.SysCode.Ctx(ctx).Where(dao.SysCode.Columns().Id, id).One()
	if !sysCode.IsEmpty() {
		codeType = sysCode.Map()["code_type"].(string)
	}

	err := dao.SysCode.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.SysCode.Ctx(ctx).Where(dao.SysCode.Columns().Id, id).Delete()
		return err
	})

	if err == nil && codeType != "" {
		cacheKey := "sys_code_" + codeType
		_, _ = s.cache.Remove(ctx, cacheKey)
	}
	return err
}

func (s *sSysCode) MarkTaskAsPending(ctx context.Context, id string) error {
	// 这是一个占位实现，为了满足 service.ISysCode 接口要求
	// 如果未来有实际需求，可以根据 id 更新状态
	return nil
}

func (s *sSysCode) GetDistinctTypes(ctx context.Context) ([]entity.SysCodeTypeItem, error) {
	var list []entity.SysCodeTypeItem
	// 使用 DISTINCT 替代 GROUP BY 以避免 ONLY_FULL_GROUP_BY 限制
	err := dao.SysCode.Ctx(ctx).
		Fields("DISTINCT " + dao.SysCode.Columns().CodeType + ", " + dao.SysCode.Columns().CodeTypeName).
		Scan(&list)
	return list, err
}

func (s *sSysCode) GetSysCodeById(ctx context.Context, id int64) (*entity.SysCode, error) {
	var item entity.SysCode
	err := dao.SysCode.Ctx(ctx).Where(dao.SysCode.Columns().Id, id).Scan(&item)
	if err != nil {
		return nil, err
	}
	return &item, nil
}

func (s *sSysCode) GetMaxSort(ctx context.Context, codeType string) (int, error) {
	v, err := dao.SysCode.Ctx(ctx).
		Where(dao.SysCode.Columns().CodeType, codeType).
		Fields("MAX(" + dao.SysCode.Columns().Sort + ")").
		Value()
	if err != nil {
		return 0, err
	}
	// 处理 NULL 情况，gvar.Int() 对于 nil 返回 0 是安全的
	return v.Int(), nil
}
