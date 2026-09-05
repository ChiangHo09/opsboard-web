import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface ProjectRow {
  id: string;
  customerId: string;
  customerName: string;
  projectName: string;
  deploymentType: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

interface BackendProjectRow {
  id?: string;
  customerId?: string;
  customer_id?: string;
  customerName?: string;
  customer_name?: string;
  projectName?: string;
  project_name?: string;
  deploymentType?: string;
  deployment_type?: string;
  description?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface ProjectSearchParams {
  customerName: string;
  projectName: string;
  deploymentType: string;
}

@Injectable({ providedIn: 'root' })
export class ProjectsApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: ProjectSearchParams): Promise<{ data: ProjectRow[]; total: number }> {
    const queryParams: Record<string, string> = {
      page: String(page),
      pageSize: String(pageSize)
    };
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.projectName) queryParams['projectName'] = params.projectName;
    if (params.deploymentType) queryParams['deploymentType'] = params.deploymentType;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendProjectRow>>('/projects/list', queryParams)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map((r) => ({
              id: r.id ?? '',
              customerId: r.customerId ?? r.customer_id ?? '',
              customerName: r.customerName ?? r.customer_name ?? '',
              projectName: r.projectName ?? r.project_name ?? '',
              deploymentType: r.deploymentType ?? r.deployment_type ?? '',
              description: r.description ?? '',
              createdAt: r.createdAt ?? r.created_at ?? '',
              updatedAt: r.updatedAt ?? r.updated_at ?? ''
            }))
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<ProjectRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendProjectRow>(`/projects/${id}`)
        .pipe(
          map((r) => ({
            id: r.id ?? '',
            customerId: r.customerId ?? r.customer_id ?? '',
            customerName: r.customerName ?? r.customer_name ?? '',
            projectName: r.projectName ?? r.project_name ?? '',
            deploymentType: r.deploymentType ?? r.deployment_type ?? '',
            description: r.description ?? '',
            createdAt: r.createdAt ?? r.created_at ?? '',
            updatedAt: r.updatedAt ?? r.updated_at ?? ''
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<ProjectRow>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.post('/projects', data).subscribe({ next: () => resolve(), error: reject });
    });
  }

  update(id: string, data: Partial<ProjectRow>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/projects/${id}`, data).subscribe({ next: () => resolve(), error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/projects/${id}`).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }
}
