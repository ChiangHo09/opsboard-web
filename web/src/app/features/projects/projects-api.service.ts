import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface ProjectRow {
  id: string;
  customerId: string;
  customerName: string;
  projectName: string;
  deploymentType: string;
  deploymentTypeName?: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  version?: number;
}

interface BackendProjectRow {
  id?: string;
  projectId?: string;
  project_id?: string;
  ProjectId?: string;
  customerId?: string;
  customer_id?: string;
  CustomerId?: string;
  customerName?: string;
  customer_name?: string;
  CustomerName?: string;
  projectName?: string;
  project_name?: string;
  ProjectName?: string;
  deploymentType?: string;
  deployment_type?: string;
  DeploymentType?: string;
  deploymentTypeCode?: string;
  deployment_type_code?: string;
  DeploymentTypeCode?: string;
  description?: string;
  Description?: string;
  createdAt?: string;
  created_at?: string;
  CreatedAt?: string;
  updatedAt?: string;
  updated_at?: string;
  UpdatedAt?: string;
  version?: number;
  Version?: number;
}

interface BackendUpdateResponse {
  version?: number;
  Version?: number;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface ProjectSearchParams {
  customerName: string;
  projectName: string;
  deploymentType: string;
  keyword?: string;
}

const adaptProject = (r: BackendProjectRow): ProjectRow => ({
  id: String(r.projectId ?? r.ProjectId ?? r.project_id ?? r.id ?? ''),
  customerId: String(r.customerId ?? r.CustomerId ?? r.customer_id ?? ''),
  customerName: r.customerName ?? r.CustomerName ?? r.customer_name ?? '',
  projectName: r.projectName ?? r.ProjectName ?? r.project_name ?? '',
  deploymentType: r.deploymentType ?? r.DeploymentType ?? r.deploymentTypeCode ?? r.DeploymentTypeCode ?? r.deployment_type ?? r.deployment_type_code ?? '',
  deploymentTypeName: (r as Record<string, unknown>)['deploymentTypeName'] as string ?? (r as Record<string, unknown>)['deployment_type_name'] as string ?? '',
  description: r.description ?? r.Description ?? '',
  createdAt: r.createdAt ?? r.CreatedAt ?? r.created_at ?? '',
  updatedAt: r.updatedAt ?? r.UpdatedAt ?? r.updated_at ?? '',
  version: r.version ?? r.Version
});

@Injectable({ providedIn: 'root' })
export class ProjectsApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: ProjectSearchParams): Promise<{ data: ProjectRow[]; total: number }> {
    const queryParams: Record<string, string> = { page: String(page), pageSize: String(pageSize) };
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.projectName) queryParams['projectName'] = params.projectName;
    if (params.deploymentType) queryParams['deploymentType'] = params.deploymentType;
    if (params.keyword) queryParams['keyword'] = params.keyword;

    return new Promise((resolve, reject) => {
      this.api.get<PaginatedResponse<BackendProjectRow>>('/projects/list', queryParams).pipe(
        map((res) => ({ total: res.total, data: (res.data ?? []).map(adaptProject) }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<ProjectRow> {
    return new Promise((resolve, reject) => {
      this.api.get<BackendProjectRow>(`/projects/${id}`).pipe(map(adaptProject)).subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<ProjectRow>): Promise<ProjectRow> {
    return new Promise((resolve, reject) => {
      this.api.post<BackendProjectRow>('/projects', data).pipe(map(adaptProject)).subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: Partial<ProjectRow>): Promise<{ version?: number }> {
    return new Promise((resolve, reject) => {
      this.api.put<BackendUpdateResponse>(`/projects/${id}`, data).pipe(
        map((res) => ({ version: res.version ?? res.Version }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/projects/${id}`).subscribe({ next: () => resolve(), error: reject });
    });
  }
}
