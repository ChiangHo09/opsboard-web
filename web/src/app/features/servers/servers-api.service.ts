import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface ServerRow {
  id: string;
  customerId: string;
  serverName: string;
  ip: string;
  role: string;
  roleName?: string;
  note: string;
  status: string;
  statusName?: string;
  createdAt: string;
  updatedAt: string;
  customerName: string;
  version?: number;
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

interface BackendUnitValue {
  value?: number | string;
  Value?: number | string;
  unit?: string;
  Unit?: string;
}

interface BackendPartition {
  id?: number;
  Id?: number;
  path?: string;
  Path?: string;
  diskPath?: string;
  DiskPath?: string;
  usedSpace?: BackendUnitValue;
  UsedSpace?: BackendUnitValue;
  usedValue?: number;
  UsedValue?: number;
  usedUnit?: string;
  UsedUnit?: string;
  totalSpace?: BackendUnitValue;
  TotalSpace?: BackendUnitValue;
  totalValue?: number;
  TotalValue?: number;
  totalUnit?: string;
  TotalUnit?: string;
}

interface BackendHardware {
  processorModel?: string;
  ProcessorModel?: string;
  memoryValue?: number;
  MemoryValue?: number;
  memoryUnit?: string;
  MemoryUnit?: string;
  diskTotalValue?: number;
  DiskTotalValue?: number;
  diskTotalUnit?: string;
  DiskTotalUnit?: string;
}

interface BackendServerRow {
  serverId?: string | number;
  ServerId?: string | number;
  id?: string | number;
  customerId?: string | number;
  CustomerId?: string | number;
  customerIds?: Array<number | string>;
  CustomerIds?: Array<number | string>;
  serverName?: string;
  ServerName?: string;
  server_name?: string;
  ip?: string;
  IP?: string;
  ipAddress?: string;
  IpAddress?: string;
  ip_address?: string;
  role?: string;
  Role?: string;
  note?: string;
  Note?: string;
  usageNote?: string;
  UsageNote?: string;
  usage_note?: string;
  status?: string;
  Status?: string;
  createdAt?: string;
  CreatedAt?: string;
  created_at?: string;
  updatedAt?: string;
  UpdatedAt?: string;
  updated_at?: string;
  customerName?: string;
  CustomerName?: string;
  customer_name?: string;
  hardware?: BackendHardware | null;
  Hardware?: BackendHardware | null;
  disks?: BackendPartition[];
  Disks?: BackendPartition[];
  hasHardware?: boolean;
  hasDisks?: boolean;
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

export interface ServerSearchParams {
  customerName: string;
  serverName: string;
  ip: string;
  role: string;
  status: string;
  keyword?: string;
}

const adaptUnitValue = (value?: BackendUnitValue, fallbackValue: number | string = '', fallbackUnit: 'GB' | 'TB' = 'GB'): UnitValue => ({
  value: value?.value ?? value?.Value ?? fallbackValue,
  unit: ((value?.unit ?? value?.Unit ?? fallbackUnit) as 'GB' | 'TB')
});

const adaptPartition = (disk: BackendPartition): Partition => ({
  id: disk.id ?? disk.Id ?? 0,
  path: disk.path ?? disk.Path ?? disk.diskPath ?? disk.DiskPath ?? '',
  usedSpace: adaptUnitValue(disk.usedSpace ?? disk.UsedSpace, disk.usedValue ?? disk.UsedValue ?? 0, (disk.usedUnit ?? disk.UsedUnit ?? 'GB') as 'GB' | 'TB'),
  totalSpace: adaptUnitValue(disk.totalSpace ?? disk.TotalSpace, disk.totalValue ?? disk.TotalValue ?? 0, (disk.totalUnit ?? disk.TotalUnit ?? 'GB') as 'GB' | 'TB')
});

const adaptServerRow = (r: BackendServerRow): ServerRow => ({
  id: String(r.serverId ?? r.ServerId ?? r.id ?? ''),
  customerId: String(r.customerId ?? r.CustomerId ?? ''),
  serverName: r.serverName ?? r.ServerName ?? r.server_name ?? '',
  ip: r.ip ?? r.IP ?? r.ipAddress ?? r.IpAddress ?? r.ip_address ?? '',
  role: r.role ?? r.Role ?? '',
  roleName: (r as Record<string, unknown>)['roleName'] as string ?? (r as Record<string, unknown>)['role_name'] as string ?? '',
  note: r.note ?? r.Note ?? r.usageNote ?? r.UsageNote ?? r.usage_note ?? '',
  status: r.status ?? r.Status ?? '',
  statusName: (r as Record<string, unknown>)['statusName'] as string ?? (r as Record<string, unknown>)['status_name'] as string ?? '',
  createdAt: r.createdAt ?? r.CreatedAt ?? r.created_at ?? '',
  updatedAt: r.updatedAt ?? r.UpdatedAt ?? r.updated_at ?? '',
  customerName: r.customerName ?? r.CustomerName ?? r.customer_name ?? '',
  version: r.version ?? r.Version
});

const adaptServerDetail = (r: BackendServerRow): ServerDetail => {
  const hardware = r.hardware ?? r.Hardware;
  const disks = r.disks ?? r.Disks ?? [];
  return {
    id: Number(r.serverId ?? r.ServerId ?? r.id ?? 0),
    customerId: Number(r.customerId ?? r.CustomerId ?? 0),
    customerIds: (r.customerIds ?? r.CustomerIds ?? []).map(Number),
    customerName: r.customerName ?? r.CustomerName ?? r.customer_name ?? '',
    serverName: r.serverName ?? r.ServerName ?? r.server_name ?? '',
    ipAddress: r.ipAddress ?? r.IpAddress ?? r.ip ?? r.IP ?? r.ip_address ?? '',
    role: r.role ?? r.Role ?? '',
    usageNote: r.usageNote ?? r.UsageNote ?? r.note ?? r.Note ?? r.usage_note ?? '',
    status: r.status ?? r.Status ?? '',
    processorModel: hardware?.processorModel ?? hardware?.ProcessorModel,
    memory: hardware ? adaptUnitValue(undefined, hardware.memoryValue ?? hardware.MemoryValue ?? '', (hardware.memoryUnit ?? hardware.MemoryUnit ?? 'GB') as 'GB' | 'TB') : undefined,
    diskCapacity: hardware ? {
      total: adaptUnitValue(undefined, hardware.diskTotalValue ?? hardware.DiskTotalValue ?? '', (hardware.diskTotalUnit ?? hardware.DiskTotalUnit ?? 'TB') as 'GB' | 'TB'),
      partitions: disks.map(adaptPartition)
    } : undefined,
    hasHardware: r.hasHardware ?? hardware != null,
    hasDisks: r.hasDisks ?? disks.length > 0,
    createdAt: r.createdAt ?? r.CreatedAt ?? r.created_at ?? '',
    updatedAt: r.updatedAt ?? r.UpdatedAt ?? r.updated_at ?? '',
    version: r.version ?? r.Version
  };
};

@Injectable({ providedIn: 'root' })
export class ServersApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: ServerSearchParams): Promise<{ data: ServerRow[]; total: number }> {
    const queryParams: Record<string, string> = { page: String(page), pageSize: String(pageSize) };
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.serverName) queryParams['serverName'] = params.serverName;
    if (params.ip) queryParams['ip'] = params.ip;
    if (params.role) queryParams['role'] = params.role;
    if (params.status) queryParams['status'] = params.status;
    if (params.keyword) queryParams['keyword'] = params.keyword;

    return new Promise((resolve, reject) => {
      this.api.get<PaginatedResponse<BackendServerRow>>('/servers/list', queryParams).pipe(
        map((res) => ({ total: res.total, data: (res.data ?? []).map(adaptServerRow) }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<ServerDetail> {
    return new Promise((resolve, reject) => {
      this.api.get<BackendServerRow>(`/servers/${id}`).pipe(map(adaptServerDetail)).subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<ServerDetail>): Promise<ServerDetail> {
    return new Promise((resolve, reject) => {
      this.api.post<BackendServerRow>('/servers', data).pipe(map(adaptServerDetail)).subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: Partial<ServerDetail>): Promise<{ version?: number }> {
    return new Promise((resolve, reject) => {
      this.api.put<BackendUpdateResponse>(`/servers/${id}`, data).pipe(
        map((res) => ({ version: res.version ?? res.Version }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/servers/${id}`).subscribe({ next: () => resolve(), error: reject });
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
      this.api.get<Blob>('/servers/export', queryParams, 'blob').subscribe({ next: resolve, error: reject });
    });
  }
}
