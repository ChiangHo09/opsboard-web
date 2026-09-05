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
}

interface BackendCustomerRow {
  id?: string;
  customer_id?: string;
  customerName?: string;
  customer_name?: string;
  contactPerson?: string;
  contact_person?: string;
  contactPhone?: string;
  contact_phone?: string;
  note?: string;
  createdAt?: string;
  created_at?: string;
  regionCode?: string;
  region_code?: string;
  regionName?: string;
  region_name?: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

export interface CustomerSearchParams {
  regionName: string;
  customerName: string;
  contactPerson: string;
}

@Injectable({ providedIn: 'root' })
export class CustomersApiService {
  private readonly api = inject(ApiClient);

  fetchAll(page: number, pageSize: number, params: CustomerSearchParams): Promise<{ data: CustomerRow[]; total: number }> {
    const queryParams: Record<string, string> = {
      page: String(page),
      pageSize: String(pageSize)
    };
    if (params.regionName) queryParams['regionName'] = params.regionName;
    if (params.customerName) queryParams['customerName'] = params.customerName;
    if (params.contactPerson) queryParams['contactPerson'] = params.contactPerson;

    return new Promise((resolve, reject) => {
      this.api
        .get<PaginatedResponse<BackendCustomerRow>>('/customers/list', queryParams)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map((r) => ({
              id: r.customer_id ?? r.id ?? '',
              customerName: r.customerName ?? r.customer_name ?? '',
              contactPerson: r.contactPerson ?? r.contact_person ?? '',
              contactPhone: r.contactPhone ?? r.contact_phone ?? '',
              note: r.note ?? '',
              createdAt: r.createdAt ?? r.created_at ?? '',
              regionCode: r.regionCode ?? r.region_code ?? '',
              regionName: r.regionName ?? r.region_name ?? ''
            }))
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  fetchById(id: string): Promise<CustomerRow> {
    return new Promise((resolve, reject) => {
      this.api
        .get<BackendCustomerRow>(`/customers/${id}`)
        .pipe(
          map((r) => ({
            id: r.customer_id ?? r.id ?? '',
            customerName: r.customerName ?? r.customer_name ?? '',
            contactPerson: r.contactPerson ?? r.contact_person ?? '',
            contactPhone: r.contactPhone ?? r.contact_phone ?? '',
            note: r.note ?? '',
            createdAt: r.createdAt ?? r.created_at ?? '',
            regionCode: r.regionCode ?? r.region_code ?? '',
            regionName: r.regionName ?? r.region_name ?? ''
          }))
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  create(data: Partial<CustomerRow>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.post('/customers', data).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }

  update(id: string, data: Partial<CustomerRow>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.put(`/customers/${id}`, data).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }

  deleteById(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api.delete(`/customers/${id}`).subscribe({
        next: () => resolve(),
        error: reject
      });
    });
  }
}
