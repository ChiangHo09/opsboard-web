// @file utility/validate_test.go
// @description utility.CheckFields 及各 FieldRule 构造函数的单元测试。

package utility

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

// TestRequireUint_Zero 零值应返回错误
func TestRequireUint_Zero(t *testing.T) {
	rule := RequireUint(0, "客户不能为空")
	err := rule()
	assert.Error(t, err, "uint=0 应触发校验错误")
}

// TestRequireUint_NonZero 非零值应通过
func TestRequireUint_NonZero(t *testing.T) {
	rule := RequireUint(1, "客户不能为空")
	err := rule()
	assert.NoError(t, err, "uint>0 不应触发校验错误")
}

// TestRequireHTML_EmptyTag <p></p> 应被识别为空内容
func TestRequireHTML_EmptyTag(t *testing.T) {
	rule := RequireHTML("<p></p>", "内容不能为空")
	err := rule()
	assert.Error(t, err, "空 HTML 标签应触发校验错误")
}

// TestRequireHTML_Blank 空字符串应触发错误
func TestRequireHTML_Blank(t *testing.T) {
	rule := RequireHTML("", "内容不能为空")
	err := rule()
	assert.Error(t, err, "空字符串应触发校验错误")
}

// TestRequireHTML_WithContent 有文本内容的 HTML 应通过
func TestRequireHTML_WithContent(t *testing.T) {
	rule := RequireHTML("<p>有效内容</p>", "内容不能为空")
	err := rule()
	assert.NoError(t, err, "有实质内容的 HTML 不应触发校验错误")
}

// TestCheckFields_AllPass 所有规则通过时返回 nil
func TestCheckFields_AllPass(t *testing.T) {
	err := CheckFields(
		RequireUint(1, "客户不能为空"),
		RequireHTML("<p>内容</p>", "内容不能为空"),
	)
	assert.NoError(t, err)
}

// TestCheckFields_FirstFail 遇到第一条失败规则立即返回错误
func TestCheckFields_FirstFail(t *testing.T) {
	err := CheckFields(
		RequireUint(0, "客户不能为空"),           // 失败
		RequireHTML("<p>内容</p>", "内容不能为空"), // 此条不应被执行
	)
	assert.Error(t, err)
}
