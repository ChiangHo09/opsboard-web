// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/rate_limit.go
// @description 接口限流中间件，基于客户端 IP 和请求路径实现滑动时间窗口限流，防止接口被恶意刷取。
package middleware

import (
	"opsboard-backend/internal/codes"
	"sync"
	"time"

	"github.com/gogf/gf/v2/net/ghttp"
)

var (
	// 简单的内存限流器，生产环境建议使用 Redis
	limits = make(map[string]*visitor)
	mu     sync.Mutex
)

func init() {
	// 启动后台清理协程，防止内存泄漏
	go func() {
		defer func() {
			if r := recover(); r != nil {
				// 清理协程异常恢复，避免进程崩溃
			}
		}()
		for {
			time.Sleep(time.Hour)
			mu.Lock()
			for ip, v := range limits {
				if time.Since(v.lastSeen) > time.Hour {
					delete(limits, ip)
				}
			}
			mu.Unlock()
		}
	}()
}

type visitor struct {
	lastSeen time.Time
	count    int
}

// RateLimit 创建一个基于 IP 和 路径组合键的限流中间件
func RateLimit(limit int, window time.Duration) ghttp.HandlerFunc {
	return func(r *ghttp.Request) {
		// [Fix]: 不对 OPTIONS 预检请求进行限流，否则每次跨域请求会消耗两次配额
		if r.Method == "OPTIONS" {
			r.Middleware.Next()
			return
		}

		// 使用 IP + 路径作为唯一标识，实现精细化限流
		ip := r.GetClientIp()
		path := r.URL.Path
		key := ip + ":" + path

		mu.Lock()
		v, exists := limits[key]
		if !exists {
			limits[key] = &visitor{lastSeen: time.Now(), count: 1}
			mu.Unlock()
			r.Middleware.Next()
			return
		}

		if time.Since(v.lastSeen) > window {
			v.count = 1
			v.lastSeen = time.Now()
			mu.Unlock()
			r.Middleware.Next()
			return
		}

		v.count++
		if v.count > limit {
			mu.Unlock()
			r.SetError(codes.WithDetail(codes.TooManyRequests, "请求过于频繁，请稍后再试"))
			return
		}
		mu.Unlock()
		r.Middleware.Next()
	}
}
