// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/security.go
// @description 安全响应头注入中间件，防御常见的 Web 攻击（如 XSS, Clickjacking）。
package middleware

import (
	"github.com/gogf/gf/v2/net/ghttp"
)

// InjectSecurityHeaders 执行实际的安全响应头注入逻辑，提取为供全局和兜底等独立场景复用。
func InjectSecurityHeaders(r *ghttp.Request) {
	r.Response.Header().Set("X-Frame-Options", "DENY")
	r.Response.Header().Set("X-Content-Type-Options", "nosniff")
	r.Response.Header().Set("X-XSS-Protection", "1; mode=block")
	r.Response.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
	// [Security]: 增加 frame-ancestors 防御点击劫持，允许同源。
	r.Response.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self';")
	r.Response.Header().Set("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
}

// SecurityHeaders 注入常用安全响应头 (作为路由树级别的标准中间件抛出)
func SecurityHeaders(r *ghttp.Request) {
	InjectSecurityHeaders(r)
	r.Middleware.Next()
}
