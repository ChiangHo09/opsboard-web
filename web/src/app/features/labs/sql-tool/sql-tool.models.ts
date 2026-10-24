/**
 * SQL 查询工具前端类型模型（与后端 /api/sql-tool 协议逐字段对齐）
 */

/** 查询结果列元数据（由后端随结果集下发，前端不自行猜测可编辑性） */
export interface ColumnMeta {
  name: string;
  type: string;
  nullable: boolean;
  key: string;
  default: string | null;
  comment: string | null;
  extra: string;
  editable: boolean;
  pk: boolean;
  autoIncrement: boolean;
  binary: boolean;
}

/** 单条语句的执行结果集 */
export interface ResultSet {
  index: number;
  columns: ColumnMeta[];
  rows: (string | number | boolean | null)[][];
  rowCount: number;
  elapsedMs: number;
  truncated: boolean;
  /** 是否为 INSERT/UPDATE/DELETE 的变更结果集（此时 columns/rows 为空，affectedRows 为受影响行数） */
  write?: boolean;
  affectedRows?: number;
}

/** 查询响应：可能包含多个结果集（混合查询与变更语句） */
export interface QueryResponse {
  results: ResultSet[];
  editable: boolean;
  table: string;
  columns: ColumnMeta[];
  pkColumns: string[];
  hasVersion: boolean;
}

/** 表元数据 */
export interface TableMeta {
  name: string;
  comment: string;
  columns: ColumnMeta[];
}

/** 视图元数据 */
export interface ViewMeta {
  name: string;
  comment: string;
  definition: string;
}

/** 元数据响应 */
export interface MetaResponse {
  database: string;
  tables: TableMeta[];
  views: ViewMeta[];
}

/** 连接信息 */
export interface ConnectionInfo {
  database: string;
  version: string;
  status: string;
}

/** 新增行请求 */
export interface DataInsertReq {
  table: string;
  values: Record<string, string | number | boolean | null>;
}

/** 更新单行请求（乐观锁：original 为原值，changes 为变更值） */
export interface DataUpdateReq {
  table: string;
  pk: Record<string, string | number | boolean | null>;
  original: Record<string, string | number | boolean | null>;
  changes: Record<string, string | number | boolean | null>;
}

/** 删除行请求（pks 为主键对象数组，支持批量） */
export interface DataDeleteReq {
  table: string;
  pks: Record<string, string | number | boolean | null>[];
}

/** 批量更新请求（多行统一设为同一值） */
export interface BulkUpdateReq {
  table: string;
  pks: Record<string, string | number | boolean | null>[];
  changes: Record<string, string | number | boolean | null>;
}

/** 导出审计请求 */
export interface ExportAuditReq {
  table: string;
  rowCount: number;
  resultIndex: number;
}

/** 取消查询请求 */
export interface CancelReq {
  requestId: string;
}

/** 执行查询请求 */
export interface QueryReq {
  sql: string;
  requestId: string;
}

/** 写接口响应 */
export interface WriteResult {
  affectedRows: number;
}

/** 取消接口响应 */
export interface CancelResult {
  cancelled: boolean;
}

/** 导出审计响应 */
export interface ExportAuditResult {
  ok: boolean;
}

/** 乐观锁冲突错误码 */
export const OPTIMISTIC_LOCK_CONFLICT_CODE = 409000;

/** 单元格值截断展示阈值 */
export const CELL_DISPLAY_LIMIT = 200;
