// Package service 定义认证业务逻辑接口。
//
// @file internal/service/auth.go
// @description 认证服务接口定义，提供登录、安全校验等功能。
package service

import (
	"context"
)

type (
	// LoginInput 封装登录请求的 HTTP 上下文相关参数
	LoginInput struct {
		Username         string
		Password         string
		ChallengeToken   string
		ChallengePayload string
		PoWNonce         int
		ClientIP         string
		UserAgent        string
		AllParams        map[string]interface{} // 完整的请求参数，用于蜜罐检测
	}

	// LoginOutput 封装登录成功后的输出
	LoginOutput struct {
		AccessToken  string   `json:"accessToken"`
		RefreshToken string   `json:"refreshToken"`
		Permissions  []string `json:"permissions"`
	}

	IAuth interface {
		// Login 执行完整的用户登录流程
		Login(ctx context.Context, in *LoginInput) (*LoginOutput, error)
	}
)

var (
	localAuth IAuth
)

func Auth() IAuth {
	if localAuth == nil {
		panic("implement not found for interface IAuth, forgot register?")
	}
	return localAuth
}

func RegisterAuth(i IAuth) {
	localAuth = i
}
