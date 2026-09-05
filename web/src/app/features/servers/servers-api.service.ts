import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface ServerRow {
  id: string;
  customerId: string;
  serverName: string;
  ip: string;
  role: string;
  note: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  customerName: string;
}

export interface UnitValue {
  value: number | string;
  unit: 'GB' | 'TB';
}

export interface Partition {
  id: number;
  path: string;
  usedSpace: UnitValue;
  totalSpace: UnitValue;
}

export interface ServerDetail {
  id: number;
  customerId: number;
  customerIds: number[];
  customerName: string;
  serverName: string;
  ipAddress: string;
  role: string;
  usageNote: string;
  status: string;
  processorModel?: string;
  memory?: UnitValue;
  diskCapacity?: { total: UnitValue; partitions: Partition[] };
  hasHardware?: boolean;
  hasDisks?: boolean;
  createdAt: string;
  updatedAt: string;
  version?: number;
}

interface BackendServerRow {
  serverId?: string;
  id?: string;
  customerId?: string;
  customerIds?: number[];
  serverName?: string;
  server_name?: string;
  ip?: string;
  ipAddress?: string;
  ip_address?: string;
  role?: string;
  note?: string;
  usageNote?: string;
  usage_note?: string;
  status?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  customerName?: string;
  customer_name?: string;
  processorModel?: string;
  memory?: UnitValue;
  diskCapacity?: { total: UnitValue; partitions: Partition[] };
  hasHardware?: boolean;
  hasDisks?: boolean;
  version?: number;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface ServerSearchParams {
  customerName: string;
  serverName: string;
  ip: string;
  role: string;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class ServersApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: ServerSearchParams): Promise<{ data: ServerRow[]; total: number }> {
    const queryParams: Record<string, string> = {
      page: String(page),
      pageSize: String(pageSize)
    };
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.serverName) queryParams['serverName'] = params.serverName;
    if (params.ip) queryParams['ip'] = params.ip;
    if (params.role) queryParams['role'] = params.role;
    if (params.status) queryParams['status'] = params.status;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendServerRow>>('/servers/list', queryParams)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map((r) => ({
              id: r.serverId ?? r.id ?? '',
              customerId: r.customerId ?? '',
              serverName: r.serverName ?? r.server_name ?? '',
              ip: r.ip ?? r.ipAddress ?? r.ip_address ?? '',
              role: r.role ?? '',
              note: r.note ?? r.usageNote ?? r.usage_note ?? '',
              status: r.status ?? '',
              createdAt: r.createdAt ?? r.created_at ?? '',
              updatedAt: r.updatedAt ?? r.updated_at ?? '',
              customerName: r.customerName ?? r.customer_name ?? ''
            }))
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<ServerDetail> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendServerRow>(`/servers/${id}`)
        .pipe(
          map((r) => ({
            id: Number(r.serverId ?? r.id ?? 0),
            customerId: Number(r.customerId ?? 0),
            customerIds: r.customerIds ?? [],
            customerName: r.customerName ?? r.customer_name ?? '',
            serverName: r.serverName ?? r.server_name ?? '',
            ipAddress: r.ipAddress ?? r.ip ?? r.ip_address ?? '',
            role: r.role ?? '',
            usageNote: r.usageNote ?? r.usage_note ?? '',
            status: r.status ?? '',
            processorModel: r.processorModel,
            memory: r.memory,
            diskCapacity: r.diskCapacity,
            hasHardware: r.hasHardware,
            hasDisks: r.hasDisks,
            createdAt: r.createdAt ?? r.created_at ?? '',
            updatedAt: r.updatedAt ?? r.updated_at ?? '',
            version: r.version
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<ServerDetail>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.post('/servers', data).subscribe({ next: () => resolve(), error: reject });
    });
  }

  update(id: string, data: Partial<ServerDetail>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/servers/${id}`, data).subscribe({ next: () => resolve(), error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/servers/${id}`).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }

  export(params: ServerSearchParams): Promise<Blob> {
    const queryParams: Record<string, string> = {};
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.serverName) queryParams['serverName'] = params.serverName;
    if (params.ip) queryParams['ip'] = params.ip;
    if (params.role) queryParams['role'] = params.role;
    if (params.status) queryParams['status'] = params.status;

    return new Promise((resolve, reject) => {
      this.api
        .get<Blob>('/servers/export', queryParams, 'blob')
        .subscribe({ next: resolve, error: reject });
    });
  }
}
