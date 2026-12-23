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
      /* 分页 footer 复用 Clarity .datagrid-footer 结构与字体；
         覆盖为无背景无边框、内容整体靠右（.pagination-size 不再占满左侧）。
         Clarity 的 space-between 对唯一子元素 .pagination 等同 flex-start，
         必须显式改 flex-end 才能靠右 */
      .datagrid-footer {
        background-color: transparent;
        border: none;
        justify-content: flex-end;
      }
      .datagrid-footer .pagination-size {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: var(--clr-base-gap-m);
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
        <!-- 分页 footer：复用 Clarity datagrid footer 结构与样式，与 DataTableComponent 保持一致 -->
        <div class="datagrid-footer">
          <div class="pagination">
            <div class="pagination-size">
              <label for="recent-activities-page-size">每页行数</label>
              <div class="clr-select-wrapper">
                <select
                  id="recent-activities-page-size"
                  class="clr-page-size-select"
                  [value]="pageSize()"
                  (change)="onPageSizeChange($event)"
                >
                  @for (size of pageSizeOptions; track size) {
                    <option [value]="size">{{ size }}</option>
                  }
                </select>
              </div>
            </div>
            <div class="pagination-description">{{ rangeStart() }} - {{ rangeEnd() }} 共 {{ total() }} 条</div>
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
