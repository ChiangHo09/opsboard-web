import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client.service';
import {
  BulkUpdateReq,
  CancelResult,
  ConnectionInfo,
  DataDeleteReq,
  DataInsertReq,
  DataUpdateReq,
  ExportAuditReq,
  ExportAuditResult,
  MetaResponse,
  QueryReq,
  QueryResponse,
  WriteResult
} from './sql-tool.models';

/**
 * SQL 查询工具 API 封装（路由分组 /api/sql-tool，响应由 ApiClient 统一解包）
 */
@Injectable({ providedIn: 'root' })
export class SqlToolApiService {
  private readonly api = inject(ApiClient);

  /** 执行查询（仅 SELECT/WITH/EXPLAIN，多条以分号分隔） */
  executeQuery(req: QueryReq): Promise<QueryResponse> {
    return firstValueFrom(this.api.post<QueryResponse>('/sql-tool/query', req));
  }

  /** 取消执行中的查询 */
  cancel(requestId: string): Promise<CancelResult> {
    return firstValueFrom(this.api.post<CancelResult>('/sql-tool/cancel', { requestId }));
  }

  /** 读取元数据缓存 */
  getMeta(): Promise<MetaResponse> {
    return firstValueFrom(this.api.get<MetaResponse>('/sql-tool/meta'));
  }

  /** 刷新元数据缓存并返回最新数据 */
  refreshMeta(): Promise<MetaResponse> {
    return firstValueFrom(this.api.get<MetaResponse>('/sql-tool/refresh'));
  }

  /** 当前数据库连接信息 */
  getConnection(): Promise<ConnectionInfo> {
    return firstValueFrom(this.api.get<ConnectionInfo>('/sql-tool/connection'));
  }

  /** 新增单行 */
  insert(req: DataInsertReq): Promise<WriteResult> {
    return firstValueFrom(this.api.post<WriteResult>('/sql-tool/data/insert', req));
  }

  /** 更新单行（带乐观锁原值） */
  update(req: DataUpdateReq): Promise<WriteResult> {
    return firstValueFrom(this.api.post<WriteResult>('/sql-tool/data/update', req));
  }

  /** 删除单行/多行 */
  delete(req: DataDeleteReq): Promise<WriteResult> {
    return firstValueFrom(this.api.post<WriteResult>('/sql-tool/data/delete', req));
  }

  /** 批量更新（多行统一设为同一值） */
  bulkUpdate(req: BulkUpdateReq): Promise<WriteResult> {
    return firstValueFrom(this.api.post<WriteResult>('/sql-tool/data/bulk-update', req));
  }

  /** 导出审计（前端导出 Excel 后上报） */
  exportAudit(req: ExportAuditReq): Promise<ExportAuditResult> {
    return firstValueFrom(this.api.post<ExportAuditResult>('/sql-tool/export-audit', req));
  }
}
