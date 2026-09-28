import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiClient } from '../../core/http/api-client.service';

export interface DashboardStats {
  serverCount: number;
  weeklyUpdates: number;
  pendingTickets: number;
  pendingChangelogs: number;
  pendingMaintenanceTasks: number;
  pendingTodos: number;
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
  pending_changelogs?: number;
  pendingChangelogs?: number;
  pending_maintenance_tasks?: number;
  pendingMaintenanceTasks?: number;
  pending_todos?: number;
  pendingTodos?: number;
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
        pendingChangelogs: raw.pendingChangelogs ?? raw.pending_changelogs ?? 0,
        pendingMaintenanceTasks: raw.pendingMaintenanceTasks ?? raw.pending_maintenance_tasks ?? 0,
        pendingTodos: raw.pendingTodos ?? raw.pending_todos ?? 0,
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
