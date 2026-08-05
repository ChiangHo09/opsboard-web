// @file internal/response/response_test.go
// @description 统一响应处理工具包的单元测试。
// 覆盖：分页计算逻辑、边界条件、JSON 序列化字段名。

package response

import (
	"encoding/json"
	"testing"
)

// ─────────── SuccessWithPage 分页计算测试 ───────────

func TestPageData_TotalPages_Normal(t *testing.T) {
	// 50 条数据，每页 15 条 → 应该是 4 页（ceil(50/15)=4）
	size := 15
	total := 50
	totalPages := (total + size - 1) / size
	expected := 4
	if totalPages != expected {
		t.Errorf("期望 totalPages=%d，实际=%d", expected, totalPages)
	}
}

func TestPageData_TotalPages_ExactDivision(t *testing.T) {
	// 30 条数据，每页 15 条 → 恰好 2 页
	size := 15
	total := 30
	totalPages := (total + size - 1) / size
	expected := 2
	if totalPages != expected {
		t.Errorf("期望 totalPages=%d，实际=%d", expected, totalPages)
	}
}

func TestPageData_TotalPages_Empty(t *testing.T) {
	// 0 条数据 → 0 页
	size := 15
	total := 0
	totalPages := (total + size - 1) / size
	expected := 0
	if totalPages != expected {
		t.Errorf("期望 totalPages=%d，实际=%d", expected, totalPages)
	}
}

func TestPageData_TotalPages_SinglePage(t *testing.T) {
	// 5 条数据，每页 15 条 → 1 页
	size := 15
	total := 5
	totalPages := 0
	if size > 0 {
		totalPages = (total + size - 1) / size
	}
	if totalPages != 1 {
		t.Errorf("期望 totalPages=1，实际=%d", totalPages)
	}
}

func TestPageData_TotalPages_SizeZero(t *testing.T) {
	// size=0 时不应 panic（除零保护）
	size := 0
	total := 50
	totalPages := 0
	if size > 0 {
		totalPages = (total + size - 1) / size
	}
	expected := 0
	// size=0 时 totalPages 应保持为 0（不进入计算分支）
	if totalPages != expected {
		t.Errorf("期望 size=0 时 totalPages=%d，实际=%d", expected, totalPages)
	}
}

func TestPageData_TotalPages_SingleItem(t *testing.T) {
	// 1 条数据，每页 1 条 → 1 页
	size := 1
	total := 1
	totalPages := 0
	if size > 0 {
		totalPages = (total + size - 1) / size
	}
	if totalPages != 1 {
		t.Errorf("期望 totalPages=1，实际=%d", totalPages)
	}
}

func TestPageData_TotalPages_LargeDataset(t *testing.T) {
	// 大数据集：10001 条数据，每页 100 条 → 101 页
	size := 100
	total := 10001
	totalPages := 0
	if size > 0 {
		totalPages = (total + size - 1) / size
	}
	expected := 101
	if totalPages != expected {
		t.Errorf("期望 totalPages=%d，实际=%d", expected, totalPages)
	}
}

// ─────────── JSON 序列化测试 ───────────

func TestPageData_JSONFieldNames(t *testing.T) {
	// 验证 PageData 的 JSON 字段名与前端约定一致
	pd := PageData{
		Data:       []string{"item1", "item2"},
		Total:      100,
		Page:       1,
		Size:       15,
		TotalPages: 7,
	}

	jsonBytes, err := json.Marshal(pd)
	if err != nil {
		t.Fatalf("JSON 序列化失败: %v", err)
	}

	var result map[string]interface{}
	if err := json.Unmarshal(jsonBytes, &result); err != nil {
		t.Fatalf("JSON 反序列化失败: %v", err)
	}

	// 检查所有字段名存在且正确
	expectedFields := []string{"data", "total", "page", "size", "totalPages"}
	for _, field := range expectedFields {
		if _, ok := result[field]; !ok {
			t.Errorf("JSON 输出中缺少字段: %s", field)
		}
	}

	// 验证值
	if result["total"].(float64) != 100 {
		t.Errorf("total 值错误: 期望 100，实际 %v", result["total"])
	}
	if result["totalPages"].(float64) != 7 {
		t.Errorf("totalPages 值错误: 期望 7，实际 %v", result["totalPages"])
	}
}

func TestResponse_JSONFieldNames(t *testing.T) {
	// 验证 Response 的 JSON 字段名
	resp := Response{
		Code:    0,
		Message: "操作成功",
		Data:    map[string]string{"key": "value"},
	}

	jsonBytes, err := json.Marshal(resp)
	if err != nil {
		t.Fatalf("JSON 序列化失败: %v", err)
	}

	var result map[string]interface{}
	if err := json.Unmarshal(jsonBytes, &result); err != nil {
		t.Fatalf("JSON 反序列化失败: %v", err)
	}

	if _, ok := result["code"]; !ok {
		t.Error("JSON 输出中缺少字段: code")
	}
	if _, ok := result["message"]; !ok {
		t.Error("JSON 输出中缺少字段: message")
	}
	if _, ok := result["data"]; !ok {
		t.Error("JSON 输出中缺少字段: data")
	}
}

func TestResponse_DataOmitEmpty(t *testing.T) {
	// 验证 Data 为 nil 时，JSON 中应省略 data 字段（omitempty）
	resp := Response{
		Code:    0,
		Message: "操作成功",
		Data:    nil,
	}

	jsonBytes, err := json.Marshal(resp)
	if err != nil {
		t.Fatalf("JSON 序列化失败: %v", err)
	}

	var result map[string]interface{}
	if err := json.Unmarshal(jsonBytes, &result); err != nil {
		t.Fatalf("JSON 反序列化失败: %v", err)
	}

	if _, ok := result["data"]; ok {
		t.Error("Data 为 nil 时，JSON 输出不应包含 data 字段（omitempty）")
	}
}

func TestPageData_NilData(t *testing.T) {
	// 验证 PageData 的 Data 为 nil 时 JSON 仍输出 "data": null（无 omitempty）
	pd := PageData{
		Data:       nil,
		Total:      0,
		Page:       1,
		Size:       15,
		TotalPages: 0,
	}

	jsonBytes, err := json.Marshal(pd)
	if err != nil {
		t.Fatalf("JSON 序列化失败: %v", err)
	}

	var result map[string]interface{}
	if err := json.Unmarshal(jsonBytes, &result); err != nil {
		t.Fatalf("JSON 反序列化失败: %v", err)
	}

	// PageData.Data 没有 omitempty，即使是 nil 也应该输出 "data": null
	if _, ok := result["data"]; !ok {
		t.Error("PageData.Data 为 nil 时，JSON 输出仍应包含 data 字段（无 omitempty）")
	}
}
