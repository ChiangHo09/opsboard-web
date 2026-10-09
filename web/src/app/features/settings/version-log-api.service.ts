import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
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

    return firstValueFrom(
      this.api
        .get<PaginatedResponse<BackendVersionLogRow>>('/version-logs/list', query)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map(adaptVersionLog),
          }))
        )
    );
  }

  getById(id: string): Promise<VersionLogRow> {
    return firstValueFrom(
      this.api
        .get<BackendVersionLogRow>(`/version-logs/${id}`)
        .pipe(map(adaptVersionLog))
    );
  }

  create(data: Omit<VersionLogRow, 'id' | 'createdAt' | 'updatedAt'>): Promise<VersionLogRow> {
    return firstValueFrom(
      this.api
        .post<BackendVersionLogRow>('/version-logs', data)
        .pipe(map(adaptVersionLog))
    );
  }

  update(id: string, data: Partial<VersionLogRow>): Promise<VersionLogRow> {
    return firstValueFrom(
      this.api
        .put<BackendVersionLogRow>(`/version-logs/${id}`, data)
        .pipe(map(adaptVersionLog))
    );
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(
      this.api
        .delete(`/version-logs/${id}`)
        .pipe(map(() => void 0))
    );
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
