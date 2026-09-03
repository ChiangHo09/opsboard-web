import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiClient } from '../../core/http/api-client.service';

export interface DashboardStats {
  serverCount: number;
  weeklyUpdates: number;
  pendingTickets: number;
  recentActivities: DashboardActivity[];
}

export interface DashboardActivity {
  id: string;
  customerName: string;
  updateContent: string;
  updateTime: string;
  status: string;
}

interface BackendDashboardData {
  server_count?: number;
  serverCount?: number;
  weekly_updates?: number;
  weeklyUpdates?: number;
  pending_tickets?: number;
  pendingTickets?: number;
  recent_activities?: BackendActivity[];
  recentActivities?: BackendActivity[];
}

interface BackendActivity {
  id: string;
  customer_name?: string;
  customerName?: string;
  update_content?: string;
  updateContent?: string;
  update_time?: string;
  updateTime?: string;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class DashboardApiService {
  private readonly api = inject(ApiClient);

  getStats(): Observable<DashboardStats> {
    return this.api.get<BackendDashboardData>('/dashboard/stats').pipe(
      map((raw) => ({
        serverCount: raw.serverCount ?? raw.server_count ?? 0,
        weeklyUpdates: raw.weeklyUpdates ?? raw.weekly_updates ?? 0,
        pendingTickets: raw.pendingTickets ?? raw.pending_tickets ?? 0,
        recentActivities: (raw.recentActivities ?? raw.recent_activities ?? []).map((a) => ({
          id: a.id,
          customerName: a.customerName ?? a.customer_name ?? '',
          updateContent: a.updateContent ?? a.update_content ?? '',
          updateTime: a.updateTime ?? a.update_time ?? '',
          status: a.status
        }))
      }))
    );
  }
}
