import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export type ErrorLogSource = 'frontend' | 'backend';
export type ErrorLogLevel = 'error' | 'warning';

export interface ErrorLogRow {
  id: string;
  source: ErrorLogSource | string;
  level: ErrorLogLevel | string;
  message: string;
  stack: string;
  url: string;
  apiPath: string;
  userId: string;
  userName: string;
  userAgent: string;
  ipAddress: string;
  context: string;
  createdAt: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

interface BackendErrorLogRow {
  id?: string | number;
  source?: string;
  level?: string;
  message?: string;
  stack?: string;
  url?: string;
  apiPath?: string;
  api_path?: string;
  userId?: string;
  user_id?: string;
  userName?: string;
  user_name?: string;
  userAgent?: string;
  user_agent?: string;
  ipAddress?: string;
  ip_address?: string;
  context?: string;
  createdAt?: string;
  created_at?: string;
}

@Injectable({ providedIn: 'root' })
export class ErrorLogApiService {
  private readonly api = inject(ApiClient);

  getList(params: {
    page: number;
    pageSize: number;
    source?: string;
    level?: string;
    keyword?: string;
    startTime?: string;
    endTime?: string;
  }): Promise<{ data: ErrorLogRow[]; total: number }> {
    const query: Record<string, string> = {
      page: String(params.page),
      pageSize: String(params.pageSize),
    };
    if (params.source) query['source'] = params.source;
    if (params.level) query['level'] = params.level;
    if (params.keyword) query['keyword'] = params.keyword;
    if (params.startTime) query['startTime'] = params.startTime;
    if (params.endTime) query['endTime'] = params.endTime;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendErrorLogRow>>('/error-logs/list', query)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map(adaptErrorLog),
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getById(id: string): Promise<ErrorLogRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendErrorLogRow>('/error-logs/detail', { id })
        .pipe(map(adaptErrorLog))
        .subscribe({ next: resolve, error: reject });
    });
  }
}

function adaptErrorLog(r: BackendErrorLogRow): ErrorLogRow {
  const rawId = r.id;
  return {
    id: rawId !== undefined && rawId !== null ? String(rawId) : '',
    source: r.source ?? '',
    level: r.level ?? '',
    message: r.message ?? '',
    stack: r.stack ?? '',
    url: r.url ?? '',
    apiPath: r.apiPath ?? r.api_path ?? '',
    userId: r.userId ?? r.user_id ?? '',
    userName: r.userName ?? r.user_name ?? '',
    userAgent: r.userAgent ?? r.user_agent ?? '',
    ipAddress: r.ipAddress ?? r.ip_address ?? '',
    context: r.context ?? '',
    createdAt: r.createdAt ?? r.created_at ?? '',
  };
}
