import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { ClrIcon } from '@clr/angular';
import { DashboardActivity } from './dashboard-api.service';
import { AppTimelineComponent, TimelineGroup, TimelineItem, TimelineItemStatus } from '../../shared/components/timeline/timeline.component';
import { NoDataMessageComponent } from '../../shared/components/no-data-message.component';

const PAGE_SIZE_OPTIONS = [15, 25, 50] as const;

@Component({
  selector: 'app-recent-activities',
  standalone: true,
  imports: [ClrIcon, AppTimelineComponent, NoDataMessageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // DatePipe 在 computed 中注入调用（非模板），需显式声明 provider
  providers: [DatePipe],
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
      /* 时间线内容区：纵向滚动，分页 footer 固定底部 */
      .timeline-wrapper {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
      }
      .pagination-footer {
        flex-shrink: 0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
        border-top: 1px solid var(--cds-global-color-gray-200, #d9d9d9);
        font-size: var(--app-p2-font-size, 0.75rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .footer-left {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-3, 0.75rem);
        min-width: 0;
      }
      .page-size-label {
        display: inline-flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        white-space: nowrap;
      }
      .page-size-select {
        font-size: var(--app-p2-font-size, 0.75rem);
        color: var(--cds-global-color-gray-700, #313131);
        border: 1px solid var(--cds-global-color-gray-300, #b3b3b3);
        border-radius: var(--cds-alias-object-border-radius-100, 4px);
        padding: 2px var(--app-spacing-1, 0.25rem);
        background: var(--cds-global-color-white, #ffffff);
      }
      /* 分页按钮组：与数据网格（DataTableComponent）分页器表现保持一致 */
      .pagination-list-persistent {
        display: inline-flex;
        align-items: center;
        vertical-align: middle;
      }
      .pagination-current-page {
        margin: 0 var(--clr-base-gap-xs, 0.25rem);
        font-size: var(--clr-base-typography-font-size-default, 0.65rem);
        color: var(--cds-global-color-gray-700, #555555);
        display: inline-flex;
        align-items: center;
        gap: 0.15rem;
      }
    `
  ],
  template: `
    <div class="activities-container">
      @if (activities().length === 0) {
        <app-no-data-message message="暂无最近活动" />
      } @else {
        <div class="timeline-wrapper">
          <app-timeline [groups]="groups()" colorMode="status" (itemSelect)="onTimelineItemSelect($event)" />
        </div>
        <div class="pagination-footer">
          <div class="footer-left">
            <label class="page-size-label">
              每页条数
              <select class="page-size-select" [value]="pageSize()" (change)="onPageSizeChange($event)">
                @for (size of pageSizeOptions; track size) {
                  <option [value]="size">{{ size }}</option>
                }
              </select>
            </label>
            <span>{{ rangeStart() }} - {{ rangeEnd() }} 共 {{ total() }} 条</span>
          </div>
          <div class="pagination-list pagination-list-persistent">
            <button
              type="button"
              class="pagination-first"
              [disabled]="safePage() <= 1"
              (click)="goToPage(1)"
              aria-label="首页"
            >
              <span class="clr-sr-only">首页</span>
              <cds-icon shape="step-forward-2" direction="down"></cds-icon>
            </button>
            <button
              type="button"
              class="pagination-previous"
              [disabled]="safePage() <= 1"
              (click)="goToPage(safePage() - 1)"
              aria-label="上一页"
            >
              <span class="clr-sr-only">上一页</span>
              <cds-icon shape="angle" direction="left"></cds-icon>
            </button>
            <div class="pagination-current-page">
              <span>{{ safePage() }}</span> / <span>{{ lastPage() }}</span>
            </div>
            <button
              type="button"
              class="pagination-next"
              [disabled]="safePage() >= lastPage()"
              (click)="goToPage(safePage() + 1)"
              aria-label="下一页"
            >
              <span class="clr-sr-only">下一页</span>
              <cds-icon shape="angle" direction="right"></cds-icon>
            </button>
            <button
              type="button"
              class="pagination-last"
              [disabled]="safePage() >= lastPage()"
              (click)="goToPage(lastPage())"
              aria-label="末页"
            >
              <span class="clr-sr-only">末页</span>
              <cds-icon shape="step-forward-2" direction="up"></cds-icon>
            </button>
          </div>
        </div>
      }
    </div>
  `
})
export class RecentActivitiesComponent {
  readonly activities = input.required<DashboardActivity[]>();

  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly pageSize = signal<number>(15);
  readonly currentPage = signal<number>(1);

  readonly total = computed(() => this.activities().length);
  readonly lastPage = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  /** 数据缩减时兜底钳制，避免当前页越界 */
  readonly safePage = computed(() => Math.min(this.currentPage(), this.lastPage()));
  readonly rangeStart = computed(() => (this.total() === 0 ? 0 : (this.safePage() - 1) * this.pageSize() + 1));
  readonly rangeEnd = computed(() => Math.min(this.safePage() * this.pageSize(), this.total()));

  /** 分页后的条目再按日期分组，供时间线渲染 */
  readonly groups = computed<TimelineGroup[]>(() => {
    const groups: TimelineGroup[] = [];
    const index = new Map<string, TimelineItem[]>();
    for (const activity of this.pagedActivities()) {
      const date = new Date(activity.updateTime.replace(/-/g, '/'));
      const dateLabel = this.datePipe.transform(date, 'yyyy/MM/dd') ?? activity.updateTime;
      let items = index.get(dateLabel);
      if (!items) {
        items = [];
        index.set(dateLabel, items);
        groups.push({ label: dateLabel, items });
      }
      items.push({
        status: this.statusKind(activity.status),
        title: activity.customerName,
        description: activity.updateContent,
        meta: { text: activity.status, class: this.chipClass(activity.status) },
        data: activity
      });
    }
    return groups;
  });

  private readonly pagedActivities = computed<DashboardActivity[]>(() => {
    const page = this.safePage();
    const size = this.pageSize();
    return this.activities().slice((page - 1) * size, page * size);
  });

  private readonly router = inject(Router);
  private readonly datePipe = inject(DatePipe);

  onPageSizeChange(event: Event): void {
    const size = Number((event.target as HTMLSelectElement).value);
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    // 切换页容量回第 1 页
    this.currentPage.set(1);
  }

  goToPage(target: number): void {
    this.currentPage.set(Math.min(Math.max(target, 1), this.lastPage()));
  }

  /** 状态 → 语义色，时间线圆点与状态 chip 共用同一套映射 */
  statusKind(status: string): TimelineItemStatus {
    if (status === '完成') return 'success';
    if (status === '挂起') return 'warning';
    return 'default';
  }

  chipClass(status: string): string {
    return `chip-${this.statusKind(status)}`;
  }

  onTimelineItemSelect(item: TimelineItem): void {
    const activity = item.data as DashboardActivity | undefined;
    if (activity) {
      this.onActivityClick(activity);
    }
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
