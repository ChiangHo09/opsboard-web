package excel_test

import (
	"bytes"
	"context"
	"regexp"
	"testing"

	_ "github.com/gogf/gf/contrib/drivers/mysql/v2"
	_ "opsboard-backend/internal/logic"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/service"

	"github.com/xuri/excelize/v2"
)

// TestExportChangelogs_DateFormat 验证更新日志导出时，第 D 列发布时间单元格应为 YYYY-MM-DD 格式，不含时分秒。
func TestExportChangelogs_DateFormat(t *testing.T) {
	ctx := context.Background()

	// 导出更新日志 Excel 数据流
	data, err := service.Excel().ExportChangelogs(ctx, &model.ChangelogSearchParams{})
	if err != nil {
		t.Fatalf("ExportChangelogs 执行失败: %v", err)
	}
	if len(data) == 0 {
		t.Fatal("导出的 Excel 数据流不应为空")
	}

	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("解析生成的 Excel 失败: %v", err)
	}
	defer func() {
		_ = f.Close()
	}()

	sheetName := "Changelogs"
	rows, err := f.GetRows(sheetName)
	if err != nil {
		t.Fatalf("读取工作表 %s 失败: %v", sheetName, err)
	}

	if len(rows) < 1 {
		t.Fatal("工作表至少应包含表头行")
	}

	// 验证表头
	expectedHeaders := []string{"客户名称", "更新类型", "状态", "发布时间", "更新内容"}
	for i, expected := range expectedHeaders {
		if i < len(rows[0]) && rows[0][i] != expected {
			t.Errorf("表头第 %d 列不匹配，预期 %s，实际 %s", i+1, expected, rows[0][i])
		}
	}

	// 匹配 YYYY-MM-DD 格式
	dateRegex := regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

	// 验证所有数据行的发布时间列（第 D 列，索引 3）
	for rowIndex := 1; rowIndex < len(rows); rowIndex++ {
		row := rows[rowIndex]
		if len(row) > 3 {
			updateTimeVal := row[3]
			if updateTimeVal != "" && !dateRegex.MatchString(updateTimeVal) {
				t.Errorf("第 %d 行发布时间格式不合规: 实际为 '%s'，应为 YYYY-MM-DD 格式且不含时分秒", rowIndex+1, updateTimeVal)
			}
		}
	}
}

// TestExportMaintenanceTasks_DateFormat 验证维护任务导出时，第 D 列发布时间单元格应为 YYYY-MM-DD 格式，不含时分秒。
func TestExportMaintenanceTasks_DateFormat(t *testing.T) {
	ctx := context.Background()

	// 导出维护任务 Excel 数据流
	data, err := service.Excel().ExportMaintenanceTasks(ctx, model.MaintenanceSearchParams{})
	if err != nil {
		t.Fatalf("ExportMaintenanceTasks 执行失败: %v", err)
	}
	if len(data) == 0 {
		t.Fatal("导出的 Excel 数据流不应为空")
	}

	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("解析生成的 Excel 失败: %v", err)
	}
	defer func() {
		_ = f.Close()
	}()

	sheetName := "MaintenanceTasks"
	rows, err := f.GetRows(sheetName)
	if err != nil {
		t.Fatalf("读取工作表 %s 失败: %v", sheetName, err)
	}

	if len(rows) < 1 {
		t.Fatal("工作表至少应包含表头行")
	}

	// 验证表头
	expectedHeaders := []string{"任务名称", "类型", "状态", "发布时间", "目标对象"}
	for i, expected := range expectedHeaders {
		if i < len(rows[0]) && rows[0][i] != expected {
			t.Errorf("表头第 %d 列不匹配，预期 %s，实际 %s", i+1, expected, rows[0][i])
		}
	}

	// 匹配 YYYY-MM-DD 格式
	dateRegex := regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

	// 验证所有数据行的发布时间列（第 D 列，索引 3）
	for rowIndex := 1; rowIndex < len(rows); rowIndex++ {
		row := rows[rowIndex]
		if len(row) > 3 {
			pubTimeVal := row[3]
			if pubTimeVal != "" && !dateRegex.MatchString(pubTimeVal) {
				t.Errorf("第 %d 行发布时间格式不合规: 实际为 '%s'，应为 YYYY-MM-DD 格式且不含时分秒", rowIndex+1, pubTimeVal)
			}
		}
	}
}
