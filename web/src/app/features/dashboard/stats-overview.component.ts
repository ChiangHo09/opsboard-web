import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { ClrIcon } from '@clr/angular';
import { DashboardStats } from './dashboard-api.service';

interface StatItem {
  key: string;
  moduleTitle: string;
  pendingLabel: string;
  value: number;
  routerLink: string;
  queryParams: { status: string };
  icon: string;
}

@Component({
  selector: 'app-stats-overview',
  standalone: true,
  imports: [RouterLink, DecimalPipe, ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .stats-row {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
      }
      /* 与数据表格/表单一致的白底面板：细边框 + 4px 圆角，hover 只变边框与浅底 */
      .stat-card {
        display: flex;
        flex: 1 1 0;
        flex-direction: column;
        gap: var(--app-spacing-2, 0.5rem);
        min-width: 0;
        min-height: 4.75rem;
        padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        background: var(--cds-alias-object-container-background, #ffffff);
        border: 1px solid var(--cds-alias-object-border-color, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        text-decoration: none;
        color: inherit;
        transition: background-color 0.12s ease, border-color 0.12s ease;
      }
      .stat-card:hover {
        background: var(--cds-alias-object-container-background-tint, #fafafa);
        border-color: var(--cds-global-color-gray-400, #9a9a9a);
      }
      .stat-card:focus-visible {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: var(--cds-alias-object-interaction-outline-offset, 1px);
      }
      .stat-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--app-spacing-2, 0.5rem);
        min-width: 0;
      }
      .stat-module-title {
        min-width: 0;
        font-size: var(--app-p3-font-size, 0.6875rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .stat-icon {
        flex: 0 0 auto;
        color: var(--app-brand-color, #1d73a6);
      }
      .stat-text {
        display: flex;
        align-items: baseline;
        gap: var(--app-spacing-1, 0.25rem);
        min-width: 0;
      }
      .stat-value {
        font-size: var(--app-h3-font-size, 1.25rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.2;
        color: var(--cds-global-color-gray-800, #1a1a1a);
        font-variant-numeric: tabular-nums;
      }
      .stat-pending-label {
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
        white-space: nowrap;
      }
    `
  ],
  template: `
    <div class="stats-row">
      @for (item of items(); track item.key) {
        <a
          class="stat-card"
          [routerLink]="item.routerLink"
          [queryParams]="item.queryParams"
          [attr.aria-label]="item.moduleTitle + ' ' + item.value + ' 条' + item.pendingLabel + '，查看列表'"
        >
          <span class="stat-head">
            <span class="stat-module-title">{{ item.moduleTitle }}</span>
            <cds-icon class="stat-icon" [shape]="item.icon" size="18"></cds-icon>
          </span>
          <span class="stat-text">
            <span class="stat-value">{{ item.value | number }}</span>
            <span class="stat-pending-label">{{ item.pendingLabel }}</span>
          </span>
        </a>
      }
    </div>
  `
})
export class StatsOverviewComponent {
  readonly stats = input.required<DashboardStats | null>();

  /** 统计项由后端数据直接派生，避免 effect 内改写普通属性导致的渲染时机问题 */
  readonly items = computed<StatItem[]>(() => {
    const s = this.stats();
    if (!s) return [];
    return [
      {
        key: 'pendingChangelogs',
        moduleTitle: '更新任务',
        pendingLabel: '未完成',
        value: s.pendingChangelogs,
        routerLink: '/app/changelog',
        queryParams: { status: '挂起' },
        icon: 'history'
      },
      {
        key: 'pendingMaintenanceTasks',
        moduleTitle: '维护任务',
        pendingLabel: '未完成',
        value: s.pendingMaintenanceTasks,
        routerLink: '/app/maintenance',
        queryParams: { status: '挂起' },
        icon: 'tasks'
      },
      {
        key: 'pendingTodos',
        moduleTitle: '待办事项',
        pendingLabel: '未完成',
        value: s.pendingTodos,
        routerLink: '/app/todos',
        queryParams: { status: '挂起' },
        icon: 'script-schedule'
      }
    ];
  });
}
