import { ChangeDetectionStrategy, Component, input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { ClrDatagridModule, ClrIconModule, type ClrDatagridPagination } from '@clr/angular';
import { DashboardActivity } from './dashboard-api.service';

@Component({
  selector: 'app-recent-activities',
  standalone: true,
  imports: [DatePipe, ClrDatagridModule, ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        flex: 1;
        min-height: 0;
        overflow-x: hidden;
      }
      .activities-container {
        height: 100%;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow-x: hidden;
      }
      .grid-wrapper {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        width: 100%;
        overflow-x: hidden;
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
        /* max-width は削除 — 親コンテナの幅に任せる */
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

      /* ─── Datagrid: fill remaining height, transparent bg ─── */
      .recent-grid {
        margin-top: 0;
        flex: 1 1 auto !important;
        min-height: 0;
        display: flex;
        flex-direction: column;
        background: transparent !important;
        margin-bottom: 0 !important;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
        overflow-x: hidden !important;
        scrollbar-gutter: stable;
      }

      /* ─── 所有内部层级：锁死水平溢出 ─── */
      ::ng-deep .recent-grid .datagrid-outer-wrapper,
      ::ng-deep .recent-grid .datagrid-inner-wrapper,
      ::ng-deep .recent-grid .datagrid {
        background: transparent !important;
        background-color: transparent !important;
        margin: 0 !important;
        display: flex !important;
        flex-direction: column !important;
        flex: 1 1 auto !important;
        min-height: 0 !important;
        max-width: 100% !important;
        overflow-x: hidden !important;
      }

      /* ─── 表格行/列：百分比弹性布局 ─── */
      ::ng-deep .recent-grid .datagrid-table-wrapper,
      ::ng-deep .recent-grid .datagrid-table {
        background: transparent !important;
        max-width: 100% !important;
        overflow-x: hidden !important;
      }
      ::ng-deep .recent-grid .datagrid-row {
        background-color: transparent !important;
        max-width: 100% !important;
      }
      /* 覆盖 Clarity JS 动态设置的内联 width，交由 flex 控制列宽 */
      ::ng-deep .recent-grid .datagrid-column,
      ::ng-deep .recent-grid .datagrid-cell {
        width: auto !important;
        max-width: 100% !important;
      }
      /* 第一列（最近活动）按比例占 75% */
      /* 注意：:first-child 不生效，因为前面有 .datagrid-pinned-cells，改用 :first-of-type */
      ::ng-deep .recent-grid .datagrid-column:first-of-type,
      ::ng-deep .recent-grid .datagrid-cell:first-of-type {
        flex: 3 1 0% !important;
        min-width: 0 !important;
        overflow: hidden !important;
      }
      /* 第二列（状态/日期）占 25%，内容固定不压缩 */
      ::ng-deep .recent-grid .datagrid-column:last-of-type,
      ::ng-deep .recent-grid .datagrid-cell:last-of-type {
        flex: 1 0 0% !important;
        min-width: 0 !important;
        overflow: hidden !important;
      }
      /* 隐藏列拖拽调整手柄，防止用户改变列宽 */
      ::ng-deep .recent-grid .datagrid-column-handle {
        display: none !important;
      }

      ::ng-deep .recent-grid .datagrid-scrolling-cells {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        overflow-x: hidden !important;
        scrollbar-gutter: stable;
      }

      /* ─── 分页按钮常驻：隐藏 Clarity 内置 .pagination-list（@if (page.last > 1) 显隐逻辑） ─── */
      ::ng-deep .recent-grid clr-dg-pagination .pagination-list:not(.pagination-list-persistent) {
        display: none !important;
      }
      ::ng-deep .recent-grid .pagination-description {
        display: flex;
        align-items: center;
        gap: var(--clr-datagrid-footer-pagination-gap, 0.5rem);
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
              <div class="pagination-list pagination-list-persistent">
                <button
                  type="button"
                  class="pagination-first"
                  [disabled]="pagination.currentPage <= 1"
                  (click)="goToPage(1, pagination)"
                  aria-label="首页"
                >
                  <span class="clr-sr-only">首页</span>
                  <cds-icon shape="step-forward-2" direction="down"></cds-icon>
                </button>
                <button
                  type="button"
                  class="pagination-previous"
                  [disabled]="pagination.currentPage <= 1"
                  (click)="goToPage(pagination.currentPage - 1, pagination)"
                  aria-label="上一页"
                >
                  <span class="clr-sr-only">上一页</span>
                  <cds-icon shape="angle" direction="left"></cds-icon>
                </button>
                <button
                  type="button"
                  class="pagination-next"
                  [disabled]="pagination.currentPage >= pagination.lastPage"
                  (click)="goToPage(pagination.currentPage + 1, pagination)"
                  aria-label="下一页"
                >
                  <span class="clr-sr-only">下一页</span>
                  <cds-icon shape="angle" direction="right"></cds-icon>
                </button>
                <button
                  type="button"
                  class="pagination-last"
                  [disabled]="pagination.currentPage >= pagination.lastPage"
                  (click)="goToPage(pagination.lastPage, pagination)"
                  aria-label="末页"
                >
                  <span class="clr-sr-only">末页</span>
                  <cds-icon shape="step-forward-2" direction="up"></cds-icon>
                </button>
              </div>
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

  goToPage(target: number, pagination: ClrDatagridPagination): void {
    const last = Math.max(pagination.lastPage, 1);
    pagination.currentPage = Math.min(Math.max(target, 1), last);
  }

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
