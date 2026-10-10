// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/ip_resolver.go
// @description 安全客户端 IP 解析：仅当直连对端属于可信代理网段时才信任 X-Forwarded-For，
// 否则一律忽略 XFF 返回真实 TCP 对端 IP，杜绝攻击者伪造 XFF 绕过限流/审计。
package middleware

import (
	"net"
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"
)

// parseTrustedProxyCIDRs 把逗号分隔的 "信任代理" 配置解析为 CIDR 网段集合。
// 空配置返回空集（= 完全忽略 XFF，最安全）。
func parseTrustedProxyCIDRs(raw string) []*net.IPNet {
	result := make([]*net.IPNet, 0)
	for _, part := range strings.Split(raw, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		if _, n, err := net.ParseCIDR(part); err == nil {
			result = append(result, n)
			continue
		}
		// 允许不带掩码的 IP，按 /32 (IPv4) 或 /128 (IPv6) 处理。
		if ip := net.ParseIP(part); ip != nil {
			bits := 128
			if ip.To4() != nil {
				bits = 32
			}
			result = append(result, &net.IPNet{IP: ip, Mask: net.CIDRMask(bits, bits)})
		}
	}
	return result
}

// ipInCIDRs 判断 ip 是否命中任一可信代理网段。
func ipInCIDRs(ip net.IP, cidrs []*net.IPNet) bool {
	if ip == nil {
		return false
	}
	if v4 := ip.To4(); v4 != nil {
		ip = v4
	}
	for _, c := range cidrs {
		if c.Contains(ip) {
			return true
		}
	}
	return false
}

// resolveClientIP 解析出"真实客户端 IP"，兼容 NGINX 反代与直连两种部署。
//
//   - 直连对端 IP（r.GetRemoteIp()）在可信代理网段内时：信任 X-Forwarded-For，
//     从链表中自左向右取第一个"不属于可信代理"的 IP 作为客户端 IP；
//     XFF 全被代理占用或缺失时退化为直连对端 IP。
//   - 直连对端 IP 不在可信代理网段内（含 trustedProxies 为空）：忽略 XFF，
//     直接返回直连对端 IP —— 防止攻击者伪造 XFF 头绕过。
//
// trustedCIDRs 来自配置 security.trustedProxies，由调用方解析后传入。
func resolveClientIP(r *ghttp.Request, trustedCIDRs []*net.IPNet) string {
	return resolveIP(r.GetRemoteIp(), r.Header.Get("X-Forwarded-For"), trustedCIDRs)
}

// ClientIP 解析出经过可信代理过滤后的真实客户端 IP。
// 供 operation_log、auth_controller 等模块统一调用，防止伪造 XFF 绕过审计与风控。
func ClientIP(r *ghttp.Request) string {
	trustedCIDRs := parseTrustedProxyCIDRs(loadTrustedProxiesConfig())
	return resolveClientIP(r, trustedCIDRs)
}

// resolveIP 是 resolveClientIP 的纯逻辑实现，便于单元测试。
func resolveIP(remote, xff string, trustedCIDRs []*net.IPNet) string {
	remoteIP := parseIP(remote)

	// 无可信代理，或直连对端不是可信代理 -> 不信任任何代理头。
	if len(trustedCIDRs) == 0 || !ipInCIDRs(remoteIP, trustedCIDRs) {
		return remote
	}

	// 直连对端是可信代理：从 XFF 链提取首个非可信代理 IP。
	for _, hop := range strings.Split(xff, ",") {
		hopIP := parseIP(strings.TrimSpace(hop))
		if hopIP == nil {
			continue
		}
		if !ipInCIDRs(hopIP, trustedCIDRs) {
			return strings.TrimSpace(hop)
		}
	}
	// XFF 缺失或全部是可信任代理链路 -> 退化为直连对端。
	return remote
}

// parseIP 解析 IP 字符串，非法输入返回 nil。
func parseIP(s string) net.IP {
	s = strings.TrimSpace(strings.Trim(s, "[]"))
	if s == "" {
		return nil
	}
	return net.ParseIP(s)
}
