// @file internal/logic/excel/excel.go
// @description Excel 导出服务逻辑实现。
// @modification
//   - [修复]: 适配维护任务搜索参数，解决编译报错。
//   - [优化]: 导出功能支持搜索过滤。

package excel

import (
	"bytes"
	"context"
	"fmt"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/xuri/excelize/v2"
)

type sExcel struct{}

func init() {
	service.RegisterExcel(New())
}

// New 返回 Excel 服务实例。
func New() service.IExcel {
	return &sExcel{}
}

// ExportServers 导出服务器列表
func (s *sExcel) ExportServers(ctx context.Context, params model.ServerSearchParams) ([]byte, error) {
	result, err := service.Server().GetPaginatedServers(ctx, 1, 10000, params)
	if err != nil {
		return nil, err
	}

	f := excelize.NewFile()
	defer func() {
		if err := f.Close(); err != nil {
			fmt.Println("Error closing excel file:", err)
		}
	}()

	sheetName := "Servers"
	index, err := f.NewSheet(sheetName)
	if err != nil {
		return nil, err
	}
	f.SetActiveSheet(index)

	if err := f.DeleteSheet("Sheet1"); err != nil {
		return nil, gerror.Wrap(err, "删除默认工作表失败")
	}

	headers := []string{"客户名称", "服务器名称", "IP 地址", "角色", "使用备注", "创建时间"}
	for i, header := range headers {
		cell, err := excelize.CoordinatesToCellName(i+1, 1)
		if err != nil {
			return nil, err
		}
		if err := f.SetCellValue(sheetName, cell, header); err != nil {
			return nil, err
		}
	}

	// [样式优化]: 定义并应用自动换行样式
	wrapStyle, err := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{
			WrapText: true,
			Vertical: "top",
		},
	})
	if err == nil {
		_ = f.SetColStyle(sheetName, "E", wrapStyle) // 使用备注列
		// [优化]: 设置列宽
		_ = f.SetColWidth(sheetName, "A", "A", 30) // 客户名称
		_ = f.SetColWidth(sheetName, "B", "B", 25) // 服务器名称
		_ = f.SetColWidth(sheetName, "C", "C", 20) // IP 地址
		_ = f.SetColWidth(sheetName, "D", "D", 15) // 角色
		_ = f.SetColWidth(sheetName, "E", "E", 80) // 使用备注
		_ = f.SetColWidth(sheetName, "F", "F", 22) // 创建时间
	}

	for i, row := range result.Data {
		rowNum := i + 2
		_ = f.SetCellValue(sheetName, fmt.Sprintf("A%d", rowNum), row.CustomerName)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("B%d", rowNum), row.ServerName)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("C%d", rowNum), row.IpAddress)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("D%d", rowNum), row.RoleName)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("E%d", rowNum), utility.StripHTML(row.UsageNote))

		createdAt := ""
		if row.CreatedAt != nil {
			createdAt = row.CreatedAt.String()
		}
		_ = f.SetCellValue(sheetName, fmt.Sprintf("F%d", rowNum), createdAt)
	}

	buffer := new(bytes.Buffer)
	if err := f.Write(buffer); err != nil {
		return nil, err
	}

	return buffer.Bytes(), nil
}

// ExportChangelogs 根据提供的过滤条件，获取全量的更新日志记录数据，并将其打包转换为 Excel 文件字节流。
// 该方法会自动处理工作表创建、表头写入、样式定义及自动换行等细节处理。
func (s *sExcel) ExportChangelogs(ctx context.Context, searchParams *model.ChangelogSearchParams) ([]byte, error) {
	result, err := service.Changelog().GetPaginatedChangelogs(ctx, 1, 10000, searchParams)
	if err != nil {
		return nil, err
	}

	f := excelize.NewFile()
	defer func() {
		if err := f.Close(); err != nil {
			fmt.Println("Error closing excel file:", err)
		}
	}()

	sheetName := "Changelogs"
	index, err := f.NewSheet(sheetName)
	if err != nil {
		return nil, err
	}
	f.SetActiveSheet(index)

	if err := f.DeleteSheet("Sheet1"); err != nil {
		return nil, gerror.Wrap(err, "删除默认工作表失败")
	}

	headers := []string{"客户名称", "更新类型", "状态", "发布时间", "完成时间", "更新内容"}
	for i, header := range headers {
		cell, err := excelize.CoordinatesToCellName(i+1, 1)
		if err != nil {
			return nil, err
		}
		if err := f.SetCellValue(sheetName, cell, header); err != nil {
			return nil, err
		}
	}

	// [样式优化]: 定义并应用自动换行样式
	wrapStyle, err := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{
			WrapText: true,
			Vertical: "top",
		},
	})
	if err == nil {
		_ = f.SetColStyle(sheetName, "F", wrapStyle) // 更新内容列
		// [优化]: 设置列宽
		_ = f.SetColWidth(sheetName, "A", "A", 30) // 客户名称
		_ = f.SetColWidth(sheetName, "B", "B", 15) // 更新类型
		_ = f.SetColWidth(sheetName, "C", "C", 12) // 状态
		_ = f.SetColWidth(sheetName, "D", "E", 22) // 发布/完成时间
		_ = f.SetColWidth(sheetName, "F", "F", 80) // 更新内容
	}

	for i, row := range result.Data {
		rowNum := i + 2
		_ = f.SetCellValue(sheetName, fmt.Sprintf("A%d", rowNum), row.CustomerName)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("B%d", rowNum), row.UpdateTypeName)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("C%d", rowNum), row.StatusName)

		updateTime := ""
		if row.UpdateTime != nil {
			updateTime = row.UpdateTime.String()
		}
		_ = f.SetCellValue(sheetName, fmt.Sprintf("D%d", rowNum), updateTime)

		completionTime := ""
		if row.CompletionTime != nil {
			completionTime = row.CompletionTime.String()
		}
		_ = f.SetCellValue(sheetName, fmt.Sprintf("E%d", rowNum), completionTime)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("F%d", rowNum), utility.StripHTML(row.UpdateContent))
	}

	buffer := new(bytes.Buffer)
	if err := f.Write(buffer); err != nil {
		return nil, err
	}

	return buffer.Bytes(), nil
}

// ExportMaintenanceTasks 依据结构化的过滤条件查询维护任务列表，并将查询得到的数据格式化输出为 Excel 文件。
// 该文件内容将用于后台的数据备份、报表下载等操作，同样配备了合适的列宽和列名称。
func (s *sExcel) ExportMaintenanceTasks(ctx context.Context, params model.MaintenanceSearchParams) ([]byte, error) {
	result, err := service.Maintenance().GetPaginatedMaintenanceTasks(ctx, 1, 10000, params)
	if err != nil {
		return nil, err
	}

	f := excelize.NewFile()
	defer func() {
		if err := f.Close(); err != nil {
			fmt.Println("Error closing excel file:", err)
		}
	}()

	sheetName := "MaintenanceTasks"
	index, err := f.NewSheet(sheetName)
	if err != nil {
		return nil, err
	}
	f.SetActiveSheet(index)

	if err := f.DeleteSheet("Sheet1"); err != nil {
		return nil, gerror.Wrap(err, "删除默认工作表失败")
	}

	headers := []string{"任务名称", "类型", "状态", "发布时间", "完成时间", "目标对象"}
	for i, header := range headers {
		cell, err := excelize.CoordinatesToCellName(i+1, 1)
		if err != nil {
			return nil, err
		}
		if err := f.SetCellValue(sheetName, cell, header); err != nil {
			return nil, err
		}
	}

	// [样式优化]: 定义并应用自动换行样式
	wrapStyle, err := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{
			WrapText: true,
			Vertical: "top",
		},
	})
	if err == nil {
		_ = f.SetColStyle(sheetName, "A", wrapStyle) // 任务名称列
		// [优化]: 设置列宽
		_ = f.SetColWidth(sheetName, "A", "A", 80) // 任务名称
		_ = f.SetColWidth(sheetName, "B", "B", 15) // 类型
		_ = f.SetColWidth(sheetName, "C", "C", 12) // 状态
		_ = f.SetColWidth(sheetName, "D", "E", 22) // 发布/完成时间
		_ = f.SetColWidth(sheetName, "F", "F", 50) // 目标对象
	}

	for i, row := range result.Data {
		rowNum := i + 2
		_ = f.SetCellValue(sheetName, fmt.Sprintf("A%d", rowNum), utility.StripHTML(row.TaskName))
		_ = f.SetCellValue(sheetName, fmt.Sprintf("B%d", rowNum), row.TaskTypeName)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("C%d", rowNum), row.StatusName)

		createdAt := ""
		if row.CreatedAt != nil {
			createdAt = row.CreatedAt.String()
		}
		_ = f.SetCellValue(sheetName, fmt.Sprintf("D%d", rowNum), createdAt)

		completionTime := ""
		if row.CompletionTime != nil {
			completionTime = row.CompletionTime.String()
		}
		_ = f.SetCellValue(sheetName, fmt.Sprintf("E%d", rowNum), completionTime)
		_ = f.SetCellValue(sheetName, fmt.Sprintf("F%d", rowNum), row.TargetNames)
	}

	buffer := new(bytes.Buffer)
	if err := f.Write(buffer); err != nil {
		return nil, err
	}

	return buffer.Bytes(), nil
}
