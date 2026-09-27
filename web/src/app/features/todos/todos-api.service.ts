import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface TodoRow {
  id: string;
  customerId: number;
  customerName: string;
  regionCode: string;
  regionName: string;
  content: string;
  status: string;
  statusName?: string;
  createdAt: string;
  updatedAt?: string;
  version?: number;
}

interface BackendTodoRow {
  id?: string;
  todoId?: string | number;
  todo_id?: string | number;
  TodoId?: string | number;
  customerId?: string | number;
  customer_id?: string | number;
  CustomerId?: string | number;
  customerName?: string;
  customer_name?: string;
  CustomerName?: string;
  regionCode?: string;
  region_code?: string;
  RegionCode?: string;
  regionName?: string;
  region_name?: string;
  RegionName?: string;
  content?: string;
  Content?: string;
  status?: string;
  Status?: string;
  statusName?: string;
  status_name?: string;
  StatusName?: string;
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
  status?: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface TodoSearchParams {
  customerName: string;
  status: string;
  keyword?: string;
}

const adaptTodo = (r: BackendTodoRow): TodoRow => ({
  id: String(r.todoId ?? r.todo_id ?? r.TodoId ?? r.id ?? ''),
  customerId: Number(r.customerId ?? r.customer_id ?? r.CustomerId ?? 0),
  customerName: r.customerName ?? r.CustomerName ?? r.customer_name ?? '',
  regionCode: r.regionCode ?? r.RegionCode ?? r.region_code ?? '',
  regionName: r.regionName ?? r.RegionName ?? r.region_name ?? '',
  content: r.content ?? r.Content ?? '',
  status: r.status ?? r.Status ?? '挂起',
  statusName: r.statusName ?? r.StatusName ?? r.status_name ?? '',
  createdAt: r.createdAt ?? r.CreatedAt ?? r.created_at ?? '',
  updatedAt: r.updatedAt ?? r.UpdatedAt ?? r.updated_at ?? '',
  version: r.version ?? r.Version
});

@Injectable({ providedIn: 'root' })
export class TodosApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: TodoSearchParams): Promise<{ data: TodoRow[]; total: number }> {
    const queryParams: Record<string, string> = { page: String(page), pageSize: String(pageSize) };
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.status) queryParams['status'] = params.status;
    if (params.keyword) queryParams['keyword'] = params.keyword;

    return new Promise((resolve, reject) => {
      this.api.get<PaginatedResponse<BackendTodoRow>>('/todos/list', queryParams).pipe(
        map((res) => ({ total: res.total, data: (res.data ?? []).map(adaptTodo) }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<TodoRow> {
    return new Promise((resolve, reject) => {
      this.api.get<BackendTodoRow>(`/todos/${id}`).pipe(map(adaptTodo)).subscribe({ next: resolve, error: reject });
    });
  }

  create(data: { customerId: number; content: string; status?: string; createdAt?: string }): Promise<TodoRow> {
    return new Promise((resolve, reject) => {
      this.api.post<BackendTodoRow>('/todos', data).pipe(map(adaptTodo)).subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: { customerId: number; content: string; status: string; createdAt?: string; version?: number }): Promise<{ version?: number }> {
    return new Promise((resolve, reject) => {
      this.api.put<BackendUpdateResponse>(`/todos/${id}`, data).pipe(
        map((res) => ({ version: res.version ?? res.Version }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  toggleStatus(id: string, status: string, version?: number): Promise<{ version?: number; status: string }> {
    return new Promise((resolve, reject) => {
      this.api.put<BackendUpdateResponse>(`/todos/${id}/status`, { status, version }).pipe(
        map((res) => ({ version: res.version ?? res.Version, status: res.status ?? status }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/todos/${id}`).subscribe({ next: () => resolve(), error: reject });
    });
  }
}
