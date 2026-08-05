// Package service 安全服务接口定义。
//
// @file internal/service/security.go
// @description 定义密钥轮转相关的服务接口。
package service

import (
	"context"
	"opsboard-backend/internal/model"
)

type (
	ISecurity interface {
		// RotateKeys 主动式全量密钥轮转，将所有旧密钥加密的数据迁移到当前主密钥
		RotateKeys(ctx context.Context) (*model.RotateResult, error)
	}
)

var (
	localSecurity ISecurity
)

func Security() ISecurity {
	if localSecurity == nil {
		panic("implement not found for interface ISecurity, forgot register?")
	}
	return localSecurity
}

func RegisterSecurity(i ISecurity) {
	localSecurity = i
}
