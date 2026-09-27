import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface ChangelogRow {
  id: string;
  customerId: string;
  customerName: string;
  projectId: string;
  projectName: string;
  updateType: string;
  updateTypeName?: string;
  status: string;
  statusName?: string;
  updateTime: string;
  updateContent: string;
  version?: number;
}

interface BackendChangelogRow {
  id?: string;
  logId?: number;
  customerId?: number;
  projectId?: number;
  customerName?: string;
  customer_name?: string;
  projectName?: string;
  project_name?: string;
  updateType?: string;
  update_type?: string;
  status?: string;
  updateTime?: string;
  update_time?: string;
  updateContent?: string;
  update_content?: string;
  version?: number;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface ChangelogSearchParams {
  customerName: string;
  updateType: string;
  status: string;
  startTime: string;
  endTime: string;
  updateContent: string;
  keyword?: string;
  /** 用于「跳转到源」场景按记录 ID 精确过滤 */
  id?: string;
}

@Injectable({ providedIn: 'root' })
export class ChangelogApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: ChangelogSearchParams): Promise<{ data: ChangelogRow[]; total: number }> {
    const queryParams: Record<string, string> = {
      page: String(page),
      pageSize: String(pageSize)
    };
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.updateType) queryParams['updateType'] = params.updateType;
    if (params.status) queryParams['status'] = params.status;
    if (params.startTime) queryParams['startTime'] = params.startTime;
    if (params.endTime) queryParams['endTime'] = params.endTime;
    if (params.updateContent) queryParams['updateContent'] = params.updateContent;
    if (params.keyword) queryParams['keyword'] = params.keyword;
    if (params.id) queryParams['id'] = params.id;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendChangelogRow>>('/changelogs/list', queryParams)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map((r) => ({
              id: r.id ?? String(r.logId ?? ''),
              customerId: String(r.customerId ?? ''),
              customerName: r.customerName ?? r.customer_name ?? '',
              projectId: String(r.projectId ?? ''),
              projectName: r.projectName ?? r.project_name ?? '',
              updateType: r.updateType ?? r.update_type ?? '',
              updateTypeName: (r as Record<string, unknown>)['updateTypeName'] as string ?? (r as Record<string, unknown>)['update_type_name'] as string ?? '',
              status: r.status ?? '',
              statusName: (r as Record<string, unknown>)['statusName'] as string ?? (r as Record<string, unknown>)['status_name'] as string ?? '',
              updateTime: r.updateTime ?? r.update_time ?? '',
              updateContent: r.updateContent ?? r.update_content ?? '',
            }))
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<ChangelogRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendChangelogRow>(`/changelogs/${id}`)
        .pipe(
          map((r) => ({
            id: r.id ?? String(r.logId ?? ''),
            customerId: String(r.customerId ?? ''),
            customerName: r.customerName ?? r.customer_name ?? '',
            projectId: String(r.projectId ?? ''),
            projectName: r.projectName ?? r.project_name ?? '',
            updateType: r.updateType ?? r.update_type ?? '',
            status: r.status ?? '',
            updateTime: r.updateTime ?? r.update_time ?? '',
            updateContent: r.updateContent ?? r.update_content ?? '',
            version: r.version,
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<ChangelogRow>): Promise<ChangelogRow> {
    return new Promise((resolve, reject) => {
      this.api.post<BackendChangelogRow>('/changelogs', data).pipe(
        map((r) => ({
          id: r.id ?? String(r.logId ?? ''),
          customerId: String(r.customerId ?? ''),
          customerName: r.customerName ?? r.customer_name ?? '',
          projectId: String(r.projectId ?? ''),
          projectName: r.projectName ?? r.project_name ?? '',
          updateType: r.updateType ?? r.update_type ?? '',
          status: r.status ?? '',
          updateTime: r.updateTime ?? r.update_time ?? '',
          updateContent: r.updateContent ?? r.update_content ?? '',
          version: r.version,
        }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: Partial<ChangelogRow>): Promise<{ version?: number }> {
    return new Promise((resolve, reject) => {
      this.api.put<{ version?: number; Version?: number }>(`/changelogs/${id}`, data).pipe(
        map((res) => ({ version: res.version ?? res.Version }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  markAsCompleted(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/changelogs/${id}/complete`, {}).subscribe({ next: () => resolve(), error: reject });
    });
  }

  markAsPending(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/changelogs/${id}/uncomplete`, {}).subscribe({ next: () => resolve(), error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/changelogs/${id}`).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }

  export(params: ChangelogSearchParams): Promise<Blob> {
    const queryParams: Record<string, string> = {};
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.updateType) queryParams['updateType'] = params.updateType;
    if (params.status) queryParams['status'] = params.status;
    if (params.startTime) queryParams['startTime'] = params.startTime;
    if (params.endTime) queryParams['endTime'] = params.endTime;
    if (params.updateContent) queryParams['updateContent'] = params.updateContent;
    if (params.id) queryParams['id'] = params.id;

    return new Promise((resolve, reject) => {
      this.api
        .get<Blob>('/changelogs/export', queryParams, 'blob')
        .subscribe({ next: resolve, error: reject });
    });
  }
}
