import { ChangeDetectionStrategy, Component, input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { ClrDatagridModule } from '@clr/angular';
import { DashboardActivity } from './dashboard-api.service';

@Component({
  selector: 'app-recent-activities',
  standalone: true,
  imports: [DatePipe, ClrDatagridModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        flex: 1;
        min-height: 0;
      }
      .activities-container {
        height: 100%;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
      }
      .grid-wrapper {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      .activity-customer {
        font-size: var(--app-p2-font-size);
        font-weight: var(--cds-alias-typography-font-weight-medium);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-bottom: 2px;
      }
      .activity-content {
        font-size: var(--app-p3-font-size);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 400px;
      }
      .activity-chip {
        display: inline-flex;
        align-items: center;
        height: 20px;
        padding: 0 var(--app-spacing-2, 0.5rem);
        border-radius: 10px;
        font-family: var(--app-font-mono);
        font-size: var(--app-p3-font-size);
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
      .clickable-row {
        cursor: pointer;
      }
      
      /* Make datagrid transparent and fill all remaining height */
      .recent-grid {
        margin-top: 0;
        flex: 1 1 auto !important;
        height: 100% !important;
        min-height: 0;
        display: flex;
        flex-direction: column;
        background: transparent !important;
        margin-bottom: 0 !important;
      }
      ::ng-deep .recent-grid .datagrid-outer-wrapper,
      ::ng-deep .recent-grid .datagrid-inner-wrapper,
      ::ng-deep .recent-grid .datagrid {
        background: transparent !important;
        background-color: transparent !important;
        margin: 0 !important;
        display: flex !important;
        flex-direction: column !important;
        flex: 1 1 auto !important;
        height: 100% !important;
        min-height: 0 !important;
      }
      ::ng-deep .recent-grid .datagrid-outer-wrapper {
        overflow-x: hidden !important;
      }
      /* 状态列固定宽度，避免被横向滚动条挤出视野 */
      ::ng-deep .recent-grid .datagrid-column:last-child,
      ::ng-deep .recent-grid .datagrid-cell:last-child {
        min-width: 120px !important;
        max-width: 140px !important;
        flex: 0 0 130px !important;
      }
      ::ng-deep .recent-grid .datagrid-table {
        background: transparent !important;
      }
      ::ng-deep .recent-grid .datagrid-row {
        background-color: transparent !important;
      }
      ::ng-deep .recent-grid .datagrid-scrolling-cells {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        height: 100% !important;
      }
    `
  ],
  template: `
    <div class="activities-container">
      <div class="grid-wrapper">
        <clr-datagrid class="datagrid-compact recent-grid">
          <clr-dg-column>最近活动</clr-dg-column>
          <clr-dg-column>状态</clr-dg-column>

          <clr-dg-row *clrDgItems="let activity of activities()" class="clickable-row" (click)="onActivityClick(activity)">
            <clr-dg-cell>
              <div class="activity-customer" [title]="activity.customerName">{{ activity.customerName }}</div>
              <div class="activity-content" [title]="activity.updateContent">{{ activity.updateContent }}</div>
            </clr-dg-cell>
            <clr-dg-cell>
              <span class="activity-chip" [class]="chipClass(activity.status)">
                {{ activity.updateTime | date:'yyyy/MM/dd' }}
              </span>
            </clr-dg-cell>
          </clr-dg-row>
          
          <clr-dg-footer>
            <clr-dg-pagination #pagination [clrDgPageSize]="15">
              <clr-dg-page-size [clrPageSizeOptions]="[15, 25, 50]">每页条数</clr-dg-page-size>
              {{ pagination.firstItem + 1 }} - {{ pagination.lastItem + 1 }} 共 {{ pagination.totalItems }} 条
            </clr-dg-pagination>
          </clr-dg-footer>
        </clr-datagrid>
      </div>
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
