import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface MaintenanceRow {
  id: string;
  regionName: string;
  customerName: string;
  target: string;
  type: string;
  status: string;
  publicationTime: string;
  taskName: string;
  backupStartDate?: string;
  backupEndDate?: string;
  backupPath?: string;
  serverIds?: string;
  projectIds?: string;
  taskDetail?: string;
}

interface BackendMaintenanceRow {
  id?: string;
  regionName?: string;
  region_name?: string;
  customerName?: string;
  customer_name?: string;
  target?: string;
  type?: string;
  status?: string;
  publicationTime?: string;
  publication_time?: string;
  taskName?: string;
  task_name?: string;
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
}

@Injectable({ providedIn: 'root' })
export class MaintenanceApiService {
  private readonly api = inject(ApiClient);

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

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendMaintenanceRow>>('/maintenance/list', queryParams)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map((r) => ({
              id: r.id ?? '',
              regionName: r.regionName ?? r.region_name ?? '',
              customerName: r.customerName ?? r.customer_name ?? '',
              target: r.target ?? '',
              type: r.type ?? '',
              status: r.status ?? '',
              publicationTime: r.publicationTime ?? r.publication_time ?? '',
              taskName: r.taskName ?? r.task_name ?? ''
            }))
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
          map((r) => ({
            id: r.id ?? '',
            regionName: r.regionName ?? r.region_name ?? '',
            customerName: r.customerName ?? r.customer_name ?? '',
            target: r.target ?? '',
            type: r.type ?? '',
            status: r.status ?? '',
            publicationTime: r.publicationTime ?? r.publication_time ?? '',
            taskName: r.taskName ?? r.task_name ?? ''
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<MaintenanceRow>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.post('/maintenance', data).subscribe({ next: () => resolve(), error: reject });
    });
  }

  update(id: string, data: Partial<MaintenanceRow>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/maintenance/${id}`, data).subscribe({ next: () => resolve(), error: reject });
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

  export(params: MaintenanceSearchParams): Promise<Blob> {
    const queryParams: Record<string, string> = {};
    if (params.target) queryParams['target'] = params.target;
    if (params.type) queryParams['type'] = params.type;
    if (params.status) queryParams['status'] = params.status;
    if (params.startTime) queryParams['startTime'] = params.startTime;
    if (params.endTime) queryParams['endTime'] = params.endTime;

    return new Promise((resolve, reject) => {
      this.api
        .get<Blob>('/maintenance/export', queryParams, 'blob')
        .subscribe({ next: resolve, error: reject });
    });
  }
}
