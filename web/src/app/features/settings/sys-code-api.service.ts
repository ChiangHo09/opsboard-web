import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface SysCodeRow {
  id: number;
  codeType: string;
  codeTypeName: string;
  codeLabel: string;
  codeValue: string;
  sort: number;
  cssClass: string;
  listClass: string;
  status: number;
  remark: string;
  createdAt: string;
  updatedAt: string;
  version?: number;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

interface BackendSysCodeRow {
  id?: number;
  codeType?: string;
  code_type?: string;
  codeTypeName?: string;
  code_type_name?: string;
  codeLabel?: string;
  code_label?: string;
  codeValue?: string;
  code_value?: string;
  sort?: number;
  cssClass?: string;
  css_class?: string;
  listClass?: string;
  list_class?: string;
  status?: number;
  remark?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  version?: number;
}

@Injectable({ providedIn: 'root' })
export class SysCodeApiService {
  private readonly api = inject(ApiClient);

  getByType(codeType: string): Promise<SysCodeRow[]> {
    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendSysCodeRow>>('/sys-codes', { page: '1', size: '3000', type: codeType })
        .pipe(
          map((res) => (res.data ?? []).map(adaptSysCode))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getList(params: { page: number; size: number; type?: string; name?: string; label?: string; value?: string }): Promise<{ data: SysCodeRow[]; total: number }> {
    const query: Record<string, string> = {
      page: String(params.page),
      size: String(params.size),
    };
    if (params.type) query['type'] = params.type;
    if (params.name) query['name'] = params.name;
    if (params.label) query['label'] = params.label;
    if (params.value) query['value'] = params.value;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendSysCodeRow>>('/sys-codes', query)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map(adaptSysCode),
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getById(id: number): Promise<SysCodeRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendSysCodeRow>>('/sys-codes', { page: '1', size: '3000' })
        .pipe(
          map((res) => {
            const raw = (res.data ?? []).find((r) => r.id === id);
            if (!raw) throw new Error('SysCode not found');
            return adaptSysCode(raw);
          })
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<SysCodeRow>): Promise<SysCodeRow> {
    return new Promise((resolve, reject) => {
      this.api
        .post<BackendSysCodeRow>('/sys-codes', data)
        .pipe(map(adaptSysCode))
        .subscribe({ next: resolve, error: reject });
    });
  }

  update(id: number, data: Partial<SysCodeRow>): Promise<SysCodeRow> {
    return new Promise((resolve, reject) => {
      this.api
        .put<BackendSysCodeRow>(`/sys-codes/${id}`, data)
        .pipe(map(adaptSysCode))
        .subscribe({ next: resolve, error: reject });
    });
  }

  delete(id: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api
        .delete(`/sys-codes/${id}`)
        .subscribe({ next: () => resolve(), error: reject });
    });
  }

  getDistinctTypes(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.api
        .get<{ data: { codeType?: string; code_type?: string; codeTypeName?: string; code_type_name?: string }[] }>('/sys-codes/distinct-types')
        .pipe(
          map((res) => {
            const list = res?.data ?? [];
            // 取 codeType 字段做 autocomplete（caller 只需要 string 数组）
            const seen = new Set<string>();
            const result: string[] = [];
            for (const item of list) {
              const t = item.codeType ?? item.code_type;
              if (t && !seen.has(t)) {
                seen.add(t);
                result.push(t);
              }
            }
            return result;
          })
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getMaxSort(codeType: string): Promise<number> {
    return new Promise((resolve, reject) => {
      this.api
        .get<{ maxSort?: number; MaxSort?: number }>(`/sys-codes/max-sort/${encodeURIComponent(codeType)}`)
        .pipe(map((res) => res.maxSort ?? res.MaxSort ?? 0))
        .subscribe({ next: resolve, error: reject });
    });
  }
}

function adaptSysCode(r: BackendSysCodeRow): SysCodeRow {
  return {
    id: r.id ?? 0,
    codeType: r.codeType ?? r.code_type ?? '',
    codeTypeName: r.codeTypeName ?? r.code_type_name ?? '',
    codeLabel: r.codeLabel ?? r.code_label ?? '',
    codeValue: r.codeValue ?? r.code_value ?? '',
    sort: r.sort ?? 0,
    cssClass: r.cssClass ?? r.css_class ?? '',
    listClass: r.listClass ?? r.list_class ?? '',
    status: (r.status !== undefined && r.status !== null) ? Number(r.status) : 0,
    remark: r.remark ?? '',
    createdAt: r.createdAt ?? r.created_at ?? '',
    updatedAt: r.updatedAt ?? r.updated_at ?? '',
    version: r.version,
  };
}
