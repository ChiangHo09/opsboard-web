// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/csrf.go
// @description CSRF 防御中间件（通过校验 Origin/Referer 防止非法跨站请求）。
//
// 注意：本中间件【当前未启用】。系统采用纯 JWT Header 认证 + CORS 禁用 Cookie 凭据
// （AllowCredentials=false），天然免疫传统基于 Cookie 的 CSRF，故该中间件已在
// internal/router/router.go 中取消挂载。本文件仅为完整性/恢复预留保留，
// 供将来若切换回 Cookie 认证或甲方评审强制要求时重新挂载使用。
package middleware

import (
	"net"
	"net/url"

	"opsboard-backend/internal/codes"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/os/gcfg"
)

// CSRF 校验中间件，通过校验 Origin/Referer 防止非法的跨站请求。
// 注意：当前已在路由中取消挂载（见文件头说明），重新启用时将其挂到需要写操作权限
// 的路由分组即可，例如：g.Middleware(middleware.CSRF)。
func CSRF(r *ghttp.Request) {
	// 1. 对于幂等操作（GET/HEAD/OPTIONS/TRACE），不执行强制校验
	if r.Method == "GET" || r.Method == "HEAD" || r.Method == "OPTIONS" || r.Method == "TRACE" {
		r.Middleware.Next()
		return
	}

	// 2. 检查 Origin 头（优先）
	origin := r.GetHeader("Origin")
	referer := r.GetHeader("Referer")

	// 获取当前服务器 hostname（剩除端口部分）
	rawHost := r.GetHeader("X-Forwarded-Host")
	if rawHost == "" {
		rawHost = r.Host
	}
	// [Fix]: 去掉端口号，只比较主机名小测开发环境同机器不同端口的情况
	serverHostname := rawHost
	if h, _, err := net.SplitHostPort(rawHost); err == nil {
		serverHostname = h
	}

	// 3. 开发/Debug 模式下完全放行
	cfg, _ := gcfg.Instance().Get(r.Context(), "server.debug")
	if cfg.Bool() {
		r.Middleware.Next()
		return
	}

	isValid := false
	if origin != "" {
		if u, err := url.Parse(origin); err == nil {
			// [Fix]: 只比较 hostname，忘记端口号
			originHostname := u.Hostname()
			if originHostname == serverHostname {
				isValid = true
			}
		}
	} else if referer != "" {
		if u, err := url.Parse(referer); err == nil {
			refererHostname := u.Hostname()
			if refererHostname == serverHostname {
				isValid = true
			}
		}
	}

	if !isValid && origin == "" && referer == "" {
		// 在非 debug 模式下，缺少来源信息也予以拦截
		r.SetError(codes.WithDetail(codes.Forbidden, "CSRF 校验失败：缺少来源信息"))
		return
	}

	if !isValid {
		r.SetError(codes.WithDetail(codes.Forbidden, "CSRF 校验失败：非法的来源域名"))
		return
	}

	r.Middleware.Next()
}
