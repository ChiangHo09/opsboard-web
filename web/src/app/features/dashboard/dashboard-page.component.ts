import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { ClrIconModule } from '@clr/angular';
import { Subscription } from 'rxjs';
import { DashboardApiService, DashboardStats } from './dashboard-api.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { StatsOverviewComponent } from './stats-overview.component';
import { MaintenanceCalendarComponent } from './maintenance-calendar.component';
import { RecentActivitiesComponent } from './recent-activities.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [StatsOverviewComponent, MaintenanceCalendarComponent, RecentActivitiesComponent, ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .dashboard-header {
        margin-bottom: var(--app-spacing-5, 1.5rem);
        flex-shrink: 0;
      }
      .dashboard-header h2 {
        margin: 0 0 0.25rem;
        font-size: var(--app-h3-font-size);
        font-weight: var(--cds-alias-typography-font-weight-medium);
      }
      .dashboard-header .subtitle {
        color: var(--cds-global-color-gray-600, #565656);
        font-size: var(--app-p0-font-size);
      }
      .panels {
        display: flex;
        gap: var(--app-spacing-5, 1.5rem);
        flex: 1;
        min-height: 0;
      }
      .panel-left {
        flex: 50;
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-4, 1rem);
        min-width: 0;
        min-height: 0;
      }
      /* 日历占剩余高度；统计卡片行高固定 */
      .panel-left app-maintenance-calendar {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      .panel-left app-stats-overview {
        flex-shrink: 0;
      }
      .quick-actions {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .quick-action-btn {
        width: 100%;
        max-width: none !important;
        justify-content: center;
        padding: 0.4rem 0.75rem;
        font-size: var(--app-p0-font-size);
      }
      .panel-right {
        display: flex;
        flex-direction: column;
        flex: 50;
        min-width: 0;
        height: 100%;
      }
      @media (max-width: 991px) {
        .panels {
          flex-direction: column;
        }
        .panel-left,
        .panel-right {
          display: flex;
          flex-direction: column;
          flex: none;
          height: auto;
        }
      }
    `
  ],
  template: `
    <div class="dashboard-header">
      <div class="subtitle">欢迎回来，{{ auth.user()?.nickname || '用户' }}。接下来做什么？</div>
    </div>
    @if (loading()) {
      <div style="text-align: center; padding: 2rem; color: var(--cds-global-color-gray-600, #565656)">
        加载中...
      </div>
    } @else {
      <div class="panels">
        <div class="panel-left">
          <app-maintenance-calendar />
          @if (auth.hasPermission('changelog:create') || auth.hasPermission('maintenance:create')) {
            <div class="quick-actions">
              @if (auth.hasPermission('changelog:create')) {
                <button type="button" class="btn btn-outline quick-action-btn" (click)="navigateToNew('/app/changelog')">
                  <cds-icon shape="plus" size="14"></cds-icon> 创建更新日志
                </button>
              }
              @if (auth.hasPermission('maintenance:create')) {
                <button type="button" class="btn btn-outline quick-action-btn" (click)="navigateToNew('/app/maintenance')">
                  <cds-icon shape="plus" size="14"></cds-icon> 创建维护任务
                </button>
              }
            </div>
          }
          <app-stats-overview [stats]="stats()" />
        </div>
        <div class="panel-right">
          <app-recent-activities [activities]="stats()?.recentActivities ?? []" />
        </div>
      </div>
    }
  `
})
export class DashboardPageComponent implements OnInit, OnDestroy {
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly notification = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly stats = signal<DashboardStats | null>(null);
  readonly loading = signal(true);

  private cache: DashboardStats | null = null;
  private cacheTime = 0;
  private readonly CACHE_TTL = 30_000;
  private sub?: Subscription;

  ngOnInit(): void {
    this.fetchStats();
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  navigateToNew(path: string): void {
    void this.router.navigate([path], { queryParams: { new: '1' } });
  }

  private fetchStats(): void {
    if (this.cache && Date.now() - this.cacheTime < this.CACHE_TTL) {
      this.stats.set(this.cache);
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.sub = this.dashboardApi.getStats().subscribe({
      next: (data) => {
        this.cache = data;
        this.cacheTime = Date.now();
        this.stats.set(data);
        this.loading.set(false);
        this.cdr.markForCheck();
      },
      error: (err: unknown) => {
        this.loading.set(false);
        handleAsyncError(err, this.notification);
        this.cdr.markForCheck();
      }
    });
  }
}
