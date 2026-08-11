// @file internal/middleware/rate_limit_test.go
// @description M6 限流中间件单元测试。
// 覆盖：可信代理网段解析、伪造 XFF 防护、可信代理下的 XFF 链解析、真滑动窗口计数。

package middleware

import (
	"context"
	"fmt"
	"net"
	"strings"
	"testing"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/guid"
)

// ---- IP 解析 ----

func mustCIDRs(t *testing.T, raw string) []*net.IPNet {
	t.Helper()
	return parseTrustedProxyCIDRs(raw)
}

func TestParseTrustedProxyCIDRs(t *testing.T) {
	cases := []struct {
		raw  string
		want int
	}{
		{"", 0},
		{"   ", 0},
		{"127.0.0.1", 1},
		{"127.0.0.1,10.0.0.0/8,172.16.0.0/12,::1", 4},
		{"192.168.1.0/24,bad-cidr,10.1.2.3", 2},
	}
	for _, c := range cases {
		got := len(parseTrustedProxyCIDRs(c.raw))
		if got != c.want {
			t.Errorf("parseTrustedProxyCIDRs(%q) = %d items, want %d", c.raw, got, c.want)
		}
	}
}

func TestResolveIP_NoTrustedProxy_IgnoresXFF(t *testing.T) {
	// 无可信代理配置：即使伪造 XFF 也返回真实 TCP 对端 IP。
	trusted := mustCIDRs(t, "")
	got := resolveIP("203.0.113.5", "8.8.8.8,1.1.1.1", trusted)
	if got != "203.0.113.5" {
		t.Errorf("expected real TCP IP, got %q", got)
	}
}

func TestResolveIP_DirectConnWithForgedXFF(t *testing.T) {
	// 直连对端不在可信代理内：忽略带伪造的 XFF。
	trusted := mustCIDRs(t, "192.168.1.0/24")
	got := resolveIP("203.0.113.5", "8.8.8.8", trusted)
	if got != "203.0.113.5" {
		t.Errorf("expected real TCP IP, got %q", got)
	}
}

func TestResolveIP_TrustedProxy_ParsesXFF(t *testing.T) {
	// 直连对端是可信代理：从 XFF 取真实客户端 IP。
	trusted := mustCIDRs(t, "192.168.1.0/24")
	got := resolveIP("192.168.1.20", "198.51.100.7", trusted)
	if got != "198.51.100.7" {
		t.Errorf("expected XFF client IP, got %q", got)
	}
}

func TestResolveIP_XFFChain_TakesFirstUntrusted(t *testing.T) {
	// NGINX 代理追加链路：XFF = 真实客户端,代理1,代理2；对端是代理2(可信)。
	// 应返回第一个非可信代理（真实客户端），不被中间代理截断。
	trusted := mustCIDRs(t, "10.0.0.0/8")
	got := resolveIP("10.0.0.30", "198.51.100.9, 10.0.0.10, 10.0.0.20", trusted)
	if got != "198.51.100.9" {
		t.Errorf("expected first untrusted hop, got %q", got)
	}
}

func TestResolveIP_XFFAllProxy_FallsBackToRemote(t *testing.T) {
	// XFF 整条链全是可信代理（如仅一级 NGINX 且未传递真实 IP）：退化为对端 IP。
	trusted := mustCIDRs(t, "10.0.0.0/8")
	got := resolveIP("10.0.0.30", "10.0.0.10", trusted)
	if got != "10.0.0.30" {
		t.Errorf("expected fallback to remote, got %q", got)
	}
}

func TestResolveIP_XFFMissing_FallsBackToRemote(t *testing.T) {
	trusted := mustCIDRs(t, "10.0.0.0/8")
	got := resolveIP("10.0.0.30", "", trusted)
	if got != "10.0.0.30" {
		t.Errorf("expected fallback to remote when XFF empty, got %q", got)
	}
}

func TestResolveIP_IPv6(t *testing.T) {
	trusted := mustCIDRs(t, "::1")
	got := resolveIP("::1", "2001:db8::5", trusted)
	if got != "2001:db8::5" {
		t.Errorf("expected IPv6 client from XFF, got %q", got)
	}
}

// ---- 真滑动窗口 ----

func TestRateLimiter_SlidingWindowWithinLimit(t *testing.T) {
	l := newRateLimiter()
	// limit=3, 窗口=1s 内 3 个放行，第 4 个应被拒。
	key := "10.0.0.1:/api/test"
	r1 := l.allow(key, 3, time.Second)
	r2 := l.allow(key, 3, time.Second)
	r3 := l.allow(key, 3, time.Second)
	r4 := l.allow(key, 3, time.Second)
	if !r1 || !r2 || !r3 {
		t.Error("first 3 requests should be allowed")
	}
	if r4 {
		t.Error("4th request in window should be rejected")
	}
}

func TestRateLimiter_SlidingWindowRecovers(t *testing.T) {
	l := newRateLimiter()
	key := "10.0.0.2:/api/test"
	l.allow(key, 2, 100*time.Millisecond)
	l.allow(key, 2, 100*time.Millisecond)
	if l.allow(key, 2, 100*time.Millisecond) {
		t.Fatal("3rd request within window should be rejected")
	}
	// 窗口过后恢复。
	time.Sleep(120 * time.Millisecond)
	if !l.allow(key, 2, 100*time.Millisecond) {
		t.Error("request after window expiry should be allowed")
	}
}

func TestRateLimiter_IndependentKeys(t *testing.T) {
	l := newRateLimiter()
	// 不同 key 互不影响。
	keyA := "1.1.1.1:/api/a"
	keyB := "2.2.2.2:/api/b"
	for i := 0; i < 5; i++ {
		if !l.allow(keyA, 3, time.Second) && i < 3 {
			t.Fatalf("keyA i=%d should be allowed within limit", i)
		}
		if !l.allow(keyB, 5, time.Second) {
			t.Fatalf("keyB i=%d should be allowed", i)
		}
	}
}

func TestRateLimiter_CleanupRemovesIdleKeys(t *testing.T) {
	l := newRateLimiter()
	key := "9.9.9.9:/api/x"
	l.allow(key, 5, time.Second)

	shard := l.shardOf(key)
	if len(shard.hits) == 0 {
		t.Fatal("expected key present after allow")
	}
	// 用 far-future 时间差模拟 idle 过期，触发清理。
	// 直接堆过 lastAt 到很久以前，再 cleanup。
	shard.mu.Lock()
	shard.hitsP[key].lastAt = time.Now().Add(-24 * time.Hour)
	shard.mu.Unlock()

	l.cleanup(10 * time.Minute)
	if len(shard.hits) != 0 {
		t.Error("expected idle key to be cleaned up")
	}
}

// TestRateLimit_HTTPIntegration 端到端验证 RateLimit 中间件在真实 HTTP 服务器下：
// 限流不 panic（config 读取兜底）、超出阈值返回 429 错误码。
func TestRateLimit_HTTPIntegration(t *testing.T) {
	s := g.Server(guid.S())
	s.SetDumpRouterMap(false)
	s.SetPort(0)
	s.BindMiddleware("/rl", RateLimit(2, time.Second))
	s.BindHandler("/rl", func(r *ghttp.Request) {
		r.Response.Write("ok")
	})
	if err := s.Start(); err != nil {
		t.Fatalf("start server: %v", err)
	}
	defer func() { _ = s.Shutdown() }()

	client := g.Client()
	url := fmt.Sprintf("http://127.0.0.1:%d/rl", s.GetListenedPort())

	for i := 0; i < 2; i++ {
		resp, err := client.Get(context.Background(), url)
		if err != nil {
			t.Fatalf("request %d failed: %v", i, err)
		}
		_ = resp.ReadAllString()
		_ = resp.Close()
	}
	// 第 3 个应被限流（同一 IP 同一 path 1 秒内已 2 次）。
	resp, err := client.Get(context.Background(), url)
	if err != nil {
		t.Fatalf("3rd request failed: %v", err)
	}
	defer func() { _ = resp.Close() }()
	body := resp.ReadAllString()
	if !strings.Contains(body, "10006") { // codes.TooManyRequests
		t.Errorf("expected 429/10006 rate limited, got: %s", body)
	}
}
