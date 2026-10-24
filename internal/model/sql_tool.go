// @file internal/model/sql_tool.go
// @description SQL 查询工具模块的业务模型定义，与前端 sql-tool.models.ts 逐字段对齐。

package model

// ColumnMeta 查询结果列元数据（由后端随结果集下发，前端不自行猜测可编辑性）。
type ColumnMeta struct {
	Name          string  `json:"name"`
	Type          string  `json:"type"`
	Nullable      bool    `json:"nullable"`
	Key           string  `json:"key"`
	Default       *string `json:"default"`
	Comment       *string `json:"comment"`
	Extra         string  `json:"extra"`
	Editable      bool    `json:"editable"`
	Pk            bool    `json:"pk"`
	AutoIncrement bool    `json:"autoIncrement"`
	Binary        bool    `json:"binary"`
}

// ResultSet 单条语句的执行结果集。
type ResultSet struct {
	Index     int          `json:"index"`
	Columns   []ColumnMeta `json:"columns"`
	Rows      [][]any      `json:"rows"`
	RowCount  int          `json:"rowCount"`
	ElapsedMs int64        `json:"elapsedMs"`
	Truncated bool         `json:"truncated"`
	// Write 标识该结果集来自 INSERT/UPDATE/DELETE；
	// 此时 Rows/Columns 为空，AffectedRows 为受影响行数，RowCount 与之一致。
	Write        bool  `json:"write"`
	AffectedRows int64 `json:"affectedRows"`
}

// QueryResponse 查询响应：可能包含多个结果集（多条只读语句）。
// Editable/Table/Columns/PkColumns/HasVersion 描述整个查询的可编辑性，
// 仅纯单表 SELECT 时非空，否则 Editable=false、Table=""。
type QueryResponse struct {
	Results    []ResultSet  `json:"results"`
	Editable   bool         `json:"editable"`
	Table      string       `json:"table"`
	Columns    []ColumnMeta `json:"columns"`
	PkColumns  []string     `json:"pkColumns"`
	HasVersion bool         `json:"hasVersion"`
}

// TableMeta 表元数据（对象树节点）。
type TableMeta struct {
	Name    string       `json:"name"`
	Comment string       `json:"comment"`
	Columns []ColumnMeta `json:"columns"`
}

// ViewMeta 视图元数据。
type ViewMeta struct {
	Name       string `json:"name"`
	Comment    string `json:"comment"`
	Definition string `json:"definition"`
}

// MetaResponse 元数据响应（当前库的表/视图/字段）。
type MetaResponse struct {
	Database string      `json:"database"`
	Tables   []TableMeta `json:"tables"`
	Views    []ViewMeta  `json:"views"`
}

// ConnectionInfo 连接信息。
type ConnectionInfo struct {
	Database string `json:"database"`
	Version  string `json:"version"`
	Status   string `json:"status"`
}

// WriteResult 写接口统一响应。
type WriteResult struct {
	AffectedRows int64 `json:"affectedRows"`
}

// CancelResult 取消接口响应。
type CancelResult struct {
	Cancelled bool `json:"cancelled"`
}

// ExportAuditResult 导出审计回写响应。
type ExportAuditResult struct {
	Ok bool `json:"ok"`
}
