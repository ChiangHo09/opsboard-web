import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { DashboardStats } from './dashboard-api.service';

interface StatItem {
  key: string;
  moduleTitle: string;
  value: number;
  routerLink: string;
  queryParams: { status: string };
}

@Component({
  selector: 'app-stats-overview',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      /* 与右侧时间线一致的扁平统计条：无卡片外框与分隔线，仅保留 hover 底色 */
      .stats-section {
        display: flex;
        flex-direction: column;
      }
      /* 段落标题只出现一次「未完成」，替代每张卡重复的小字 */
      .stats-header {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        margin-top: var(--app-spacing-3, 0.75rem);
        padding: 0 var(--app-spacing-3, 0.75rem);
        font-size: var(--app-p2-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.4;
        color: var(--cds-global-color-gray-700, #313131);
      }
      .stats-rule {
        flex: 1;
        height: 1px;
        background: var(--cds-global-color-gray-200, #cccccc);
      }
      .stats-row {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        margin-top: var(--app-spacing-1, 0.25rem);
      }
      .stat-card {
        display: flex;
        /* 文字整组在卡片内水平居中 */
        align-items: center;
        justify-content: center;
        min-width: 0;
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
        border-radius: var(--cds-alias-object-border-radius-100, 0.25rem);
        color: inherit;
        text-decoration: none;
        transition: background-color 0.12s ease;
      }
      /* 卡片间竖分隔线用内阴影：hover 底色铺满整格时仍保留，且不占布局宽度；
         颜色与日历网格线一致（gray-100） */
      .stat-card + .stat-card {
        box-shadow: inset 1px 0 0 var(--cds-global-color-gray-100, #f0f0f0);
      }
      .stat-card:hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
      }
      .stat-card:focus-visible {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: var(--cds-alias-object-interaction-outline-offset, 1px);
      }
      /* 文字区：标题在上、数值在下，两行共用卡片垂直中轴（各自居中） */
      .stat-body {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--app-spacing-1, 0.25rem);
        min-width: 0;
      }
      .stat-module-title {
        min-width: 0;
        font-size: var(--app-p2-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .stat-value {
        font-size: var(--app-h3-font-size, 1.25rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.2;
        color: var(--cds-global-color-gray-800, #1a1a1a);
        font-variant-numeric: tabular-nums;
      }
    `
  ],
  template: `
    <div class="stats-section">
      <div class="stats-header">
        <span>未完成</span>
        <span class="stats-rule" aria-hidden="true"></span>
      </div>
      <div class="stats-row">
        @for (item of items(); track item.key) {
          <a
            class="stat-card"
            [routerLink]="item.routerLink"
            [queryParams]="item.queryParams"
            [attr.aria-label]="item.moduleTitle + ' ' + item.value + ' 条未完成，查看列表'"
          >
            <span class="stat-body">
              <span class="stat-module-title">{{ item.moduleTitle }}</span>
              <span class="stat-value">{{ item.value | number }}</span>
            </span>
          </a>
        }
      </div>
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
        value: s.pendingChangelogs,
        routerLink: '/app/changelog',
        queryParams: { status: '挂起' }
      },
      {
        key: 'pendingMaintenanceTasks',
        moduleTitle: '维护任务',
        value: s.pendingMaintenanceTasks,
        routerLink: '/app/maintenance',
        queryParams: { status: '挂起' }
      },
      {
        key: 'pendingTodos',
        moduleTitle: '待办事项',
        value: s.pendingTodos,
        routerLink: '/app/todos',
        queryParams: { status: '挂起' }
      }
    ];
  });
}
