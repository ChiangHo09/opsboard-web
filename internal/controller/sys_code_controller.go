// Package controller 处理与系统代码相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/sys_code_controller.go
// @description 提供系统字典代码（SysCode）的配置与分类管理接口。
package controller

import (
	"context"
	v1 "opsboard-backend/api/sys_code/v1"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
)

var SysCode = cSysCode{}

type cSysCode struct{}

func (c *cSysCode) GetSysCodeByType(ctx context.Context, req *v1.GetSysCodeByTypeReq) (res *v1.GetSysCodeByTypeRes, err error) {
	data, err := service.SysCode().GetSysCodeByType(ctx, req.CodeType)
	if err != nil {
		return nil, err
	}

	if data == nil {
		data = make([]entity.SysCode, 0)
	}

	return &v1.GetSysCodeByTypeRes{Data: data}, nil
}

func (c *cSysCode) GetSysCodeList(ctx context.Context, req *v1.GetSysCodeListReq) (res *v1.GetSysCodeListRes, err error) {
	data, total, err := service.SysCode().GetSysCodeList(ctx, req.Page, req.Size, req.Type, req.Name, req.Label, req.Value)
	if err != nil {
		return nil, err
	}

	if data == nil {
		data = make([]entity.SysCode, 0)
	}

	return &v1.GetSysCodeListRes{
		Data:  data,
		Total: total,
	}, nil
}

func (c *cSysCode) CreateSysCode(ctx context.Context, req *v1.CreateSysCodeReq) (res *v1.CreateSysCodeRes, err error) {
	in := entity.SysCode{
		CodeType:     req.CodeType,
		CodeTypeName: req.CodeTypeName,
		CodeLabel:    req.CodeLabel,
		CodeValue:    req.CodeValue,
		Sort:         req.Sort,
		Status:       req.Status,
		Remark:       req.Remark,
		CssClass:     req.CssClass,
		ListClass:    req.ListClass,
	}
	id, err := service.SysCode().CreateSysCode(ctx, in)
	if err != nil {
		return nil, err
	}
	return &v1.CreateSysCodeRes{Id: id}, nil
}

func (c *cSysCode) UpdateSysCode(ctx context.Context, req *v1.UpdateSysCodeReq) (res *v1.UpdateSysCodeRes, err error) {
	in := entity.SysCode{
		Id:           req.Id,
		CodeType:     req.CodeType,
		CodeTypeName: req.CodeTypeName,
		CodeLabel:    req.CodeLabel,
		CodeValue:    req.CodeValue,
		Sort:         req.Sort,
		Status:       req.Status,
		Remark:       req.Remark,
		CssClass:     req.CssClass,
		ListClass:    req.ListClass,
	}
	newVersion, err := service.SysCode().UpdateSysCode(ctx, in, req.Version)
	return &v1.UpdateSysCodeRes{Version: newVersion}, err
}

func (c *cSysCode) DeleteSysCode(ctx context.Context, req *v1.DeleteSysCodeReq) (res *v1.DeleteSysCodeRes, err error) {
	err = service.SysCode().DeleteSysCode(ctx, req.Id)
	return &v1.DeleteSysCodeRes{}, err
}

func (c *cSysCode) GetDistinctTypes(ctx context.Context, req *v1.GetDistinctTypesReq) (res *v1.GetDistinctTypesRes, err error) {
	data, err := service.SysCode().GetDistinctTypes(ctx)
	if err != nil {
		return nil, err
	}
	// 转换 model/entity 定义到 v1 定义
	items := make([]v1.SysCodeTypeItem, 0)
	for _, v := range data {
		items = append(items, v1.SysCodeTypeItem{
			CodeType:     v.CodeType,
			CodeTypeName: v.CodeTypeName,
		})
	}
	return &v1.GetDistinctTypesRes{Data: items}, nil
}

func (c *cSysCode) GetSysCode(ctx context.Context, req *v1.GetSysCodeReq) (res *v1.GetSysCodeRes, err error) {
	item, err := service.SysCode().GetSysCodeById(ctx, req.Id)
	if err != nil {
		return nil, err
	}
	return &v1.GetSysCodeRes{SysCode: item}, nil
}

func (c *cSysCode) GetMaxSort(ctx context.Context, req *v1.GetMaxSortReq) (res *v1.GetMaxSortRes, err error) {
	maxSort, err := service.SysCode().GetMaxSort(ctx, req.CodeType)
	if err != nil {
		return nil, err
	}
	return &v1.GetMaxSortRes{MaxSort: maxSort}, nil
}
