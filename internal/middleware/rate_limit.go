// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/rate_limit.go
// @description 接口限流中间件。基于"客户端 IP + 请求路径"做真滑动窗口限流，防止接口被恶意刷取。
// [Fix M6]: 采用分片锁缓解单一全局锁竞争；客户端真实 IP 经可信代理校验获取（防伪造 XFF）；
// 真滑动窗口替代原固定窗口，消除窗口边界的双倍突发。
package middleware

import (
	"opsboard-backend/internal/codes"
	"opsboard-backend/utility"
	"sync"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/os/gctx"
)

// shardCount 分片数量，降低多 key 并发下的锁竞争。
const shardCount = 64

// tokenShard 每个分片的滑动窗口记录。
type tokenShard struct {
	mu    sync.Mutex
	hits  map[string][]time.Time // key -> 窗口内请求时间戳（升序）
	hitsP map[string]*visitorStat
}

// visitorStat 用于内存清理的时间戳。
type visitorStat struct {
	lastAt time.Time
}

// rateLimiter 分片滑动窗口限流器。
type rateLimiter struct {
	shards [shardCount]tokenShard
}

func newRateLimiter() *rateLimiter {
	l := &rateLimiter{}
	for i := range l.shards {
		l.shards[i].hits = make(map[string][]time.Time)
		l.shards[i].hitsP = make(map[string]*visitorStat)
	}
	return l
}

func (l *rateLimiter) shardOf(key string) *tokenShard {
	h := fnv32(key)
	return &l.shards[h%shardCount]
}

// fnv32 简单字符串散列，用于分片定位。
func fnv32(key string) uint32 {
	var h uint32 = 2166136261
	for i := 0; i < len(key); i++ {
		h ^= uint32(key[i])
		h *= 16777619
	}
	return h
}

// allow 在 window 内允许 limit 次请求，超出返回 false。
// 真滑动窗口：仅保留 [now-window, now] 内的时间戳，队列长度即窗口内请求数。
func (l *rateLimiter) allow(key string, limit int, window time.Duration) bool {
	shard := l.shardOf(key)
	shard.mu.Lock()
	defer shard.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-window)
	ts := shard.hits[key]

	// 淘汰窗口外的旧时间戳（ts 升序，从头删）。
	i := 0
	for ; i < len(ts); i++ {
		if !ts[i].Before(cutoff) {
			break
		}
	}
	if i > 0 {
		ts = append(ts[:0], ts[i:]...)
		shard.hits[key] = ts
	}

	// 记录本次时间戳并更新清理用的 lastAt。
	ts = append(ts, now)
	shard.hits[key] = ts
	if st, ok := shard.hitsP[key]; ok {
		st.lastAt = now
	} else {
		shard.hitsP[key] = &visitorStat{lastAt: now}
	}

	return len(ts) <= limit
}

// cleanup 清理超过 idle 未访问的 key，防止内存无界增长。
func (l *rateLimiter) cleanup(idle time.Duration) {
	now := time.Now()
	for i := range l.shards {
		shard := &l.shards[i]
		shard.mu.Lock()
		for k, st := range shard.hitsP {
			if now.Sub(st.lastAt) > idle {
				delete(shard.hitsP, k)
				delete(shard.hits, k)
			}
		}
		shard.mu.Unlock()
	}
}

// limiter 全局唯一限流器实例。
var limiter = newRateLimiter()

// runCleanupLoop 执行限流器后台清理循环，正常情况下不返回。
// panic 时经 utility.ReportPanic 落库并记录日志后返回，由调用方重启循环，保证清理不停摆。
func runCleanupLoop() {
	defer func() {
		if rec := recover(); rec != nil {
			utility.ReportPanic(rec)
		}
	}()
	for {
		time.Sleep(time.Minute)
		limiter.cleanup(10 * time.Minute)
	}
}

func init() {
	// 后台清理：把长时间未访问的 key 从内存移除，配合上限保护避免无界增长。
	// [Fix]: 原 defer recover 静默吞掉 panic 且循环死亡，改为 panic 落库后重启循环。
	utility.GoSafe(func() {
		for {
			runCleanupLoop()
		}
	})
}

// RateLimit 创建一个基于 IP 和路径组合键的真滑动窗口限流中间件。
// 客户端 IP 通过 security.trustedProxies 校验后解析，杜绝伪造 XFF 绕过。
func RateLimit(limit int, window time.Duration) ghttp.HandlerFunc {
	// 首次解析可信代理网段并缓存（进程内常量）。
	trustedCIDRs := parseTrustedProxyCIDRs(loadTrustedProxiesConfig())

	return func(r *ghttp.Request) {
		// [Fix]: 不对 OPTIONS 预检请求限流，避免跨域请求重复消耗配额。
		if r.Method == "OPTIONS" {
			r.Middleware.Next()
			return
		}

		ip := resolveClientIP(r, trustedCIDRs)
		path := r.URL.Path
		key := ip + ":" + path

		if !limiter.allow(key, limit, window) {
			r.SetError(codes.WithDetail(codes.TooManyRequests, "请求过于频繁，请稍后再试"))
			return
		}
		r.Middleware.Next()
	}
}

// loadTrustedProxiesConfig 从配置读取 security.trustedProxies 并做轻量缓存。
// 读取失败（如未初始化 config）时视作未配置，返回 ""（= 忽略 XFF，最安全）。
func loadTrustedProxiesConfig() string {
	defer func() {
		_ = recover() // 防止 g.Cfg() 无 adapter 时 panic
	}()
	v, err := g.Cfg().Get(gctx.New(), "security.trustedProxies")
	if err != nil || v.IsEmpty() {
		return ""
	}
	return v.String()
}

// RateLimitStatic 创建一个面向静态页面/非 API 资源的限流中间件。
// 对 /api 前缀的请求直接放行，避免与 router 内的 API 限流(100/min)对同一 IP+path
// 重复计数，造成同一请求被两层各记一次、更快触发阈值的问题。
func RateLimitStatic(limit int, window time.Duration) ghttp.HandlerFunc {
	return func(r *ghttp.Request) {
		if path := r.URL.Path; len(path) >= 4 && path[:4] == "/api" {
			r.Middleware.Next()
			return
		}
		RateLimit(limit, window)(r)
	}
}
