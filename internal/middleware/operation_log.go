// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/operation_log.go
// @description 操作日志拦截中间件，自动识别具有业务意义的请求并持久化至审计日志，记录包含操作人、动作、参数及 Body。
package middleware

import (
	"bytes"
	"io"
	"opsboard-backend/internal/service"
	"regexp"
	"strings"

	"github.com/gogf/gf/v2/encoding/gjson"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// 定义需要记录的路由操作映射表
// 使用正则表达式匹配包含动态参数（如 :id）的路径
var (
	apiActionMap = []struct {
		method  string
		pattern *regexp.Regexp
		action  string
	}{
		// Users Module
		{"GET", regexp.MustCompile(`^/api/users/list$`), "查看用户列表"},
		{"GET", regexp.MustCompile(`^/api/users/[^/]+$`), "查看用户详情"},
		{"POST", regexp.MustCompile(`^/api/users$`), "创建用户"},
		{"PUT", regexp.MustCompile(`^/api/users/[^/]+$`), "修改用户"},
		{"DELETE", regexp.MustCompile(`^/api/users/[^/]+$`), "删除用户"},
		{"GET", regexp.MustCompile(`^/api/users/me$`), "查看当前用户信息"},
		{"PUT", regexp.MustCompile(`^/api/users/me$`), "修改当前用户信息"},

		// Servers Module
		{"GET", regexp.MustCompile(`^/api/servers/list$`), "查看服务器列表"},
		{"GET", regexp.MustCompile(`^/api/servers/[^/]+$`), "查看服务器详情"},
		{"POST", regexp.MustCompile(`^/api/servers$`), "创建服务器"},
		{"PUT", regexp.MustCompile(`^/api/servers/[^/]+$`), "修改服务器"},
		{"DELETE", regexp.MustCompile(`^/api/servers/[^/]+$`), "删除服务器"},

		// Customers Module
		{"GET", regexp.MustCompile(`^/api/customers/list$`), "查看客户列表"},
		{"GET", regexp.MustCompile(`^/api/customers/regions$`), "查看区域列表"},
		{"GET", regexp.MustCompile(`^/api/customers/[^/]+$`), "查看客户详情"},
		{"POST", regexp.MustCompile(`^/api/customers$`), "创建客户"},
		{"PUT", regexp.MustCompile(`^/api/customers/[^/]+$`), "修改客户"},
		{"DELETE", regexp.MustCompile(`^/api/customers/[^/]+$`), "删除客户"},

		// Projects Module
		{"GET", regexp.MustCompile(`^/api/projects/list$`), "查看项目列表"},
		{"GET", regexp.MustCompile(`^/api/projects/[^/]+$`), "查看项目详情"},
		{"POST", regexp.MustCompile(`^/api/projects$`), "创建项目"},
		{"PUT", regexp.MustCompile(`^/api/projects/[^/]+$`), "修改项目"},
		{"DELETE", regexp.MustCompile(`^/api/projects/[^/]+$`), "删除项目"},

		// Changelogs Module
		{"GET", regexp.MustCompile(`^/api/changelogs/list$`), "查看变更日志列表"},
		{"GET", regexp.MustCompile(`^/api/changelogs/stats$`), "查看变更日志统计"},
		{"GET", regexp.MustCompile(`^/api/changelogs/export$`), "导出变更日志"},
		{"GET", regexp.MustCompile(`^/api/changelogs/[^/]+$`), "查看变更日志详情"},
		{"POST", regexp.MustCompile(`^/api/changelogs$`), "创建变更日志"},
		{"PUT", regexp.MustCompile(`^/api/changelogs/[^/]+$`), "修改变更日志"},
		{"PUT", regexp.MustCompile(`^/api/changelogs/[^/]+/complete$`), "完成变更日志"},
		{"PUT", regexp.MustCompile(`^/api/changelogs/[^/]+/uncomplete$`), "取消完成变更日志"},
		{"DELETE", regexp.MustCompile(`^/api/changelogs/[^/]+$`), "删除变更日志"},

		// Maintenance Module
		{"GET", regexp.MustCompile(`^/api/maintenance/list$`), "查看维护任务列表"},
		{"GET", regexp.MustCompile(`^/api/maintenance/stats$`), "查看维护任务统计"},
		{"GET", regexp.MustCompile(`^/api/maintenance/export$`), "导出维护任务"},
		{"GET", regexp.MustCompile(`^/api/maintenance/[^/]+$`), "查看维护任务详情"},
		{"POST", regexp.MustCompile(`^/api/maintenance$`), "创建维护任务"},
		{"PUT", regexp.MustCompile(`^/api/maintenance/[^/]+$`), "修改维护任务"},
		{"PUT", regexp.MustCompile(`^/api/maintenance/[^/]+/complete$`), "完成维护任务"},
		{"PUT", regexp.MustCompile(`^/api/maintenance/[^/]+/uncomplete$`), "取消完成维护任务"},
		{"DELETE", regexp.MustCompile(`^/api/maintenance/[^/]+$`), "删除维护任务"},

		// Tickets Module
		{"GET", regexp.MustCompile(`^/api/tickets/list$`), "查看工单列表"},
		{"GET", regexp.MustCompile(`^/api/tickets/[^/]+$`), "查看工单详情"},

		// Dashboard Module
		{"GET", regexp.MustCompile(`^/api/dashboard/stats$`), "查看仪表盘统计"},

		// Permissions
		{"GET", regexp.MustCompile(`^/api/permission/roles$`), "查看角色列表"},
		{"POST", regexp.MustCompile(`^/api/permission/roles$`), "创建角色"},
		{"PUT", regexp.MustCompile(`^/api/permission/roles/[^/]+/status$`), "修改角色状态"},
		{"DELETE", regexp.MustCompile(`^/api/permission/roles/[^/]+$`), "删除角色"},
		{"GET", regexp.MustCompile(`^/api/permission/list$`), "查看系统权限字典"},
		{"GET", regexp.MustCompile(`^/api/permission/role-permissions/[^/]+$`), "查看角色拥有权限"},
		{"POST", regexp.MustCompile(`^/api/permission/role-permissions$`), "分配角色权限"},

		// Sys Codes
		{"GET", regexp.MustCompile(`^/api/sys-codes/[^/]+$`), "查询系统代码"},
		{"POST", regexp.MustCompile(`^/api/sys-codes/[^/]+$`), "新增系统代码"},
		{"PUT", regexp.MustCompile(`^/api/sys-codes/[^/]+/[^/]+$`), "修改系统代码"},
		{"DELETE", regexp.MustCompile(`^/api/sys-codes/[^/]+/[^/]+$`), "删除系统代码"},

		// Logs
		{"GET", regexp.MustCompile(`^/api/version-logs/list$`), "查看版本日志"},
		{"GET", regexp.MustCompile(`^/api/audit-logs/list$`), "查看审计日志列表"},
		{"GET", regexp.MustCompile(`^/api/audit-logs/[^/]+$`), "查看审计日志详情"},
		{"POST", regexp.MustCompile(`^/api/error-logs/report$`), "上报前端错误"},
		{"GET", regexp.MustCompile(`^/api/error-logs/list$`), "查看错误日志列表"},
		{"GET", regexp.MustCompile(`^/api/error-logs/detail$`), "查看错误日志详情"},
	}
)

// getActionName 尝试根据请求的方法和路径获取中文化的动作名称
func getActionName(method, path string) string {
	for _, mapping := range apiActionMap {
		if mapping.method == method && mapping.pattern.MatchString(path) {
			return mapping.action
		}
	}
	// 如果未精确匹配，做个兜底，记录原始路由，防止漏记
	return "访问接口 " + method + " " + path
}

// sensitiveFields 记录操作日志时需要脱敏的敏感字段键名（大小写不敏感匹配）。
// [Security H4]: 覆盖密码/二次密码/刷新令牌/访问令牌等，避免凭据写入审计日志。
var sensitiveFields = []string{
	"password",
	"oldpassword",
	"newpassword",
	"refreshtoken",
	"accesstoken",
	"token",
	"secret",
}

// isSensitiveField 判断某字段名（转小写后）是否命中敏感字段列表
func isSensitiveField(name string) bool {
	lower := strings.ToLower(name)
	for _, f := range sensitiveFields {
		if lower == f {
			return true
		}
	}
	return false
}

// maskSensitiveMap 遍历 map，将敏感字段的值替换为脱敏占位符，返回新的 map（不改动原引用）。
func maskSensitiveMap(m map[string]interface{}) map[string]interface{} {
	out := make(map[string]interface{}, len(m))
	for k, v := range m {
		if isSensitiveField(k) {
			out[k] = "******"
		} else {
			out[k] = v
		}
	}
	return out
}

// maskSensitiveRaw 对非 JSON 的原始 body 字符串做敏感字段脱敏。
// 使用正则匹配常见形如 "key": "value" 或 key=value 的键值片段，将敏感键的值替换为占位符。
func maskSensitiveRaw(raw string) string {
	if raw == "" {
		return raw
	}
	for _, f := range sensitiveFields {
		// 匹配 "password": "xxx" 或 "password":"xxx"
		reQuoted := regexp.MustCompile(`(?i)("` + regexp.QuoteMeta(f) + `"\s*[:=]\s*")([^"]*)(")`)
		raw = reQuoted.ReplaceAllString(raw, "${1}******${3}")
		// 匹配 password=xxx（非引号包裹场景，如 form 编码）
		rePlain := regexp.MustCompile(`(?i)(\b` + regexp.QuoteMeta(f) + `\s*=\s*)([^&\s]*)`)
		raw = rePlain.ReplaceAllString(raw, "${1}******")
	}
	return raw
}

// OperationLog 记录用户操作的全局审计日志中间件
func OperationLog(r *ghttp.Request) {
	// 针对 OPTIONS 请求直接放行
	if r.Method == "OPTIONS" {
		r.Middleware.Next()
		return
	}

	userId := r.GetCtxVar("user_id").String()
	// 如果用户还没登录（比如公开接口），不走这个记录
	if userId == "" {
		r.Middleware.Next()
		return
	}

	method := r.Method
	path := r.URL.Path
	action := getActionName(method, path)

	// 跳过某些不想记录噪音的接口 (例如心跳、频繁自动刷新的等)
	if strings.Contains(path, "auth/refresh") {
		r.Middleware.Next()
		return
	}

	// 1. 获取请求参数细节
	details := g.Map{
		"ip_address": r.GetClientIp(),
		"user_agent": r.UserAgent(),
		"method":     method,
		"path":       path,
	}

	// 提取 Query Parameters
	querys := r.GetQueryMap()
	if len(querys) > 0 {
		details["queries"] = maskSensitiveMap(querys)
	}

	// 提取 Body (需要拷贝 Body 以免影响后续读取)
	// 注意：不能使用 r.GetBody() 获取，因为它缓存了前置加密中间件解密前的原始密文流。
	bodyBytes, _ := io.ReadAll(r.Body)
	if len(bodyBytes) > 0 {
		// 恢复 Request Body，供后续的 Controller 读取
		r.Body = io.NopCloser(bytes.NewBuffer(bodyBytes))
		r.ReloadParam() // [Safety]: 强制清除框架内缓存，要求后面的解析基于当前新的 io.NopCloser

		// 尝试解析 JSON
		if j, err := gjson.DecodeToJson(bodyBytes); err == nil {
			bodyMap := j.Map()
			// [Security H4]: 剔除所有敏感字段，避免凭据/令牌泄露到审计日志
			details["body"] = maskSensitiveMap(bodyMap)
		} else {
			// 不是标准的 JSON，记录截断的原始字符串，并对内嵌敏感字段做脱敏
			bodyStr := maskSensitiveRaw(string(bodyBytes))
			if len(bodyStr) > 500 {
				bodyStr = bodyStr[:500] + "..." // 截断超长字符串
			}
			details["body_raw"] = bodyStr
		}
	}

	// 2. 将控制权交给下一个中间件（执行目标方法）
	r.Middleware.Next()

	// 异步持久化操作日志
	service.Audit().CreateLog(r.Context(), userId, action, details)
}
