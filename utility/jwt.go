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

// getRefreshSecret 获取 refresh token 签名密钥 (jwt.refresh_secret)
// [Security C1/H1]: refresh 与 access 拆分独立密钥。优先使用 jwt.refresh_secret；
// 未配置或无独立值时回退到 jwt.secret 并告警。
func getRefreshSecret() []byte {
	ctx := context.Background()

	refreshVal := g.Cfg().MustGet(ctx, "jwt.refresh_secret").String()
	if refreshVal != "" && refreshVal != devRefreshDefault && refreshVal != accessDevDefault {
		return []byte(refreshVal)
	}

	// 独立密钥未配置，回退到 access 密钥并告警（不中断运行，安全基线在启动时由 ValidateJWTSecrets 强制）
	if refreshVal == "" {
		g.Log().Warningf(ctx, "[Security] jwt.refresh_secret 未配置，refresh token 将使用 jwt.secret 签名（生产环境应在启动时要求显式配置独立密钥）")
	} else {
		g.Log().Warningf(ctx, "[Security] jwt.refresh_secret 仍为开发占位值，refresh token 将使用 jwt.secret 签名（生产环境应在启动时要求显式配置独立密钥）")
	}
	return getJWTSecret()
}

// accessDevDefault / devRefreshDefault 为开发占位密钥，生产环境必须替换。
const (
	accessDevDefault  = "your-super-secret-key-change-me-in-production"
	devRefreshDefault = "your-refresh-secret-key-change-me-in-production"
)

// getJWTSecret 获取 access token 签名密钥 (jwt.secret)
func getJWTSecret() []byte {
	ctx := context.Background()
	secretVal := g.Cfg().MustGet(ctx, "jwt.secret").String()
	if secretVal != "" {
		return []byte(secretVal)
	}
	g.Log().Warningf(ctx, "[Security] jwt.secret 未配置，使用开发默认不安全密钥！")
	return []byte(accessDevDefault)
}

// ValidateJWTSecrets 在服务启动时校验 JWT 密钥安全性。
// 生产环境 (GF_MODE=product) 若 access/refresh 密钥缺失或仍为开发占位值，返回明确错误，
// 由启动流程决定是否拒绝启动——避免运行时在每个登录请求上 panic 导致登录崩溃。
func ValidateJWTSecrets(ctx context.Context) error {
	if os.Getenv("GF_MODE") != "product" {
		return nil
	}

	accessVal := g.Cfg().MustGet(ctx, "jwt.secret").String()
	refreshVal := g.Cfg().MustGet(ctx, "jwt.refresh_secret").String()

	accessBad := accessVal == "" || accessVal == accessDevDefault
	refreshBad := refreshVal == "" || refreshVal == devRefreshDefault || refreshVal == accessDevDefault

	switch {
	case accessBad && refreshBad:
		return gerror.Newf("CRITICAL SECURITY ERROR: 生产环境 (GF_MODE=product) 必须显式配置 jwt.secret 与独立 jwt.refresh_secret，且不得使用开发占位值")
	case accessBad:
		return gerror.Newf("CRITICAL SECURITY ERROR: 生产环境 (GF_MODE=product) 必须显式配置 jwt.secret，且不得使用开发占位值")
	case refreshBad:
		return gerror.Newf("CRITICAL SECURITY ERROR: 生产环境 (GF_MODE=product) 必须显式配置独立 jwt.refresh_secret，且不得使用开发占位值")
	}
	return nil
}

// GenerateAccessToken 为指定用户 ID (UUID 字符串) 生成一个短生命周期的访问令牌
// [Security C1]: access token 明确写入 type=access claim，用独立 access 密钥签名。
func GenerateAccessToken(userID string) (string, error) {
	secretKey := getJWTSecret()

	claims := jwt.MapClaims{
		"user_id": userID,
		"type":    "access",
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
// [Security C1/H1]: refresh token 写入 type=refresh claim，并使用独立密钥 (jwt.refresh_secret) 签名，
// 防止 access token 密钥泄露后影响刷新机制。
func GenerateRefreshToken(userID string, sessionVersion int) (string, error) {
	secretKey := getRefreshSecret()

	claims := jwt.MapClaims{
		"user_id": userID,
		"sv":      sessionVersion,
		"type":    "refresh",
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

// TokenType 常量：JWT claim 中的类型标记。
const (
	TokenTypeAccess  = "access"
	TokenTypeRefresh = "refresh"
)

// ValidateToken 仅验证签名与过期时间并返回 claims，不校验类型。
// 该函数保留给内部/测试使用；实际鉴权请使用 ValidateAccessToken / ValidateRefreshToken，
// 避免 access/refresh token 混用 (Security C1)。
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

// ValidateAccessToken 验证 access token：必须使用 access 密钥签名且 type=access。
func ValidateAccessToken(tokenString string) (jwt.MapClaims, error) {
	claims, err := validateTokenWithSecret(tokenString, getJWTSecret(), TokenTypeAccess)
	if err != nil {
		return nil, err
	}
	return claims, nil
}

// ValidateRefreshToken 验证 refresh token：必须使用 refresh 密钥签名且 type=refresh。
func ValidateRefreshToken(tokenString string) (jwt.MapClaims, error) {
	claims, err := validateTokenWithSecret(tokenString, getRefreshSecret(), TokenTypeRefresh)
	if err != nil {
		return nil, err
	}
	return claims, nil
}

// validateTokenWithSecret 使用指定密钥验证 JWT 签名与过期时间，并强制校验 type 与期望值一致。
func validateTokenWithSecret(tokenString string, secretKey []byte, expectType string) (jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, gerror.Newf("非预期的签名算法: %v", token.Header["alg"])
		}
		return secretKey, nil
	})

	if err != nil {
		return nil, err
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok || !token.Valid {
		return nil, gerror.New("无效的 token")
	}

	// 强制校验 token 类型，避免 access/refresh 混用绕过过期边界
	tokenType, _ := claims["type"].(string)
	if tokenType != expectType {
		return nil, gerror.Newf("token 类型不符: 期望 %s, 实际 %v", expectType, tokenType)
	}

	return claims, nil
}
