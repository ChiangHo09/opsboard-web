// Package middleware 为 service 层提供通用的中间件支持。
//
// @package middleware
// @file internal/service/middleware/auth_middleware.go
// @description JWT 身份认证中间件，负责令牌有效性校验及 Context 上下文身份注入。
package middleware

import (
	"github.com/gogf/gf/v2/errors/gerror"
	"opsboard-backend/internal/codes"
	"opsboard-backend/utility"
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/golang-jwt/jwt/v5"
)

func AuthMiddleware(r *ghttp.Request) {
	// [核心修复] 处理 OPTIONS 预检请求
	// 浏览器在发送跨域请求前会发送 OPTIONS 请求，通常不带 Authorization 头
	// 如果拦截并返回 401，会导致后续的实际请求无法发送
	if r.Method == "OPTIONS" {
		r.Middleware.Next()
		return
	}

	authHeader := r.GetHeader("Authorization")
	if authHeader == "" {
		r.SetError(codes.WithDetail(codes.Unauthorized, "请求未包含认证信息"))
		return
	}

	parts := strings.Split(authHeader, " ")
	if len(parts) != 2 || parts[0] != "Bearer" {
		r.SetError(codes.WithDetail(codes.Unauthorized, "认证信息格式错误"))
		return
	}

	tokenString := parts[1]
	// [Security C1]: 强制校验 access token（type=access），拒绝 refresh token 直接当访问令牌使用
	claims, err := utility.ValidateAccessToken(tokenString)
	if err != nil {
		message := "无效的访问令牌"
		if gerror.Is(err, jwt.ErrTokenExpired) {
			message = "访问令牌已过期"
		}
		r.SetError(codes.WithDetail(codes.Unauthorized, message))
		return
	}

	userIDStr, ok := claims["user_id"].(string)
	if !ok {
		r.SetError(codes.WithDetail(codes.Unauthorized, "令牌中缺少或格式错误的用户信息"))
		return
	}

	// [Security]: 注入隔离与识别上下文
	r.SetCtxVar("user_id", userIDStr)
	if cid, exists := claims["customer_id"]; exists {
		r.SetCtxVar("customer_id", cid)
	}
	if role, exists := claims["role"]; exists {
		r.SetCtxVar("role", role)
	}

	r.Middleware.Next()
}
