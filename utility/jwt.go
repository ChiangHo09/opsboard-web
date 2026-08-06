// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/jwt.go
// @description 提供 JWT 的生成和验证功能，支持访问令牌和刷新令牌。
package utility

import (
	"context"
	"os"
	"time"

	"github.com/gogf/gf/v2/errors/gerror"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/golang-jwt/jwt/v5"
)

// getJWTSecret 获取 JWT 密钥
func getJWTSecret() []byte {
	ctx := context.Background()
	// 尝试从配置中获取
	secretVar, err := g.Cfg().Get(ctx, "jwt.secret")
	if err == nil && secretVar != nil && !secretVar.IsEmpty() {
		return []byte(secretVar.String())
	}

	// 尝试读取环境变量
	envSecret, err := g.Cfg().Get(ctx, "JWT_SECRET")
	if err == nil && envSecret != nil && !envSecret.IsEmpty() {
		return []byte(envSecret.String())
	}

	// 检查是否为生产环境 (通过环境变量 GF_MODE 判定)
	if os.Getenv("GF_MODE") == "product" {
		// 生产环境下，如果密钥是空的或者是开发默认值，则强制中断，防止上线事故
		if secretVar.IsEmpty() || secretVar.String() == "your-super-secret-key-change-me-in-production" {
			panic("CRITICAL SECURITY ERROR: JWT Secret must be explicitly configured in production environment!")
		}
	}

	if secretVar == nil || secretVar.IsEmpty() {
		g.Log().Warning(ctx, "JWT Secret 未配置，使用开发环境默认不安全密钥！")
		return []byte("dev_insecure_secret_only_for_local_testing")
	}
	return []byte(secretVar.String())
}

// GenerateAccessToken 为指定用户 ID (UUID 字符串) 生成一个短生命周期的访问令牌
func GenerateAccessToken(userID string) (string, error) {
	secretKey := getJWTSecret()

	claims := jwt.MapClaims{
		"user_id": userID,
		"exp":     time.Now().Add(time.Minute * 15).Unix(),
		"iat":     time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(secretKey)
	if err != nil {
		return "", err
	}

	return tokenString, nil
}

// GenerateRefreshToken 为指定用户 ID (UUID 字符串) 生成一个长生命周期的刷新令牌。
// sessionVersion 为当前用户的会话版本号，写入 sv claim，用于服务端吊销旧 refresh token。
func GenerateRefreshToken(userID string, sessionVersion int) (string, error) {
	// TODO [上线前必检]: Refresh Token 目前与 Access Token 共用同一个密钥 (jwt.secret)。
	// 正式上线前应在 config.yaml 中配置独立的 jwt.refresh_secret，
	// 并在此处使用该独立密钥签名，以防止 Access Token 密钥泄露后影响刷新机制的安全性。
	secretKey := getJWTSecret()

	claims := jwt.MapClaims{
		"user_id": userID,
		"sv":      sessionVersion,
		"exp":     time.Now().Add(time.Hour * 24 * 7).Unix(),
		"iat":     time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(secretKey)
	if err != nil {
		return "", err
	}

	return tokenString, nil
}

// ValidateToken 验证 JWT 并返回 claims (逻辑保持不变)
func ValidateToken(tokenString string) (jwt.MapClaims, error) {
	secretKey := getJWTSecret()

	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, gerror.Newf("非预期的签名算法: %v", token.Header["alg"])
		}
		return secretKey, nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		return claims, nil
	}

	return nil, gerror.New("无效的 token")
}
