import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ClrIcon } from '@clr/angular';

/** 条目状态语义（status 模式下圆点颜色与状态标签一致） */
export type TimelineItemStatus = 'success' | 'warning' | 'danger' | 'info' | 'default';

/** 圆点着色模式：status = 与状态标签颜色一致；accent = 项目主题色 */
export type TimelineColorMode = 'status' | 'accent';

/** 分页模式：client = 全量数据组件内切片；server = 使用方加载当前页，翻页发事件 */
export type TimelinePaginationMode = 'client' | 'server';

/**
 * 时间线条目数据模型
 * group：分组标签（如按日期 yyyy/MM/dd 分组），按首次出现顺序渲染组
 * status：状态语义，colorMode 为 status 时决定圆点颜色
 * time：可选时间文字，时间精度不足（仅日期）或无需展示时省略
 * meta：右侧状态 chip（class 沿用组件内置 chip-success/chip-warning/chip-default 配色）
 * data：原始业务数据，随 itemSelect 事件透传给使用方
 */
export interface TimelineItem {
  group?: string;
  status?: TimelineItemStatus;
  time?: string;
  title: string;
  description?: string;
  meta?: { text: string; class?: string };
  data?: unknown;
}

interface TimelineGroup {
  label: string;
  items: TimelineItem[];
}

/**
 * 公共垂直时间线组件（GitHub 提交列表风格）+ 内置分页器
 * 数据流：使用方传入扁平 items（按预期顺序），组件负责按 group 分组渲染。
 * 分页：enablePagination 开启后渲染 Clarity datagrid footer 风格的分页器——
 *   client 模式组件内部切片消化翻页；server 模式只发 pageChange/pageSizeChange 事件，
 *   页码与页容量由使用方通过 page/pageSize 输入回传。
 */
@Component({
  selector: 'app-timeline',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="timeline">
      @for (group of viewGroups(); track group.label) {
        <section class="timeline-group">
          <h3 class="group-label">{{ group.label }}</h3>
          <ol class="timeline-items">
            @for (item of group.items; track $index) {
              <li
                class="timeline-item"
                role="button"
                tabindex="0"
                (click)="onItemSelect(item)"
                (keydown.enter)="onItemSelect(item)"
              >
                <span class="node" [class]="nodeClass(item)"></span>
                <div class="content">
                  <div class="content-header">
                    <span class="item-title" [title]="item.title">{{ item.title }}</span>
                    @if (item.meta) {
                      <span class="item-meta" [class]="item.meta.class">{{ item.meta.text }}</span>
                    }
                    @if (item.time) {
                      <span class="item-time">{{ item.time }}</span>
                    }
                  </div>
                  @if (item.description) {
                    <div class="item-description" [title]="item.description">{{ item.description }}</div>
                  }
                </div>
              </li>
            }
          </ol>
        </section>
      }
    </div>
    @if (enablePagination()) {
      <!-- 分页 footer：复用 Clarity datagrid footer 结构与样式，覆盖为无背景无边框、整体靠右 -->
      <div class="datagrid-footer">
        <div class="pagination">
          <div class="pagination-size">
            <label for="app-timeline-page-size">每页行数</label>
            <div class="clr-select-wrapper">
              <select
                id="app-timeline-page-size"
                class="clr-page-size-select"
                [value]="activePageSize()"
                (change)="onPageSizeSelect($event)"
              >
                @for (size of pageSizeOptions(); track size) {
                  <option [value]="size">{{ size }}</option>
                }
              </select>
            </div>
          </div>
          <div class="pagination-description">{{ rangeStart() }} - {{ rangeEnd() }} 共 {{ totalItems() }} 条</div>
          <div class="pagination-list pagination-list-persistent">
            <button
              type="button"
              class="pagination-first"
              [disabled]="activePage() <= 1"
              (click)="goToPage(1)"
              aria-label="首页"
            >
              <span class="clr-sr-only">首页</span>
              <cds-icon shape="step-forward-2" direction="down"></cds-icon>
            </button>
            <button
              type="button"
              class="pagination-previous"
              [disabled]="activePage() <= 1"
              (click)="goToPage(activePage() - 1)"
              aria-label="上一页"
            >
              <span class="clr-sr-only">上一页</span>
              <cds-icon shape="angle" direction="left"></cds-icon>
            </button>
            <div class="pagination-current-page">
              <span>{{ activePage() }}</span> / <span>{{ lastPage() }}</span>
            </div>
            <button
              type="button"
              class="pagination-next"
              [disabled]="activePage() >= lastPage()"
              (click)="goToPage(activePage() + 1)"
              aria-label="下一页"
            >
              <span class="clr-sr-only">下一页</span>
              <cds-icon shape="angle" direction="right"></cds-icon>
            </button>
            <button
              type="button"
              class="pagination-last"
              [disabled]="activePage() >= lastPage()"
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
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
        font-family: var(--app-font-sans);
      }
      .timeline {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
      }
      /* 日期组头：与条目内容列左对齐（圆点列 0.5rem + 0.625rem + 间距 0.75rem）；
         padding-bottom 收紧以缩小日期与组内首个条目的间隙，组间间隙由条目 padding-bottom + 组头 padding-top 保持不变 */
      .group-label {
        margin: 0;
        padding: var(--app-spacing-2, 0.5rem) 0 0 1.875rem;
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        color: var(--cds-global-color-gray-800, #313131);
      }
      .timeline-items {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      /* 实心圆点独立展示，条目之间不画连接线 */
      .timeline-item {
        display: flex;
        gap: var(--app-spacing-3, 0.75rem);
        padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-2, 0.5rem) 0.625rem 0;
        border-radius: var(--cds-alias-object-border-radius-100, 4px);
        cursor: pointer;
      }
      .timeline-item:hover,
      .timeline-item:focus-visible {
        background: var(--cds-global-color-gray-100, #f2f2f2);
        outline: none;
      }
      /* 实心圆节点：默认 accent 模式用项目主题色 */
      .node {
        position: relative;
        z-index: 1;
        flex-shrink: 0;
        width: 0.625rem;
        height: 0.625rem;
        margin: 0.3125rem 0 0 0.5rem;
        border-radius: 50%;
        background: var(--app-brand-color, #1d73a6);
      }
      /* status 模式：圆点颜色与状态标签保持一致 */
      .node.status-success {
        background: var(--cds-alias-status-success-shade, #266900);
      }
      .node.status-warning {
        background: var(--cds-alias-status-warning-shade, #8a6d00);
      }
      .node.status-danger {
        background: var(--cds-alias-status-danger-shade, #a11800);
      }
      .node.status-info {
        background: var(--cds-alias-status-info-shade, #003e70);
      }
      .node.status-default {
        background: var(--cds-global-color-gray-600, #565656);
      }
      .content {
        flex: 1;
        min-width: 0;
      }
      .content-header {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        min-width: 0;
      }
      .item-time {
        flex-shrink: 0;
        font-family: var(--app-font-mono);
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .item-title {
        flex: 1;
        min-width: 0;
        font-family: var(--app-font-sans);
        font-size: var(--app-p1-font-size, 0.8125rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-900, #1b1b1b);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .item-description {
        margin-top: 2px;
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* 右侧状态 chip（配色沿用原 recent-activities 的 success/warning/default） */
      .item-meta {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        height: 20px;
        padding: 0 var(--app-spacing-2, 0.5rem);
        border-radius: 10px;
        /* 状态文字为中文，必须用项目 sans 字体（mono 不含中文字形，会回退到系统宋体） */
        font-family: var(--app-font-sans);
        font-size: var(--app-p3-font-size, 0.6875rem);
        white-space: nowrap;
      }
      .item-meta.chip-success {
        background: var(--cds-alias-status-success-tint, #2669000d);
        color: var(--cds-alias-status-success-shade, #266900);
      }
      .item-meta.chip-warning {
        background: var(--cds-alias-status-warning-tint, #edcb000d);
        color: var(--cds-alias-status-warning-shade, #8a6d00);
      }
      .item-meta.chip-default {
        background: var(--cds-global-color-gray-200, #d9d9d9);
        color: var(--cds-global-color-gray-600, #565656);
      }
      /* 内置分页 footer：复用 Clarity .datagrid-footer 结构与字体；
         覆盖为无背景无边框、内容整体靠右。
         Clarity 的 space-between 对唯一子元素 .pagination 等同 flex-start，
         必须显式改 flex-end 才能靠右 */
      .datagrid-footer {
        flex-shrink: 0;
        /* 分割线上方留白，与时间线内容拉开一点距离 */
        margin-top: var(--app-spacing-1, 0.25rem);
        background-color: transparent;
        border: none;
        /* 分割线：分隔时间线内容区与分页器（沿用 Clarity footer 分隔线色） */
        border-top: 1px solid var(--clr-table-footer-border-top-color, var(--cds-global-color-gray-200, #d9d9d9));
        justify-content: flex-end;
      }
      .datagrid-footer .pagination-size {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: var(--clr-base-gap-m);
      }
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
  ]
})
export class AppTimelineComponent {
  /** 扁平条目（按预期顺序），组件按 group 标签分组渲染 */
  readonly items = input.required<TimelineItem[]>();

  /** 圆点着色模式：status = 跟随条目状态标签颜色；accent = 项目主题色（默认） */
  readonly colorMode = input<TimelineColorMode>('accent');

  /** 是否渲染内置分页器 */
  readonly enablePagination = input(false);

  /** 分页模式：client（默认）= 组件内切片；server = 使用方按事件加载当前页 */
  readonly paginationMode = input<TimelinePaginationMode>('client');

  /** server 模式当前页（由使用方回传，受控） */
  readonly page = input(1);

  /** server 模式页容量（由使用方回传，受控） */
  readonly pageSize = input(15);

  /** server 模式总条数；client 模式不传，自动取 items 长度 */
  readonly total = input<number | null>(null);

  readonly pageSizeOptions = input<readonly number[]>([15, 25, 50]);

  readonly itemSelect = output<TimelineItem>();

  /** server 模式翻页/换页容量事件（client 模式组件内消化，不发事件） */
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  /** client 模式内部页码/页容量状态 */
  private readonly internalPage = signal(1);
  private readonly internalPageSize = signal(15);

  readonly totalItems = computed(() => this.total() ?? this.items().length);
  readonly activePageSize = computed(() => (this.paginationMode() === 'server' ? this.pageSize() : this.internalPageSize()));
  readonly lastPage = computed(() => Math.max(1, Math.ceil(this.totalItems() / this.activePageSize())));
  /** 数据缩减时兜底钳制，避免当前页越界显示 */
  readonly activePage = computed(() => {
    const raw = this.paginationMode() === 'server' ? this.page() : this.internalPage();
    return Math.min(Math.max(raw, 1), this.lastPage());
  });
  readonly rangeStart = computed(() => (this.totalItems() === 0 ? 0 : (this.activePage() - 1) * this.activePageSize() + 1));
  readonly rangeEnd = computed(() => Math.min(this.activePage() * this.activePageSize(), this.totalItems()));

  /** server 模式当前页由使用方给全量当前页条目；client 模式切片后再分组 */
  readonly viewGroups = computed<TimelineGroup[]>(() => {
    const list = this.items();
    const paged = this.enablePagination() && this.paginationMode() === 'client'
      ? list.slice((this.activePage() - 1) * this.activePageSize(), this.activePage() * this.activePageSize())
      : list;
    const groups: TimelineGroup[] = [];
    const index = new Map<string, TimelineItem[]>();
    for (const item of paged) {
      const label = item.group ?? '';
      let bucket = index.get(label);
      if (!bucket) {
        bucket = [];
        index.set(label, bucket);
        groups.push({ label, items: bucket });
      }
      bucket.push(item);
    }
    return groups;
  });

  nodeClass(item: TimelineItem): string {
    return this.colorMode() === 'status' ? `status-${item.status ?? 'default'}` : '';
  }

  onItemSelect(item: TimelineItem): void {
    this.itemSelect.emit(item);
  }

  goToPage(target: number): void {
    const clamped = Math.min(Math.max(target, 1), this.lastPage());
    if (clamped === this.activePage()) return;
    if (this.paginationMode() === 'server') {
      this.pageChange.emit(clamped);
    } else {
      this.internalPage.set(clamped);
    }
  }

  onPageSizeSelect(event: Event): void {
    const size = Number((event.target as HTMLSelectElement).value);
    if (size === this.activePageSize()) return;
    if (this.paginationMode() === 'server') {
      this.pageSizeChange.emit(size);
    } else {
      this.internalPageSize.set(size);
      this.internalPage.set(1);
    }
  }
}
