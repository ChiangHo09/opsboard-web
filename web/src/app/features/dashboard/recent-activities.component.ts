import { ChangeDetectionStrategy, Component, input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { DashboardActivity } from './dashboard-api.service';

@Component({
  selector: 'app-recent-activities',
  standalone: true,
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .activities-container {
        background: var(--cds-global-color-gray-0, #fff);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-4, 1rem);
        height: 100%;
      }
      .activities-title {
  margin: 0 0 var(--app-spacing-4, 1rem);
  font-size: var(--app-h5-font-size);
  font-weight: var(--cds-alias-typography-font-weight-medium);
}
      .activities-list {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .activity-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: var(--cds-global-color-gray-50, #fafafa);
        cursor: pointer;
        transition: background 0.15s;
      }
      .activity-row:hover {
        background: var(--cds-global-color-gray-100, #f0f0f0);
      }
      .activity-info {
        min-width: 0;
        flex: 1;
      }
      .activity-customer {
  font-size: var(--app-p0-font-size);
  font-weight: var(--cds-alias-typography-font-weight-medium);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
      .activity-content {
        font-size: var(--app-p2-font-size);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 300px;
      }
      .activity-chip {
        flex-shrink: 0;
        margin-left: var(--app-spacing-3, 0.75rem);
        display: inline-flex;
        align-items: center;
        height: 20px;
        padding: 0 var(--app-spacing-2, 0.5rem);
        border-radius: 10px;
        font-family: var(--app-font-mono);
        font-size: var(--app-p2-font-size);
        white-space: nowrap;
      }
      .chip-success {
        background: var(--cds-alias-status-success-tint, #2669000d);
        color: var(--cds-alias-status-success-shade, #266900);
      }
      .chip-warning {
        background: var(--cds-alias-status-warning-tint, #edcb000d);
        color: var(--cds-alias-status-warning-shade, #8a6d00);
      }
      .chip-default {
        background: var(--cds-global-color-gray-200, #d9d9d9);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .empty-state {
        text-align: center;
        padding: var(--app-spacing-6, 2rem);
        color: var(--cds-global-color-gray-600, #565656);
        font-size: var(--app-p0-font-size);
      }
    `
  ],
  template: `
    <div class="activities-container">
      <h3 class="activities-title">最近更新</h3>
      @if (activities().length === 0) {
        <div class="empty-state">暂无更新记录</div>
      } @else {
        <div class="activities-list">
          @for (activity of activities(); track activity.id) {
            <div class="activity-row" (click)="onActivityClick(activity)">
              <div class="activity-info">
                <div class="activity-customer">{{ activity.customerName }}</div>
                <div class="activity-content">{{ activity.updateContent }}</div>
              </div>
              <span class="activity-chip" [class]="chipClass(activity.status)">
                {{ activity.updateTime | date:'yyyy/MM/dd' }}
              </span>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class RecentActivitiesComponent {
  readonly activities = input.required<DashboardActivity[]>();

  private readonly router = inject(Router);

  chipClass(status: string): string {
    if (status === '完成') return 'activity-chip chip-success';
    if (status === '挂起') return 'activity-chip chip-warning';
    return 'activity-chip chip-default';
  }

  onActivityClick(activity: DashboardActivity): void {
    const id = activity.id;
    if (id.startsWith('M')) {
      void this.router.navigate(['/app/maintenance'], {
        queryParams: { jumpId: id.substring(1) }
      });
    } else if (id.startsWith('C')) {
      void this.router.navigate(['/app/changelog'], {
        queryParams: { jumpId: id.substring(1) }
      });
    } else {
      void this.router.navigate(['/app/changelog'], {
        queryParams: { jumpId: id }
      });
    }
  }
}
