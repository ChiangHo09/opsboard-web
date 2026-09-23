import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface VersionLogRow {
  id: string;
  version: string;
  buildDate: string;
  logContent: string;
  createdAt: string;
  updatedAt: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

interface BackendVersionLogRow {
  id?: string | number;
  version?: string;
  buildDate?: string;
  build_date?: string;
  logContent?: string;
  log_content?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

@Injectable({ providedIn: 'root' })
export class VersionLogApiService {
  private readonly api = inject(ApiClient);

  getList(params: { page: number; pageSize: number; version?: string; startTime?: string; endTime?: string; logContent?: string }): Promise<{ data: VersionLogRow[]; total: number }> {
    const query: Record<string, string> = {
      page: String(params.page),
      pageSize: String(params.pageSize),
    };
    if (params.version) query['version'] = params.version;
    if (params.startTime) query['startTime'] = params.startTime;
    if (params.endTime) query['endTime'] = params.endTime;
    if (params.logContent) query['logContent'] = params.logContent;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendVersionLogRow>>('/version-logs/list', query)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map(adaptVersionLog),
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getById(id: string): Promise<VersionLogRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendVersionLogRow>(`/version-logs/${id}`)
        .pipe(map(adaptVersionLog))
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Omit<VersionLogRow, 'id' | 'createdAt' | 'updatedAt'>): Promise<VersionLogRow> {
    return new Promise((resolve, reject) => {
      this.api
        .post<BackendVersionLogRow>('/version-logs', data)
        .pipe(map(adaptVersionLog))
        .subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: Partial<VersionLogRow>): Promise<VersionLogRow> {
    return new Promise((resolve, reject) => {
      this.api
        .put<BackendVersionLogRow>(`/version-logs/${id}`, data)
        .pipe(map(adaptVersionLog))
        .subscribe({ next: resolve, error: reject });
    });
  }

  delete(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api
        .delete(`/version-logs/${id}`)
        .subscribe({ next: () => resolve(), error: reject });
    });
  }
}

function adaptVersionLog(r: BackendVersionLogRow): VersionLogRow {
  return {
    id: r.id !== undefined && r.id !== null ? String(r.id) : '',
    version: r.version ?? '',
    buildDate: r.buildDate ?? r.build_date ?? '',
    logContent: r.logContent ?? r.log_content ?? '',
    createdAt: r.createdAt ?? r.created_at ?? '',
    updatedAt: r.updatedAt ?? r.updated_at ?? '',
  };
}
