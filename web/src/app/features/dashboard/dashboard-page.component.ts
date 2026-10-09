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
import { Subscription } from 'rxjs';
import { DashboardApiService, DashboardStats } from './dashboard-api.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { StatsOverviewComponent } from './stats-overview.component';
import { MaintenanceCalendarComponent } from './maintenance-calendar.component';
import { RecentActivitiesComponent } from './recent-activities.component';
import { PageHeaderActionsComponent } from '../../shared/components/page-header-actions.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [StatsOverviewComponent, MaintenanceCalendarComponent, RecentActivitiesComponent, PageHeaderActionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      @use 'styles/responsive' as r;

      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .page-header {
        margin-bottom: var(--app-spacing-5, 1.5rem);
        flex-shrink: 0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .page-title {
        margin: 0;
        font-size: var(--app-h4-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .loading-state {
        text-align: center;
        padding: var(--app-spacing-7, 2rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .panels {
        display: flex;
        gap: var(--app-spacing-5, 1.5rem);
        flex: 1;
        min-height: 0;
      }
      .panel-left {
        flex: 45;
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
      .panel-right {
        display: flex;
        flex-direction: column;
        flex: 55;
        min-width: 0;
        height: 100%;
      }
      /* @defer 占位：预留与真实组件相近的空间，避免内容到位时布局跳动 */
      .defer-placeholder {
        flex: 1 1 auto;
        min-height: 200px;
      }
      .panel-right .defer-placeholder {
        min-height: 180px;
      }
      @include r.dashboard-stack {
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
    <div class="page-header">
      <h2 class="page-title">欢迎回来，{{ auth.user()?.nickname || '用户' }}。接下来做什么？</h2>
      @if (auth.hasPermission('changelog:create') || auth.hasPermission('maintenance:create')) {
        <app-page-header-actions>
          @if (auth.hasPermission('changelog:create')) {
            <button type="button" class="btn btn-outline" (click)="navigateToNew('/app/changelog')">创建更新日志</button>
          }
          @if (auth.hasPermission('maintenance:create')) {
            <button type="button" class="btn btn-outline" (click)="navigateToNew('/app/maintenance')">创建维护任务</button>
          }
        </app-page-header-actions>
      }
    </div>
    @if (loading()) {
      <div class="loading-state">
        加载中...
      </div>
    } @else {
      <div class="panels">
        <div class="panel-left">
          @defer (on viewport) {
            <app-maintenance-calendar />
          } @placeholder {
            <div class="defer-placeholder" aria-hidden="true"></div>
          }
          <app-stats-overview [stats]="stats()" />
        </div>
        <div class="panel-right">
          @defer (on viewport) {
            <app-recent-activities [activities]="stats()?.recentActivities ?? []" />
          } @placeholder {
            <div class="defer-placeholder" aria-hidden="true"></div>
          }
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
