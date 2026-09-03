import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface AuditLogRow {
  id: string;
  userId: string;
  action: string;
  details: string;
  createdAt: string;
  userName?: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

interface BackendAuditLogRow {
  id?: string;
  userId?: string;
  user_id?: string;
  action?: string;
  details?: string;
  createdAt?: string;
  created_at?: string;
  userName?: string;
  user_name?: string;
}

@Injectable({ providedIn: 'root' })
export class AuditLogApiService {
  private readonly api = inject(ApiClient);

  getList(params: { page: number; pageSize: number; userId?: string; action?: string }): Promise<{ data: AuditLogRow[]; total: number }> {
    const query: Record<string, string> = {
      page: String(params.page),
      pageSize: String(params.pageSize),
    };
    if (params.userId) query['userId'] = params.userId;
    if (params.action) query['action'] = params.action;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendAuditLogRow>>('/audit-logs/list', query)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map(adaptAuditLog),
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getById(id: string): Promise<AuditLogRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendAuditLogRow>(`/audit-logs/${id}`)
        .pipe(map(adaptAuditLog))
        .subscribe({ next: resolve, error: reject });
    });
  }
}

function adaptAuditLog(r: BackendAuditLogRow): AuditLogRow {
  return {
    id: r.id ?? '',
    userId: r.userId ?? r.user_id ?? '',
    action: r.action ?? '',
    details: r.details ?? '',
    createdAt: r.createdAt ?? r.created_at ?? '',
    userName: r.userName ?? r.user_name,
  };
}
