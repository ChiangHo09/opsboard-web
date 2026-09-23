// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model/entity"
)

type (
	ISysCode interface {
		GetSysCodeByType(ctx context.Context, codeType string) ([]entity.SysCode, error)
		GetSysCodeList(ctx context.Context, page int, size int, codeType string, codeName string, codeLabel string, codeValue string) ([]entity.SysCode, int, error)
		CreateSysCode(ctx context.Context, in entity.SysCode) (int64, error)
		UpdateSysCode(ctx context.Context, in entity.SysCode, clientVersion *int) (int, error)
		DeleteSysCode(ctx context.Context, id int64) error
		MarkTaskAsPending(ctx context.Context, id string) error
		GetDistinctTypes(ctx context.Context) ([]entity.SysCodeTypeItem, error)
		GetMaxSort(ctx context.Context, codeType string) (int, error)
		GetSysCodeById(ctx context.Context, id int64) (*entity.SysCode, error)
	}
)

var (
	localSysCode ISysCode
)

func SysCode() ISysCode {
	if localSysCode == nil {
		panic("implement not found for interface ISysCode, forgot register?")
	}
	return localSysCode
}

func RegisterSysCode(i ISysCode) {
	localSysCode = i
}
