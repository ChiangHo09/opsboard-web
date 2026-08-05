// @file internal/codes/codes_test.go
// @description 统一错误码系统的单元测试。
// 覆盖：BizError 接口实现、New/WithDetail 创建、预定义错误码值验证。

package codes

import (
	"strings"
	"testing"
)

// ─────────── BizError 接口测试 ───────────

func TestNew_Basic(t *testing.T) {
	// 基本创建：验证 Code、Message、Detail
	err := New(10001, "请求参数错误", "缺少必填字段")
	if err.Code() != 10001 {
		t.Errorf("期望 Code=10001，实际=%d", err.Code())
	}
	if err.Message() != "请求参数错误" {
		t.Errorf("期望 Message='请求参数错误'，实际='%s'", err.Message())
	}
	if err.Detail() != "缺少必填字段" {
		t.Errorf("期望 Detail='缺少必填字段'，实际='%v'", err.Detail())
	}
}

func TestNew_WithoutDetail(t *testing.T) {
	// 不传 detail 时应为 nil
	err := New(10000, "服务器错误")
	if err.Detail() != nil {
		t.Errorf("不传 detail 时应为 nil，实际=%v", err.Detail())
	}
}

func TestNew_ErrorInterface(t *testing.T) {
	// BizError 应实现 error 接口
	var e error = New(10001, "test error")
	if e == nil {
		t.Error("BizError 应实现 error 接口")
	}
}

func TestBizError_ErrorFormat(t *testing.T) {
	// Error() 应返回 "[code] message" 格式
	err := New(20001, "用户不存在")
	expected := "[20001] 用户不存在"
	if err.Error() != expected {
		t.Errorf("期望 Error()='%s'，实际='%s'", expected, err.Error())
	}
}

func TestBizError_ErrorFormat_Zero(t *testing.T) {
	// code=0 的情况
	err := New(0, "操作成功")
	expected := "[0] 操作成功"
	if err.Error() != expected {
		t.Errorf("期望 Error()='%s'，实际='%s'", expected, err.Error())
	}
}

// ─────────── WithDetail 测试 ───────────

func TestWithDetail_PreservesCodeAndMessage(t *testing.T) {
	original := New(10001, "请求参数错误")
	detailed := WithDetail(original, "username 字段为空")

	if detailed.Code() != original.Code() {
		t.Errorf("WithDetail 应保持原始 Code，期望=%d，实际=%d", original.Code(), detailed.Code())
	}
	if detailed.Message() != original.Message() {
		t.Errorf("WithDetail 应保持原始 Message，期望='%s'，实际='%s'", original.Message(), detailed.Message())
	}
	if detailed.Detail() != "username 字段为空" {
		t.Errorf("WithDetail 应设置新的 Detail，实际='%v'", detailed.Detail())
	}
}

func TestWithDetail_ReplacesDetail(t *testing.T) {
	original := New(10001, "请求参数错误", "原始 detail")
	detailed := WithDetail(original, "新的 detail")

	if detailed.Detail() != "新的 detail" {
		t.Errorf("WithDetail 应替换 detail，期望='新的 detail'，实际='%v'", detailed.Detail())
	}
}

func TestWithDetail_OriginalUnchanged(t *testing.T) {
	// 原始错误的 Detail 不应被修改
	original := New(10001, "请求参数错误")
	_ = WithDetail(original, "新增 detail")

	if original.Detail() != nil {
		t.Error("原始错误的 Detail 应保持 nil，不应被 WithDetail 修改")
	}
}

// ─────────── 预定义错误码值验证 ───────────

func TestPredefinedCodes_OK(t *testing.T) {
	if OK.Code() != 0 {
		t.Errorf("OK.Code() 期望=0，实际=%d", OK.Code())
	}
	if OK.Message() == "" {
		t.Error("OK.Message() 不应为空")
	}
}

func TestPredefinedCodes_CommonErrors(t *testing.T) {
	// 通用错误码 10000-19999
	tests := []struct {
		name   string
		err    BizError
		code   int
		hasMsg bool
	}{
		{"ServerInternal", ServerInternal, 10000, true},
		{"InvalidParams", InvalidParams, 10001, true},
		{"Unauthorized", Unauthorized, 10002, true},
		{"NotFound", NotFound, 10003, true},
		{"Forbidden", Forbidden, 10004, true},
		{"AlreadyExists", AlreadyExists, 10005, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if tt.err.Code() != tt.code {
				t.Errorf("%s.Code() 期望=%d，实际=%d", tt.name, tt.code, tt.err.Code())
			}
			if tt.hasMsg && tt.err.Message() == "" {
				t.Errorf("%s.Message() 不应为空", tt.name)
			}
		})
	}
}

func TestPredefinedCodes_BusinessErrors(t *testing.T) {
	// 业务模块错误码
	tests := []struct {
		name string
		err  BizError
		code int
	}{
		{"UserNotFound", UserNotFound, 20001},
		{"UserDisabled", UserDisabled, 20002},
		{"ServerNotFound", ServerNotFound, 30001},
		{"ServerAlreadyExists", ServerAlreadyExists, 30002},
		{"CustomerNotFound", CustomerNotFound, 40001},
		{"CustomerAlreadyExists", CustomerAlreadyExists, 40002},
		{"ProjectNotFound", ProjectNotFound, 50001},
		{"ProjectAlreadyExists", ProjectAlreadyExists, 50002},
		{"TicketNotFound", TicketNotFound, 60001},
		{"ChangelogNotFound", ChangelogNotFound, 70001},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if tt.err.Code() != tt.code {
				t.Errorf("%s.Code() 期望=%d，实际=%d", tt.name, tt.code, tt.err.Code())
			}
		})
	}
}

func TestPredefinedCodes_NoDuplicate(t *testing.T) {
	// 确保所有预定义错误码值互不重复
	allCodes := []BizError{
		OK, ServerInternal, InvalidParams, Unauthorized, NotFound, Forbidden, AlreadyExists,
		UserNotFound, UserDisabled,
		ServerNotFound, ServerAlreadyExists,
		CustomerNotFound, CustomerAlreadyExists,
		ProjectNotFound, ProjectAlreadyExists,
		TicketNotFound,
		ChangelogNotFound,
	}

	seen := make(map[int]string)
	for _, c := range allCodes {
		if existing, ok := seen[c.Code()]; ok {
			t.Errorf("错误码 %d 重复定义: '%s' 和 '%s'", c.Code(), existing, c.Message())
		}
		seen[c.Code()] = c.Message()
	}
}

func TestPredefinedCodes_ErrorContainsCode(t *testing.T) {
	// Error() 输出应包含错误码数字
	err := ServerInternal
	if !strings.Contains(err.Error(), "10000") {
		t.Errorf("Error() 应包含错误码数字 10000，实际='%s'", err.Error())
	}
}

func TestNew_WithMapDetail(t *testing.T) {
	// Detail 可以是任意类型（map）
	detail := map[string]string{"field": "username", "reason": "too short"}
	err := New(10001, "参数错误", detail)

	detailMap, ok := err.Detail().(map[string]string)
	if !ok {
		t.Fatal("Detail 应为 map[string]string 类型")
	}
	if detailMap["field"] != "username" {
		t.Errorf("Detail map 内容错误: %v", detailMap)
	}
}
