import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface CustomerRow {
  id: string;
  customerName: string;
  contactPerson: string;
  contactPhone: string;
  note: string;
  createdAt: string;
  regionCode: string;
  regionName: string;
  version?: number;
}

export interface Region {
  regionCode: string;
  regionName: string;
  parentCode: string;
  regionLevel: number;
}

interface BackendCustomerRow {
  id?: string;
  customerId?: string;
  customer_id?: string;
  CustomerId?: string;
  customerName?: string;
  customer_name?: string;
  CustomerName?: string;
  contactPerson?: string;
  contact_person?: string;
  ContactPerson?: string;
  contactPhone?: string;
  contact_phone?: string;
  ContactPhone?: string;
  note?: string;
  Note?: string;
  createdAt?: string;
  created_at?: string;
  CreatedAt?: string;
  regionCode?: string;
  region_code?: string;
  RegionCode?: string;
  regionName?: string;
  region_name?: string;
  RegionName?: string;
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

export interface CustomerSearchParams {
  regionName: string;
  customerName: string;
  contactPerson: string;
  keyword?: string;
}

const adaptCustomer = (r: BackendCustomerRow): CustomerRow => ({
  id: String(r.customerId ?? r.customer_id ?? r.CustomerId ?? r.id ?? ''),
  customerName: r.customerName ?? r.CustomerName ?? r.customer_name ?? '',
  contactPerson: r.contactPerson ?? r.ContactPerson ?? r.contact_person ?? '',
  contactPhone: r.contactPhone ?? r.ContactPhone ?? r.contact_phone ?? '',
  note: r.note ?? r.Note ?? '',
  createdAt: r.createdAt ?? r.CreatedAt ?? r.created_at ?? '',
  regionCode: r.regionCode ?? r.RegionCode ?? r.region_code ?? '',
  regionName: r.regionName ?? r.RegionName ?? r.region_name ?? '',
  version: r.version ?? r.Version
});

@Injectable({ providedIn: 'root' })
export class CustomersApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: CustomerSearchParams): Promise<{ data: CustomerRow[]; total: number }> {
    const queryParams: Record<string, string> = { page: String(page), pageSize: String(pageSize) };
    if (params.regionName) queryParams['regionName'] = params.regionName;
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.contactPerson) queryParams['contactPerson'] = params.contactPerson;
    if (params.keyword) queryParams['keyword'] = params.keyword;

    return new Promise((resolve, reject) => {
      this.api.get<PaginatedResponse<BackendCustomerRow>>('/customers/list', queryParams).pipe(
        map((res) => ({ total: res.total, data: (res.data ?? []).map(adaptCustomer) }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<CustomerRow> {
    return new Promise((resolve, reject) => {
      this.api.get<BackendCustomerRow>(`/customers/${id}`).pipe(map(adaptCustomer)).subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<CustomerRow>): Promise<CustomerRow> {
    return new Promise((resolve, reject) => {
      this.api.post<BackendCustomerRow>('/customers', data).pipe(map(adaptCustomer)).subscribe({ next: resolve, error: reject });
    });
  }

  update(id: string, data: Partial<CustomerRow>): Promise<{ version?: number }> {
    return new Promise((resolve, reject) => {
      this.api.put<BackendUpdateResponse>(`/customers/${id}`, data).pipe(
        map((res) => ({ version: res.version ?? res.Version }))
      ).subscribe({ next: resolve, error: reject });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/customers/${id}`).subscribe({ next: () => resolve(), error: reject });
    });
  }

  fetchRegions(): Promise<Region[]> {
    return new Promise((resolve, reject) => {
      this.api.get<Region[]>('/customers/regions').pipe(
        map((res) => (Array.isArray(res) ? res : []).map((r: BackendCustomerRow & { parentCode?: string; parent_code?: string; ParentCode?: string; regionLevel?: number; region_level?: number; RegionLevel?: number }) => ({
          regionCode: r.regionCode ?? r.RegionCode ?? r.region_code ?? '',
          regionName: r.regionName ?? r.RegionName ?? r.region_name ?? '',
          parentCode: r.parentCode ?? r.ParentCode ?? r.parent_code ?? '',
          regionLevel: r.regionLevel ?? r.RegionLevel ?? r.region_level ?? 1
        })))
      ).subscribe({ next: resolve, error: reject });
    });
  }
}
