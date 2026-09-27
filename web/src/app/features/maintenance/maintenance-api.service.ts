import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface MaintenanceTarget {
  targetType: string;
  targetId: string;
  targetName: string;
}

export interface MaintenanceRow {
  id: string;
  regionName: string;
  customerName: string;
  target: string;
  type: string;
  status: string;
  publicationTime: string;
  taskName: string;
  targets?: MaintenanceTarget[];
  backupStartDate?: string;
  backupEndDate?: string;
  backupPath?: string;
  taskDetail?: string;
  version?: number;
}

interface BackendMaintenanceTarget {
  targetType?: string;
  target_type?: string;
  targetId?: number | string;
  target_id?: number | string;
  targetName?: string;
  target_name?: string;
}

interface BackendMaintenanceRow {
  taskId?: number;
  id?: string;
  regionName?: string;
  region_name?: string;
  customerName?: string;
  customer_name?: string;
  target?: string;
  targetNames?: string;
  type?: string;
  taskType?: string;
  status?: string;
  publicationTime?: string;
  publication_time?: string;
  createdAt?: string;
  taskName?: string;
  task_name?: string;
  targets?: BackendMaintenanceTarget[];
  taskDetail?: string;
  backupStartDate?: string;
  backup_start_date?: string;
  backupEndDate?: string;
  backup_end_date?: string;
  backupPath?: string;
  backup_path?: string;
  version?: number;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface MaintenanceSearchParams {
  target: string;
  type: string;
  status: string;
  startTime: string;
  endTime: string;
  keyword?: string;
  /** 用于「跳转到源」场景按记录 ID 精确过滤 */
  id?: string;
}

@Injectable({ providedIn: 'root' })
export class MaintenanceApiService {
  private readonly api = inject(ApiClient);

  private adapt(r: BackendMaintenanceRow): MaintenanceRow {
    const targets: MaintenanceTarget[] = (r.targets || []).map((t) => ({
      targetType: t.targetType || t.target_type || '',
      targetId: String(t.targetId || t.target_id || ''),
      targetName: t.targetName || t.target_name || '',
    }));

    return {
      id: String((r.taskId || r.id) ?? ''),
      regionName: (r.regionName ?? r.region_name) || '',
      customerName: (r.customerName ?? r.customer_name) || '',
      target: (r.targetNames || r.target) ?? '',
      type: (r.taskType || r.type) ?? '',
      status: r.status ?? '',
      publicationTime: (r.createdAt || (r.publicationTime ?? r.publication_time)) || '',
      taskName: (r.taskName ?? r.task_name) || '',
      targets,
      taskDetail: r.taskDetail ?? '',
      backupStartDate: (r.backupStartDate ?? r.backup_start_date) || '',
      backupEndDate: (r.backupEndDate ?? r.backup_end_date) || '',
      backupPath: (r.backupPath ?? r.backup_path) || '',
      version: r.version,
    };
  }

  fetchAll(page: number, pageSize: number, params: MaintenanceSearchParams): Promise<{ data: MaintenanceRow[]; total: number }> {
    const queryParams: Record<string, string> = {
      page: String(page),
      pageSize: String(pageSize)
    };
    if (params.target) queryParams['target'] = params.target;
    if (params.type) queryParams['type'] = params.type;
    if (params.status) queryParams['status'] = params.status;
    if (params.startTime) queryParams['startTime'] = params.startTime;
    if (params.endTime) queryParams['endTime'] = params.endTime;
    if (params.keyword) queryParams['keyword'] = params.keyword;
    if (params.id) queryParams['id'] = params.id;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendMaintenanceRow>>('/maintenance/list', queryParams)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map((r) => this.adapt(r))
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<MaintenanceRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendMaintenanceRow>(`/maintenance/${id}`)
        .pipe(
          map((r) => this.adapt(r))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<MaintenanceRow>): Promise<MaintenanceRow> {
    const payload = {
      taskName: data.taskName,
      taskType: data.type,
      status: data.status,
      targets: data.targets ?? [],
      backupStartDate: data.backupStartDate,
      backupEndDate: data.backupEndDate,
      backupPath: data.backupPath,
      taskDetail: data.taskDetail,
      createdAt: data.publicationTime,
    };
    return new Promise((resolve, reject) => {
      this.api.post<BackendMaintenanceRow>('/maintenance', payload).pipe(
        map((r) => this.adapt(r))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: Partial<MaintenanceRow>): Promise<{ version?: number }> {
    const payload = {
      taskName: data.taskName,
      taskType: data.type,
      status: data.status,
      targets: data.targets ?? [],
      backupStartDate: data.backupStartDate,
      backupEndDate: data.backupEndDate,
      backupPath: data.backupPath,
      taskDetail: data.taskDetail,
      createdAt: data.publicationTime,
      version: data.version,
    };
    return new Promise((resolve, reject) => {
      this.api.put<{ version?: number; Version?: number }>(`/maintenance/${id}`, payload).pipe(
        map((res) => ({ version: res.version ?? res.Version }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/maintenance/${id}`).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }

  markAsCompleted(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/maintenance/${id}/complete`, {}).subscribe({ next: () => resolve(), error: reject });
    });
  }

  markAsPending(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/maintenance/${id}/uncomplete`, {}).subscribe({ next: () => resolve(), error: reject });
    });
  }

  export(params: MaintenanceSearchParams): Promise<Blob> {
    const queryParams: Record<string, string> = {};
    if (params.target) queryParams['target'] = params.target;
    if (params.type) queryParams['type'] = params.type;
    if (params.status) queryParams['status'] = params.status;
    if (params.startTime) queryParams['startTime'] = params.startTime;
    if (params.endTime) queryParams['endTime'] = params.endTime;
    if (params.id) queryParams['id'] = params.id;

    return new Promise((resolve, reject) => {
      this.api
        .get<Blob>('/maintenance/export', queryParams, 'blob')
        .subscribe({ next: resolve, error: reject });
    });
  }
}
