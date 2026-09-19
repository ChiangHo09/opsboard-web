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
import { DashboardStats } from './dashboard-api.service';

interface StatItem {
  key: string;
  title: string;
  value: number;
  routerLink: string;
  colorClass: string;
}

@Component({
  selector: 'app-stats-overview',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .stats-row {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .stat-card {
        flex: 1 1 0;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: var(--app-spacing-3, 0.75rem);
        padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        background: var(--cds-global-color-gray-100, #f0f0f0);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        text-decoration: none;
        color: inherit;
        transition: background 0.15s;
      }
      .stat-card:hover {
        background: var(--cds-global-color-gray-200, #e0e0e0);
      }
      .stat-icon {
        font-size: 1.9em;
        line-height: 1;
      }
      .stat-icon.updates {
        color: var(--cds-alias-status-warning, #edcb00);
      }
      .stat-icon.tickets {
        color: var(--cds-alias-status-danger, #e62700);
      }
      .stat-text {
        min-width: 0;
      }
      .stat-title {
        font-size: var(--app-p2-font-size);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .stat-value {
        font-size: var(--app-h2-font-size);
        font-weight: var(--cds-alias-typography-font-weight-medium);
        line-height: 1.2;
        color: var(--cds-alias-status-info, #0072a3);
      }
    `
  ],
  template: `
    <div class="stats-row">
      @for (item of items; track item.key) {
        <a class="stat-card" [routerLink]="item.routerLink">
          <span class="stat-icon" [class]="item.colorClass">
            @switch (item.key) {
              @case ('weekly') { 📋 }
              @case ('tickets') { ⚠️ }
            }
          </span>
          <div class="stat-text">
            <div class="stat-title">{{ item.title }}</div>
            <div class="stat-value">{{ item.value | number }}</div>
          </div>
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

  constructor() {
    effect(() => {
      const s = this.stats();
      this.items = [];
      if (!s) return;
      this.items = [
        {
          key: 'weekly',
          title: '本周更新',
          value: s.weeklyUpdates,
          routerLink: '/app/changelog',
          colorClass: 'updates'
        },
        {
          key: 'tickets',
          title: '待处理工单',
          value: s.pendingTickets,
          routerLink: '/app/tickets',
          colorClass: 'tickets'
        }
      ];
    });

    queueMicrotask(() => {
      const el = this.hostRef.nativeElement as HTMLElement;
      this.resizeObserver = new ResizeObserver(() => {
        const width = el.offsetWidth;
        const height = el.offsetHeight;
        const size = Math.min(16, Math.max(11, Math.round(Math.sqrt(width * height) * 0.11)));
        el.style.fontSize = `${size}px`;
      });
      this.resizeObserver.observe(el);
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }
}
