import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import { Router } from "@angular/router";
import { HttpClient, HttpContext } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { ClrIcon } from '@clr/angular';
import { ENVIRONMENT } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api';
import { SKIP_TOKEN_REFRESH } from '../../core/http/api-error';

interface DayCount {
  date: string;
  count: number;
}

interface StatsResponseData {
  data?: DayCount[];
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
  imports: [DecimalPipe, ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }
      /* 与右侧时间线一致的扁平区块：无卡片外框和填充，直接落在页面底色上 */
      .calendar-panel {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
      }
      .calendar-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-3, 0.75rem) var(--app-spacing-1, 0.25rem);
        flex-shrink: 0;
      }
      .calendar-heading {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        min-width: 0;
      }
      /* 前缀 .calendar-panel 以压过 Clarity 全局 h3:not([cds-text]) 排版规则 */
      .calendar-panel .calendar-title {
        margin: 0;
        font-family: var(--app-font-sans);
        font-size: var(--app-p1-font-size, 0.8125rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.3;
        color: var(--cds-global-color-gray-800, #1a1a1a);
      }
      /* 标题后的细分隔线：沿用时间线日期组头「文字 + 细线」的排版语言；
         flex-basis 取 0，避免基础宽度把右侧按钮组挤到第二行 */
      .calendar-rule {
        flex: 1 1 0;
        height: 1px;
        min-width: 1rem;
        background: var(--cds-global-color-gray-200, #cccccc);
      }
      .calendar-legend {
        display: flex;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .legend-dot {
        width: 0.3125rem;
        height: 0.3125rem;
        border-radius: 50%;
        background: var(--app-brand-color, #1d73a6);
      }
      .legend-dot.task {
        border-radius: 1px;
        background: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .calendar-actions {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-1, 0.25rem);
        margin-left: auto;
        flex-shrink: 0;
      }
      /* 导航图标按钮：28px 命中区、4px 圆角，hover 仅铺浅底，不与右侧时间线争抢视觉重量 */
      .nav-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.75rem;
        height: 1.75rem;
        padding: 0;
        border: none;
        border-radius: var(--cds-alias-object-border-radius-100, 0.25rem);
        background: transparent;
        color: var(--cds-global-color-gray-700, #313131);
        cursor: pointer;
        transition: background-color 0.12s ease, color 0.12s ease;
      }
      .nav-btn:hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
        color: var(--cds-global-color-gray-800, #1a1a1a);
      }
      /* 今天：描边小按钮，与纯图标按钮区分成可点击的「动作」 */
      .today-btn {
        height: 1.75rem;
        padding: 0 var(--app-spacing-2, 0.5rem);
        border: 1px solid var(--cds-alias-object-border-color, #cccccc);
        border-radius: var(--cds-alias-object-border-radius-100, 0.25rem);
        background: transparent;
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        color: var(--cds-global-color-gray-700, #313131);
        cursor: pointer;
        transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
      }
      .today-btn:hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
        border-color: var(--cds-global-color-gray-400, #9a9a9a);
        color: var(--cds-global-color-gray-800, #1a1a1a);
      }
      .month-picker-root {
        position: relative;
        display: inline-flex;
      }
      .month-trigger {
        height: 1.75rem;
        padding: 0 var(--app-spacing-2, 0.5rem);
        border: 1px solid transparent;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: transparent;
        color: var(--cds-global-color-gray-800, #1a1a1a);
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.4;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 0.12s ease;
      }
      .month-trigger:hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
      }
      .month-trigger:focus-visible,
      .nav-btn:focus-visible,
      .today-btn:focus-visible {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: var(--cds-alias-object-interaction-outline-offset, 1px);
      }
      .month-picker {
        position: absolute;
        top: calc(100% + 4px);
        left: 50%;
        z-index: 1000;
        width: 13rem;
        padding: var(--app-spacing-2, 0.5rem);
        background: var(--cds-alias-object-container-background, #ffffff);
        border: 1px solid var(--cds-alias-object-border-color, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        box-shadow: 0 4px 12px var(--clr-popover-box-shadow-color, rgba(140, 140, 140, 0.25));
        transform: translateX(-50%);
      }
      .picker-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: var(--app-spacing-2, 0.5rem);
      }
      .picker-year {
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        color: var(--cds-global-color-gray-800, #1a1a1a);
      }
      .picker-arrow {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.5rem;
        height: 1.5rem;
        padding: 0;
        border: none;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: transparent;
        color: var(--cds-global-color-gray-700, #313131);
        cursor: pointer;
      }
      .picker-arrow:hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
      }
      .picker-arrow:focus-visible,
      .picker-month:focus-visible {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: var(--cds-alias-object-interaction-outline-offset, 1px);
      }
      .picker-months {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 2px;
      }
      .picker-month {
        height: 1.75rem;
        border: 1px solid transparent;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: transparent;
        color: var(--cds-global-color-gray-700, #313131);
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        cursor: pointer;
      }
      .picker-month:hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
      }
      .picker-month.selected {
        background: color-mix(in srgb, var(--app-brand-color) 12%, transparent);
        border-color: color-mix(in srgb, var(--app-brand-color) 35%, transparent);
        color: var(--app-brand-color, #1d73a6);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .calendar-grid-wrapper {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
        padding: 0 var(--app-spacing-3, 0.75rem) var(--app-spacing-1, 0.25rem);
      }
      .weekday-row {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 0;
        margin-bottom: 2px;
      }
      .weekday-cell {
        padding-bottom: 4px;
        text-align: center;
        font-size: var(--app-p3-font-size, 0.6875rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .weekday-cell.weekend {
        color: var(--cds-global-color-gray-700, #313131);
      }
      .days-grid {
        display: grid;
        flex: 1;
        grid-template-columns: repeat(7, 1fr);
        gap: 0;
        min-height: 0;
      }
      /* 完整细线网格：每格右/下描边拼成整月表格，把高格的留白读成「日历格」而不是空白；
         最后一列不描右边线、最后一行不描下边线，保证日历四周无外框；
         上下内边距做成「上小下大」，让日号在格内略微上移 */
      .day-cell {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 2.75rem;
        padding: 4px 2px 10px;
        border-right: 1px solid var(--cds-global-color-gray-100, #f0f0f0);
        border-bottom: 1px solid var(--cds-global-color-gray-100, #f0f0f0);
        transition: background-color 0.12s ease;
      }
      .day-cell:nth-child(7n) {
        border-right: 0;
      }
      .day-cell:nth-last-child(-n + 7) {
        border-bottom: 0;
      }
      .day-cell:not(.other-month):hover {
        background: var(--cds-alias-object-interaction-background-hover, #f0f0f0);
      }
      .day-number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-width: 1.5rem;
        height: 1.5rem;
        font-size: var(--app-p0-font-size, 0.875rem);
        font-variant-numeric: tabular-nums;
        color: var(--cds-global-color-gray-800, #1a1a1a);
      }
      /* 今日：顶栏色 token 的 70% 混合色，深浅足够区分又不压过整个日历；
         日号反白，事件胶囊改为浅色底 + 顶栏色文字，保证在中等深度底上仍可读 */
      .day-cell.today {
        background: color-mix(in srgb, var(--clr-header-bg-color) 70%, transparent);
      }
      .day-cell.today:hover {
        background: color-mix(in srgb, var(--clr-header-bg-color) 80%, transparent);
      }
      .day-cell.today .day-number {
        color: var(--cds-global-color-gray-0, #ffffff);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .day-cell.today .event-marker,
      .day-cell.today .event-marker.log {
        background: color-mix(in srgb, var(--cds-global-color-gray-0, #ffffff) 90%, transparent);
        color: var(--clr-header-bg-color);
      }
      .day-cell.today .event-marker:hover {
        background: var(--cds-global-color-gray-0, #ffffff);
      }
      .day-cell.today .event-marker .event-dot {
        background: var(--clr-header-bg-color);
      }
      /* 无任务日期与有任务日期共用同一字号与位置：日号始终居中于格子 */
      .day-events {
        position: absolute;
        left: 0;
        right: 0;
        bottom: var(--app-spacing-2, 0.5rem);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 2px;
      }
      /* 事件标记：圆点 + 数量，浅色药丸底让有数据的日期在网格里更有分量 */
      .event-marker {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        height: 1.125rem;
        min-width: 1.375rem;
        padding: 0 0.25rem;
        border: none;
        border-radius: 999px;
        background: var(--cds-global-color-gray-100, #f0f0f0);
        font-family: var(--app-font-sans);
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-600, #565656);
        cursor: pointer;
        transition: background-color 0.12s ease;
      }
      /* 更新记录用品牌色系药丸，与图例圆点呼应 */
      .event-marker.log {
        background: color-mix(in srgb, var(--app-brand-color) 12%, transparent);
        color: var(--app-brand-color, #1d73a6);
      }
      .event-marker.log:hover {
        background: color-mix(in srgb, var(--app-brand-color) 22%, transparent);
      }
      .event-marker.task:hover {
        background: var(--cds-global-color-gray-200, #cccccc);
      }
      .event-marker:focus-visible {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: 1px;
      }
      .event-dot {
        width: 0.3125rem;
        height: 0.3125rem;
        border-radius: 50%;
        background: var(--app-brand-color, #1d73a6);
      }
      .event-marker.task .event-dot {
        border-radius: 1px;
        background: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .event-count {
        font-variant-numeric: tabular-nums;
      }
    `
  ],
  template: `
    <div class="calendar-panel">
      <div class="calendar-header">
        <div class="calendar-heading">
          <h3 class="calendar-title">活动日历</h3>
          <div class="calendar-legend">
            <span class="legend-item"><span class="legend-dot"></span>更新记录</span>
            <span class="legend-item"><span class="legend-dot task"></span>运维任务</span>
          </div>
        </div>
        <span class="calendar-rule" aria-hidden="true"></span>
        <div class="calendar-actions">
          <button type="button" class="nav-btn" aria-label="上个月" (click)="prevMonth()">
            <cds-icon shape="angle" direction="left" size="14"></cds-icon>
          </button>
          <div class="month-picker-root">
            <button
              type="button"
              class="month-trigger"
              aria-haspopup="dialog"
              [attr.aria-expanded]="monthPanelOpen()"
              (click)="toggleMonthPicker()"
            >
              {{ year() }}年 {{ month() + 1 | number:'2.0' }}月
            </button>
            @if (monthPanelOpen()) {
              <div class="month-picker" role="dialog" aria-label="选择月份">
                <div class="picker-header">
                  <button type="button" class="picker-arrow" aria-label="上一年" (click)="shiftPickerYear(-1)">
                    <cds-icon shape="angle" direction="left" size="12"></cds-icon>
                  </button>
                  <span class="picker-year">{{ pickerYear() }}年</span>
                  <button type="button" class="picker-arrow" aria-label="下一年" (click)="shiftPickerYear(1)">
                    <cds-icon shape="angle" direction="right" size="12"></cds-icon>
                  </button>
                </div>
                <div class="picker-months">
                  @for (m of months; track m.value) {
                    <button
                      type="button"
                      class="picker-month"
                      [class.selected]="isSelectedMonth(m.value)"
                      [attr.aria-pressed]="isSelectedMonth(m.value)"
                      (click)="selectMonth(m.value)"
                    >
                      {{ m.label }}
                    </button>
                  }
                </div>
              </div>
            }
          </div>
          <button type="button" class="nav-btn" aria-label="下个月" (click)="nextMonth()">
            <cds-icon shape="angle" direction="right" size="14"></cds-icon>
          </button>
          <button type="button" class="today-btn" (click)="goToToday()">今天</button>
        </div>
      </div>

      <div class="calendar-grid-wrapper">
        <div class="weekday-row">
          @for (day of weekdays; track day; let i = $index) {
            <div class="weekday-cell" [class.weekend]="i === 0 || i === 6">{{ day }}</div>
          }
        </div>
        <div class="days-grid" [style.grid-template-rows]="gridRows()">
          @for (day of days(); track day.date.toISOString()) {
            <div
              class="day-cell"
              [class.other-month]="!day.isCurrentMonth"
              [class.today]="day.isToday"
            >
              @if (day.isCurrentMonth) {
                <span class="day-number">{{ day.dayOfMonth }}</span>
                <!-- 事件标记绝对定位贴格底，日号无论有无任务都居中于格子 -->
                @if (day.taskCount > 0 || day.logCount > 0) {
                  <div class="day-events">
                    @if (day.logCount > 0) {
                      <button
                        type="button"
                        class="event-marker log"
                        [attr.title]="'更新记录: ' + day.logCount + '条'"
                        [attr.aria-label]="day.dayOfMonth + ' 日更新记录 ' + day.logCount + ' 条'"
                        (click)="navigateToChangelog(day.date); $event.stopPropagation()"
                      >
                        <span class="event-dot" aria-hidden="true"></span>
                        <span class="event-count">{{ day.logCount }}</span>
                      </button>
                    }
                    @if (day.taskCount > 0) {
                      <button
                        type="button"
                        class="event-marker task"
                        [attr.title]="'运维任务: ' + day.taskCount + '条'"
                        [attr.aria-label]="day.dayOfMonth + ' 日运维任务 ' + day.taskCount + ' 条'"
                        (click)="navigateToMaintenance(day.date); $event.stopPropagation()"
                      >
                        <span class="event-dot" aria-hidden="true"></span>
                        <span class="event-count">{{ day.taskCount }}</span>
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
  readonly months = Array.from({ length: 12 }, (_, i) => ({ value: i, label: `${i + 1}月` }));

  readonly year = signal(new Date().getFullYear());
  readonly month = signal(new Date().getMonth());
  readonly days = signal<CalendarDay[]>([]);
  /** 按实际周数渲染行，避免 5 周月份底部多出一整行空格 */
  readonly gridRows = computed(() => `repeat(${Math.max(5, this.days().length / 7)}, minmax(2.75rem, 1fr))`);
  readonly monthPanelOpen = signal(false);
  readonly pickerYear = signal(new Date().getFullYear());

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

  toggleMonthPicker(): void {
    const opening = !this.monthPanelOpen();
    if (opening) {
      this.pickerYear.set(this.year());
    }
    this.monthPanelOpen.set(opening);
  }

  shiftPickerYear(delta: number): void {
    this.pickerYear.update((y) => y + delta);
  }

  selectMonth(value: number): void {
    this.monthPanelOpen.set(false);
    if (this.pickerYear() === this.year() && value === this.month()) {
      return;
    }
    this.year.set(this.pickerYear());
    this.month.set(value);
    this.buildCalendar();
    this.fetchMonthData();
  }

  isSelectedMonth(value: number): boolean {
    return this.pickerYear() === this.year() && value === this.month();
  }

  goToToday(): void {
    const d = new Date();
    this.year.set(d.getFullYear());
    this.month.set(d.getMonth());
    this.buildCalendar();
    this.fetchMonthData();
  }

  navigateToChangelog(date: Date): void {
    const day = this.formatDate(date);
    void this.router.navigate(['/app/changelog'], { queryParams: { startTime: day, endTime: day } });
  }

  navigateToMaintenance(date: Date): void {
    const day = this.formatDate(date);
    void this.router.navigate(['/app/maintenance'], { queryParams: { startTime: day, endTime: day } });
  }

  private buildCalendar(): void {
    const today = new Date();
    const todayStr = this.formatDate(today);
    const firstDay = new Date(this.year(), this.month(), 1);
    const startDay = firstDay.getDay();

    const result: CalendarDay[] = [];
    const start = new Date(firstDay);
    start.setDate(start.getDate() - startDay);

    const daysInMonth = new Date(this.year(), this.month() + 1, 0).getDate();
    const totalCells = Math.ceil((startDay + daysInMonth) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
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

    const fillMap = (map: Map<string, number>): ((res: ApiResponse<StatsResponseData>) => void) => {
      return (res) => {
        (res.data?.data ?? []).forEach((item) => {
          if (item.date) {
            map.set(item.date, item.count);
          }
        });
        onDone();
      };
    };

    const taskObs = this.http
      .get<ApiResponse<StatsResponseData>>(
        `${this.baseUrl}/maintenance/stats`,
        { params: { startTime, endTime }, context: ctx }
      );
    const logObs = this.http
      .get<ApiResponse<StatsResponseData>>(
        `${this.baseUrl}/changelogs/stats`,
        { params: { startTime, endTime }, context: ctx }
      );

    this.taskSub = taskObs.subscribe({
      next: fillMap(this.taskMap),
      error: () => onDone()
    });

    this.logSub = logObs.subscribe({
      next: fillMap(this.logMap),
      error: () => onDone()
    });

    this.destroyRef.onDestroy(() => {
      this.taskSub?.unsubscribe();
      this.logSub?.unsubscribe();
      this.taskSub = null;
      this.logSub = null;
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.monthPanelOpen()) {
      return;
    }
    const target = event.target as HTMLElement;
    if (!target.closest('.month-picker-root')) {
      this.monthPanelOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.monthPanelOpen()) {
      this.monthPanelOpen.set(false);
    }
  }

  private formatDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
