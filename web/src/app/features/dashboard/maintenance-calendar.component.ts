import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  inject,
  signal,
  CUSTOM_ELEMENTS_SCHEMA
} from '@angular/core';

import { Router } from "@angular/router";
import { HttpClient, HttpContext } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { ClarityModule } from "@clr/angular";
import { ENVIRONMENT } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api';
import { SKIP_TOKEN_REFRESH } from '../../core/http/api-error';
import { MAIN_NAV_ITEMS } from '../../core/layout/app-shell.component';

interface MaintenanceRecord {
  createdAt?: string;
  created_at?: string;
}

interface ChangelogRecord {
  updateTime?: string;
  update_time?: string;
}

interface CalendarDay {
  date: Date;
  dayOfMonth: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  taskCount: number;
  logCount: number;
}

@Component({
  selector: 'app-maintenance-calendar',
  standalone: true,
  imports: [DecimalPipe, ClarityModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }
      .calendar-container {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
      }
      .calendar-nav {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        margin-bottom: var(--app-spacing-4, 1rem);
        /* Responsive bottom margin (equivalent to mb: { xs: 2, md: 3 } in MUI) */
        @media (min-width: 900px) {
          margin-bottom: var(--app-spacing-5, 1.5rem);
        }
        flex-shrink: 0;
      }
      .nav-left {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-3, 0.75rem);
      }
      .nav-btn {
        margin: 0;
        height: 32px;
        line-height: 30px;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: var(--cds-global-color-gray-100, #f0f0f0);
        color: var(--cds-global-color-gray-900, #313131);
        border: 1px solid transparent;
        box-shadow: none;
        padding: 0 var(--app-spacing-4, 1rem);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 0.15s;
      }
      .nav-btn:hover {
        background: var(--cds-global-color-gray-200, #e0e0e0);
      }
      .month-btn {
        font-weight: bold;
        font-size: var(--app-p0-font-size, 0.875rem);
        padding: 0 var(--app-spacing-5, 1.25rem);
        min-width: 110px;
      }
      .today-btn {
        font-weight: 600;
        padding: 0 var(--app-spacing-3, 0.75rem);
        font-size: var(--app-p1-font-size, 0.8125rem);
        gap: 4px;
      }
      .today-btn clr-icon {
        margin-top: -1px;
      }
      .nav-arrows {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: var(--app-spacing-3, 0.75rem);
      }
      .nav-arrows .nav-btn {
        width: 32px;
        font-size: 1.25rem;
        padding: 0;
      }
      .calendar-grid-wrapper {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      .weekday-row {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 8px;
        margin-bottom: 4px;
      }
      .weekday-cell {
        text-align: center;
        font-size: 0.75rem;
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        color: var(--cds-global-color-gray-600, #565656);
        padding-bottom: 4px;
      }
      .days-grid {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        grid-template-rows: repeat(6, minmax(48px, 1fr));
        gap: 8px;
      }
      .day-cell {
        display: flex;
        flex-direction: column;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        position: relative;
        overflow: hidden;
        background: var(--cds-global-color-gray-100, #f0f0f0);
        border: 1px solid transparent;
        transition: background 0.15s;
        height: 100%;
        min-height: 0;
      }
      .day-cell:not(.other-month):hover {
        background: var(--cds-global-color-gray-200, #e0e0e0);
      }
      .day-cell.other-month {
        background: var(--cds-global-color-gray-100, #f0f0f0);
      }
      .day-cell.today {
        background: rgba(0, 114, 163, 0.15);
        border-color: rgba(0, 114, 163, 0.3);
      }
      .day-cell.today:hover {
        background: rgba(0, 114, 163, 0.2);
      }
      .day-top {
        flex: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: padding 0.15s;
      }
      .day-cell.has-records .day-top {
        padding-top: 12px;
      }
      .day-number {
        font-size: clamp(0.85rem, 1.2vw, 1.25rem);
        line-height: 1;
        color: var(--cds-global-color-gray-900, #313131);
      }
      .day-cell.today .day-number {
        font-weight: bold;
        color: var(--cds-alias-status-info, #0072a3);
      }
      .day-bottom {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 24px;
        border-top: 1px solid rgba(0, 0, 0, 0.05);
      
        background: var(--cds-alias-object-container-background-tint, #fafafa);
      }
                  
      
      .record-btn {
        flex: 0 0 auto;
        height: 20px;
        width: 20px;
        border: none;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        background: transparent;
        color: var(--cds-alias-status-info, #0072a3);
      }
      
    `
  ],
  template: `
    <div class="calendar-container">
      <div class="calendar-nav">
        <div class="nav-left">
          <button type="button" class="nav-btn month-btn">
            {{ year() }}年 {{ month() + 1 | number:'2.0' }}月
          </button>
          <button type="button" class="nav-btn today-btn" (click)="goToToday()">
            <clr-icon shape="calendar" size="16"></clr-icon>
            <span class="today-text">今天</span>
          </button>
          <div class="nav-arrows">
            <button type="button" class="nav-btn" (click)="prevMonth()">
              ‹
            </button>
            <button type="button" class="nav-btn" (click)="nextMonth()">
              ›
            </button>
          </div>
        </div>
      </div>
      
      <div class="calendar-grid-wrapper">
        <div class="weekday-row">
          @for (day of weekdays; track day) {
            <div class="weekday-cell">{{ day }}</div>
          }
        </div>
        <div class="days-grid">
          @for (day of days(); track day.date.toISOString()) {
            <div
              class="day-cell"
              [class.other-month]="!day.isCurrentMonth"
              [class.today]="day.isToday"
              [class.has-records]="day.isCurrentMonth && (day.taskCount > 0 || day.logCount > 0)"
            >
              @if (day.isCurrentMonth) {
                <div class="day-top">
                  <span class="day-number">{{ day.dayOfMonth }}</span>
                </div>
                @if (day.taskCount > 0 || day.logCount > 0) {
                  <div class="day-bottom">
                    @if (day.logCount > 0) {
                      <button
                        type="button"
                        class="record-btn log-btn"
                        title="更新记录: {{ day.logCount }}条"
                        (click)="navigateToChangelog(day.date); $event.stopPropagation()"
                      >
                        <clr-icon [shape]="changelogIcon" size="14"></clr-icon>
                      </button>
                    }
                    @if (day.taskCount > 0) {
                      <button
                        type="button"
                        class="record-btn task-btn"
                        title="运维任务: {{ day.taskCount }}条"
                        (click)="navigateToMaintenance(day.date); $event.stopPropagation()"
                      >
                        <clr-icon [shape]="maintenanceIcon" size="14"></clr-icon>
                      </button>
                    }
                  </div>
                }
              }
            </div>
          }
        </div>
      </div>
    </div>
  `
})
export class MaintenanceCalendarComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly baseUrl = inject(ENVIRONMENT).apiUrl.replace(/\/+$/, '');

  readonly weekdays = ['日', '一', '二', '三', '四', '五', '六'];

  readonly changelogIcon = MAIN_NAV_ITEMS.find(i => i.path === '/app/changelog')?.icon || 'history';
  readonly maintenanceIcon = MAIN_NAV_ITEMS.find(i => i.path === '/app/maintenance')?.icon || 'tasks';

  readonly year = signal(new Date().getFullYear());
  readonly month = signal(new Date().getMonth());
  readonly days = signal<CalendarDay[]>([]);

  private taskMap = new Map<string, number>();
  private logMap = new Map<string, number>();
  private taskSub: { unsubscribe: () => void } | null = null;
  private logSub: { unsubscribe: () => void } | null = null;

  ngOnInit(): void {
    this.buildCalendar();
    this.fetchMonthData();
  }

  ngOnDestroy(): void {
    this.taskSub?.unsubscribe();
    this.logSub?.unsubscribe();
  }

  prevMonth(): void {
    const d = new Date(this.year(), this.month() - 1, 1);
    this.year.set(d.getFullYear());
    this.month.set(d.getMonth());
    this.buildCalendar();
    this.fetchMonthData();
  }

  nextMonth(): void {
    const d = new Date(this.year(), this.month() + 1, 1);
    this.year.set(d.getFullYear());
    this.month.set(d.getMonth());
    this.buildCalendar();
    this.fetchMonthData();
  }

  goToToday(): void {
    const d = new Date();
    this.year.set(d.getFullYear());
    this.month.set(d.getMonth());
    this.buildCalendar();
    this.fetchMonthData();
  }

  navigateToChangelog(date: Date): void {
    const start = this.formatDate(date);
    const end = this.formatDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1));
    void this.router.navigate(['/app/changelog'], { queryParams: { startTime: start, endTime: end } });
  }

  navigateToMaintenance(date: Date): void {
    const start = this.formatDate(date);
    const end = this.formatDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1));
    void this.router.navigate(['/app/maintenance'], { queryParams: { startTime: start, endTime: end } });
  }

  private buildCalendar(): void {
    const today = new Date();
    const todayStr = this.formatDate(today);
    const firstDay = new Date(this.year(), this.month(), 1);
    const startDay = firstDay.getDay();

    const result: CalendarDay[] = [];
    const start = new Date(firstDay);
    start.setDate(start.getDate() - startDay);

    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const dateStr = this.formatDate(d);
      result.push({
        date: d,
        dayOfMonth: d.getDate(),
        isCurrentMonth: d.getMonth() === this.month(),
        isToday: dateStr === todayStr,
        taskCount: this.taskMap.get(dateStr) ?? 0,
        logCount: this.logMap.get(dateStr) ?? 0
      });
    }
    this.days.set(result);
  }

  private fetchMonthData(): void {
    this.taskSub?.unsubscribe();
    this.logSub?.unsubscribe();
    this.taskMap.clear();
    this.logMap.clear();

    const startTime = new Date(this.year(), this.month(), 1).toISOString();
    const endTime = new Date(this.year(), this.month() + 1, 0, 23, 59, 59).toISOString();
    const ctx = new HttpContext().set(SKIP_TOKEN_REFRESH, false);

    let completed = 0;
    const onDone = (): void => {
      completed++;
      if (completed >= 2) {
        this.buildCalendar();
        this.cdr.markForCheck();
      }
    };

    const taskObs = this.http
      .get<ApiResponse<{ data: MaintenanceRecord[]; total: number }>>(
        `${this.baseUrl}/maintenance/list`,
        { params: { page: '1', pageSize: '1000', startTime, endTime }, context: ctx }
      );
    const logObs = this.http
      .get<ApiResponse<{ data: ChangelogRecord[]; total: number }>>(
        `${this.baseUrl}/changelogs/list`,
        { params: { page: '1', pageSize: '1000', startTime, endTime }, context: ctx }
      );

    this.taskSub = taskObs.subscribe({
      next: (res) => {
        (res.data?.data ?? []).forEach((r) => {
          const t = r.createdAt ?? r.created_at ?? '';
          if (t) {
            const key = t.substring(0, 10);
            this.taskMap.set(key, (this.taskMap.get(key) ?? 0) + 1);
          }
        });
        onDone();
      },
      error: () => onDone()
    });

    this.logSub = logObs.subscribe({
      next: (res) => {
        (res.data?.data ?? []).forEach((r) => {
          const t = r.updateTime ?? r.update_time ?? '';
          if (t) {
            const key = t.substring(0, 10);
            this.logMap.set(key, (this.logMap.get(key) ?? 0) + 1);
          }
        });
        onDone();
      },
      error: () => onDone()
    });

    this.destroyRef.onDestroy(() => {
      this.taskSub?.unsubscribe();
      this.logSub?.unsubscribe();
      this.taskSub = null;
      this.logSub = null;
    });
  }

  private formatDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
