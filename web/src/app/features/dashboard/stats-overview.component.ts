import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input
} from '@angular/core';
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
      .stat-card {
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: var(--app-spacing-3, 0.75rem);
        padding: calc(var(--app-p3-font-size) + var(--app-spacing-3, 0.75rem) * 2)
          var(--app-spacing-4, 1rem) var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        background: var(--cds-global-color-gray-100, #f0f0f0);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        text-decoration: none;
        color: inherit;
        transition: background 0.15s;
      }
      .stat-card:hover {
        background: var(--cds-global-color-gray-200, #e0e0e0);
      }
      .stat-module-title {
        position: absolute;
        top: var(--app-spacing-3, 0.75rem);
        left: var(--app-spacing-4, 1rem);
        font-size: var(--app-p3-font-size);
        font-weight: var(--cds-alias-typography-font-weight-medium);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
      }
      .stat-icon {
        position: absolute;
        right: var(--app-spacing-4, 1rem);
        top: 50%;
        transform: translateY(-50%);
        width: 1.9em;
        height: 1.9em;
        flex-shrink: 0;
        color: var(--cds-global-color-gray-900, #1b1b1b);
        border: 1px solid var(--cds-global-color-gray-900, #1b1b1b);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: 4px;
        box-sizing: content-box;
      }
      .stat-text {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: var(--app-spacing-1, 0.25rem);
        flex-wrap: nowrap;
        flex: 1;
        padding-right: calc(1.9em + 10px + var(--app-spacing-3, 0.75rem));
      }
      .stat-value {
        font-size: 1.4em;
        font-weight: var(--cds-alias-typography-font-weight-medium);
        line-height: 1.2;
        color: var(--cds-global-color-gray-900, #1b1b1b);
        white-space: nowrap;
      }
      .stat-pending-label {
        font-size: 1.25em;
        font-weight: var(--cds-alias-typography-font-weight-medium);
        line-height: 1.2;
        color: var(--cds-global-color-gray-900, #1b1b1b);
        white-space: nowrap;
      }
    `
  ],
  template: `
    <div class="stats-row">
      @for (item of items; track item.key) {
        <a class="stat-card" [routerLink]="item.routerLink" [queryParams]="item.queryParams">
          <span class="stat-module-title">{{ item.moduleTitle }}</span>
          <div class="stat-text">
            <div class="stat-value">{{ item.value | number }}</div>
            <div class="stat-pending-label">{{ item.pendingLabel }}</div>
          </div>
          <cds-icon class="stat-icon" [shape]="item.icon"></cds-icon>
        </a>
      }
    </div>
  `
})
export class StatsOverviewComponent implements OnDestroy {
  readonly stats = input.required<DashboardStats | null>();

  items: StatItem[] = [];

  private readonly hostRef = inject(ElementRef);
  private resizeObserver?: ResizeObserver;
  private pendingRafId?: number;

  constructor() {
    effect(() => {
      const s = this.stats();
      this.items = [];
      if (!s) return;
      this.items = [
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

    queueMicrotask(() => {
      const el = this.hostRef.nativeElement as HTMLElement;
      this.resizeObserver = new ResizeObserver(() => {
        const width = el.offsetWidth;
        const height = el.offsetHeight;
        const size = Math.min(16, Math.max(11, Math.round(Math.sqrt(width * height) * 0.11)));
        if (this.pendingRafId !== undefined) {
          cancelAnimationFrame(this.pendingRafId);
        }
        this.pendingRafId = requestAnimationFrame(() => {
          this.pendingRafId = undefined;
          el.style.fontSize = `${size}px`;
        });
      });
      this.resizeObserver.observe(el);
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.pendingRafId !== undefined) {
      cancelAnimationFrame(this.pendingRafId);
      this.pendingRafId = undefined;
    }
  }
}
