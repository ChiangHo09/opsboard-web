import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient, HttpContext } from '@angular/common/http';
import { ENVIRONMENT } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api';
import { SKIP_TOKEN_REFRESH } from '../../core/http/api-error';

interface MaintenanceRecord {
  publicationTime?: string;
  publication_time?: string;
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
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .calendar-container {
        background: var(--cds-global-color-gray-0, #fff);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-4, 1rem);
      }
      .calendar-nav {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: var(--app-spacing-3, 0.75rem);
      }
      .calendar-nav button {
        background: none;
        border: 1px solid var(--cds-global-color-gray-400, #9a9a9a);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: 0.25rem 0.5rem;
        cursor: pointer;
        font-size: var(--app-p0-font-size);
      }
      .calendar-nav button:hover {
        background: var(--cds-global-color-gray-100, #f0f0f0);
      }
      .calendar-nav .month-label {
  font-weight: var(--cds-alias-typography-font-weight-medium);
  font-size: 0.9375rem;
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
}
      .days-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        grid-template-rows: repeat(6, minmax(48px, 1fr));
        gap: 8px;
      }
      .day-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 4px 2px;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        border: 1px solid transparent;
      }
      .day-cell.other-month {
        opacity: 0.35;
      }
      .day-cell.today {
        background: rgba(25, 118, 210, 0.1);
        border-color: rgba(25, 118, 210, 0.3);
      }
      .day-number {
        font-size: 0.85rem;
        line-height: 1.4;
      }
      .day-cell.today .day-number {
  font-weight: var(--cds-alias-typography-font-weight-bold);
  color: #1976d2;
}
      .day-indicators {
        display: flex;
        gap: 4px;
        font-size: 0.65rem;
      }
      .indicator-btn {
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
        font-size: 0.7rem;
        line-height: 1;
      }
      .indicator-btn:hover {
        opacity: 0.7;
      }
    `
  ],
  template: `
    <div class="calendar-container">
      <div class="calendar-nav">
        <button type="button" (click)="prevMonth()">‹</button>
        <span class="month-label">{{ year() }}年{{ month() + 1 }}月</span>
        <button type="button" (click)="nextMonth()">›</button>
      </div>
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
          >
            <span class="day-number">{{ day.dayOfMonth }}</span>
            @if (day.isCurrentMonth && (day.taskCount > 0 || day.logCount > 0)) {
              <div class="day-indicators">
                @if (day.logCount > 0) {
                  <button
                    type="button"
                    class="indicator-btn"
                    title="更新记录: {{ day.logCount }}条"
                    (click)="navigateToChangelog(day.date)"
                  >📋{{ day.logCount }}</button>
                }
                @if (day.taskCount > 0) {
                  <button
                    type="button"
                    class="indicator-btn"
                    title="运维任务: {{ day.taskCount }}条"
                    (click)="navigateToMaintenance(day.date)"
                  >✅{{ day.taskCount }}</button>
                }
              </div>
            }
          </div>
        }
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
          const t = r.publicationTime ?? r.publication_time ?? '';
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
