// @file operation_log_masking_test.go
// @description 操作日志敏感字段脱敏函数 (Security H4) 的单元测试。

package middleware

import "testing"

func TestMaskSensitiveMap(t *testing.T) {
	input := map[string]interface{}{
		"password":     "p@ssword123",
		"newPassword":  "newpass456",
		"oldPassword":  "oldpass",
		"refreshToken": "rftoken-abc",
		"accessToken":  "acc-token",
		"token":        "plain-token",
		"username":     "admin", // 非敏感，应保留
		"nickname":     "管理员",
		"note":         "normal text",
	}
	out := maskSensitiveMap(input)

	wantMasked := []string{"password", "newPassword", "oldPassword", "refreshToken", "accessToken", "token"}
	for _, k := range wantMasked {
		if got, ok := out[k]; !ok || got != "******" {
			t.Errorf("字段 %q 应被脱敏为 ******，实际=%v (存在=%v)", k, got, ok)
		}
	}

	// 非敏感字段保持原值
	if out["username"] != "admin" || out["nickname"] != "管理员" || out["note"] != "normal text" {
		t.Errorf("非敏感字段不应被修改: %v", out)
	}

	// 原 map 不应被改动
	if input["password"] != "p@ssword123" {
		t.Error("maskSensitiveMap 不应修改原始 map")
	}
}

func TestMaskSensitiveRaw_JSONStyle(t *testing.T) {
	raw := `{"username":"admin","password":"secret123","msg":"hi"}`
	out := maskSensitiveRaw(raw)
	if contains(out, "secret123") {
		t.Errorf("密码明文仍出现在脱敏结果中: %s", out)
	}
	if !contains(out, "******") {
		t.Errorf("脱敏结果应包含掩码占位符: %s", out)
	}
	if !contains(out, "admin") || !contains(out, "hi") {
		t.Errorf("非敏感内容不应被误删: %s", out)
	}
}

func TestMaskSensitiveRaw_FormStyle(t *testing.T) {
	raw := `username=admin&newPassword=abc123&refreshToken=tok123&remember=1`
	out := maskSensitiveRaw(raw)
	if contains(out, "abc123") || contains(out, "tok123") {
		t.Errorf("敏感值未被脱敏: %s", out)
	}
	if !contains(out, "admin") || !contains(out, "1") {
		t.Errorf("非敏感值不应被误删: %s", out)
	}
}

func TestMaskSensitiveRaw_Empty(t *testing.T) {
	if out := maskSensitiveRaw(""); out != "" {
		t.Errorf("空字符串应原样返回，实际=%q", out)
	}
}

func contains(haystack, needle string) bool {
	for i := 0; i+len(needle) <= len(haystack); i++ {
		if haystack[i:i+len(needle)] == needle {
			return true
		}
	}
	return false
}
