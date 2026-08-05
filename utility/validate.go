// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/validate.go
// @description 提供通用的请求字段校验工具函数。
package utility

import (
	"opsboard-backend/internal/codes"
)

// FieldRule 表示一条字段校验规则，执行后返回错误或 nil。
type FieldRule func() error

// CheckFields 按序执行所有校验规则，遇到第一条失败规则即返回对应错误。
// 用法示例：
//
//	err := utility.CheckFields(
//	    utility.RequireUint(req.CustomerID, "请选择所属客户"),
//	    utility.RequireHTML(req.UpdateContent, "更新内容不能为空"),
//	)
func CheckFields(rules ...FieldRule) error {
	for _, rule := range rules {
		if err := rule(); err != nil {
			return err
		}
	}
	return nil
}

// RequireUint 校验 uint 字段不能为零值（即未选择）。
// GoFrame 的 required tag 无法拦截 uint=0，此函数用于弥补此缺口。
func RequireUint(val uint, msg string) FieldRule {
	return func() error {
		if val == 0 {
			return codes.WithDetail(codes.InvalidParams, msg)
		}
		return nil
	}
}

// RequireHTML 校验 HTML 富文本去除所有标签后，纯文本内容不能为空。
// 用于处理前端富文本编辑器可能发来 "<p></p>" 等空白标签的情况。
func RequireHTML(html string, msg string) FieldRule {
	return func() error {
		if StripHTML(html) == "" {
			return codes.WithDetail(codes.InvalidParams, msg)
		}
		return nil
	}
}

// RequireMapField 校验 map[string]interface{} 中指定 key 存在时，其值不能为空字符串。
// 主要用于 Logic 层 Update 方法（接收 map 而非 struct），统一替代手动的 for 循环校验。
// 若 key 不在 map 中则跳过（表示此次更新未修改该字段）。
func RequireMapField(m map[string]interface{}, key, msg string) FieldRule {
	return func() error {
		val, exists := m[key]
		if !exists {
			return nil // 未传递该字段，不校验
		}
		if s, ok := val.(string); ok && s == "" {
			return codes.WithDetail(codes.InvalidParams, msg)
		}
		return nil
	}
}
