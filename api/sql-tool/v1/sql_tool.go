// @file api/sql-tool/v1/sql_tool.go
// @description SQL 查询工具相关的 API 请求和响应结构定义（路由分组 /api/sql-tool）。

package v1

import (
	"opsboard-backend/internal/model"

	"github.com/gogf/gf/v2/frame/g"
)

// QueryReq 执行只读 SQL 查询（仅 SELECT/WITH/EXPLAIN，多条以分号分隔）。
type QueryReq struct {
	g.Meta    `path:"/query" method:"post" tags:"SqlTool" summary:"执行只读 SQL 查询"`
	Sql       string `json:"sql" v:"required#SQL 语句不能为空"`
	RequestId string `json:"requestId" v:"required#requestId 不能为空"`
}

// QueryRes 查询响应。
type QueryRes struct {
	model.QueryResponse
}

// CancelReq 取消执行中的查询。
type CancelReq struct {
	g.Meta    `path:"/cancel" method:"post" tags:"SqlTool" summary:"取消执行中的查询"`
	RequestId string `json:"requestId" v:"required#requestId 不能为空"`
}

// CancelRes 取消响应。
type CancelRes struct {
	model.CancelResult
}

// MetaReq 读取数据库元数据缓存。
type MetaReq struct {
	g.Meta `path:"/meta" method:"get" tags:"SqlTool" summary:"读取数据库元数据缓存"`
}

// MetaRes 元数据响应。
type MetaRes struct {
	model.MetaResponse
}

// RefreshReq 刷新数据库元数据缓存并返回最新数据。
type RefreshReq struct {
	g.Meta `path:"/refresh" method:"get" tags:"SqlTool" summary:"刷新数据库元数据缓存"`
}

// RefreshRes 元数据响应。
type RefreshRes struct {
	model.MetaResponse
}

// ConnectionReq 获取当前数据库连接信息。
type ConnectionReq struct {
	g.Meta `path:"/connection" method:"get" tags:"SqlTool" summary:"获取数据库连接信息"`
}

// ConnectionRes 连接信息响应。
type ConnectionRes struct {
	model.ConnectionInfo
}

// DataInsertReq 新增单行。
type DataInsertReq struct {
	g.Meta `path:"/data/insert" method:"post" tags:"SqlTool" summary:"新增单行数据"`
	Table  string                 `json:"table" v:"required#表名不能为空"`
	Values map[string]interface{} `json:"values" v:"required#新增内容不能为空"`
}

// DataInsertRes 写结果响应。
type DataInsertRes struct {
	model.WriteResult
}

// DataUpdateReq 更新单行（乐观锁：original 为修改前行数据，changes 为变更值）。
type DataUpdateReq struct {
	g.Meta   `path:"/data/update" method:"post" tags:"SqlTool" summary:"更新单行数据"`
	Table    string                 `json:"table" v:"required#表名不能为空"`
	Pk       map[string]interface{} `json:"pk" v:"required#主键不能为空"`
	Original map[string]interface{} `json:"original"`
	Changes  map[string]interface{} `json:"changes" v:"required#变更内容不能为空"`
}

// DataUpdateRes 写结果响应。
type DataUpdateRes struct {
	model.WriteResult
}

// DataDeleteReq 删除单行/多行（pks 为主键对象数组，支持批量）。
type DataDeleteReq struct {
	g.Meta `path:"/data/delete" method:"post" tags:"SqlTool" summary:"删除单行/多行数据"`
	Table  string                   `json:"table" v:"required#表名不能为空"`
	Pks    []map[string]interface{} `json:"pks" v:"required#主键列表不能为空"`
}

// DataDeleteRes 写结果响应。
type DataDeleteRes struct {
	model.WriteResult
}

// BulkUpdateReq 批量更新（多行统一设为同一值）。
type BulkUpdateReq struct {
	g.Meta  `path:"/data/bulk-update" method:"post" tags:"SqlTool" summary:"批量更新数据"`
	Table   string                   `json:"table" v:"required#表名不能为空"`
	Pks     []map[string]interface{} `json:"pks" v:"required#主键列表不能为空"`
	Changes map[string]interface{}   `json:"changes" v:"required#变更内容不能为空"`
}

// BulkUpdateRes 写结果响应。
type BulkUpdateRes struct {
	model.WriteResult
}

// ExportAuditReq 导出审计回写（前端导出 Excel 后上报）。
type ExportAuditReq struct {
	g.Meta      `path:"/export-audit" method:"post" tags:"SqlTool" summary:"导出结果审计回写"`
	Table       string `json:"table" v:"required#表名不能为空"`
	RowCount    int    `json:"rowCount"`
	ResultIndex int    `json:"resultIndex"`
}

// ExportAuditRes 导出审计响应。
type ExportAuditRes struct {
	model.ExportAuditResult
}
