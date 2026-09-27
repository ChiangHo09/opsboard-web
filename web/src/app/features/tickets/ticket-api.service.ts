import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface TicketRow {
  id: string;
  customerName: string;
  regionName: string;
  projectName: string;
  ticketType: string;
  status: '完成' | '挂起';
  operationType: string;
  operationTypeName: string;
  operationContent: string;
  publicationTime: string;
  backupStartDate: string;
  backupEndDate: string;
  backupPath: string;
  maintenanceTargets: TicketTarget[];
}

export type TicketDetail = TicketRow;

interface TicketTarget {
  targetName: string;
  targetIp: string;
}

interface BackendTicketTarget {
  targetName?: string;
  target_name?: string;
  TargetName?: string;
  targetIp?: string;
  target_ip?: string;
  TargetIp?: string;
  TargetIP?: string;
  targetIpAddress?: string;
}

interface BackendTicketRow {
  id?: number;
  customerName?: string;
  regionName?: string;
  projectName?: string;
  ticketType?: string;
  status?: string;
  operationType?: string;
  operationTypeName?: string;
  operation_type_name?: string;
  operationContent?: string;
  publicationTime?: string | null;
  backupStartDate?: string;
  backupEndDate?: string;
  backupPath?: string;
  targets?: BackendTicketTarget[];
  Targets?: BackendTicketTarget[];
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface TicketSearchParams {
  customerName: string;
  ticketType: string;
  status: string;
  startTime: string;
  endTime: string;
  keyword?: string;
}

function normalizeTarget(raw: BackendTicketTarget): TicketTarget {
  return {
    targetName: raw.targetName ?? raw.target_name ?? raw.TargetName ?? '',
    targetIp: raw.targetIp ?? raw.target_ip ?? raw.TargetIp ?? raw.TargetIP ?? raw.targetIpAddress ?? ''
  };
}

function adaptTicketRow(row: BackendTicketRow): TicketRow {
  return {
    id: String(row.id ?? ''),
    customerName: row.customerName ?? '',
    regionName: row.regionName ?? '',
    projectName: row.projectName ?? '',
    ticketType: row.ticketType ?? '更新',
    status: row.status === '完成' ? '完成' : '挂起',
    operationType: row.operationType ?? '',
    operationTypeName: row.operationTypeName ?? row.operation_type_name ?? '',
    operationContent: row.operationContent ?? '',
    publicationTime: row.publicationTime ?? '',
    backupStartDate: row.backupStartDate ?? '',
    backupEndDate: row.backupEndDate ?? '',
    backupPath: row.backupPath ?? '',
    maintenanceTargets: (row.targets ?? row.Targets ?? []).map(normalizeTarget)
  };
}

@Injectable({ providedIn: 'root' })
export class TicketApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: TicketSearchParams): Promise<{ data: TicketRow[]; total: number }> {
    const query: Record<string, string> = {
      page: String(page),
      pageSize: String(pageSize)
    };
    if (params.customerName) query['customerName'] = params.customerName;
    if (params.ticketType) query['ticketType'] = params.ticketType;
    if (params.status) query['status'] = params.status;
    if (params.startTime) query['startTime'] = params.startTime;
    if (params.endTime) query['endTime'] = params.endTime;
    if (params.keyword) query['keyword'] = params.keyword;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendTicketRow>>('/tickets/list', query)
        .pipe(map((res) => ({ total: res.total, data: (res.data ?? []).map(adaptTicketRow) })))
        .subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<TicketDetail> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendTicketRow>(`/tickets/${id}`)
        .pipe(map((res) => adaptTicketRow(res)))
        .subscribe({ next: resolve, error: reject });
    });
  }
}
