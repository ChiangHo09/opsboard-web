import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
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
 * 公共垂直时间线组件（连续轨道 + 实心状态圆点）+ 内置分页器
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
    <div class="timeline-shell" (pointermove)="onPointerMove($event)" (pointerleave)="onPointerLeave()">
      <div class="timeline" #scroller (scroll)="onScroll()">
        <div class="timeline-inner" #content>
          @for (group of viewGroups(); track group.label) {
            <section class="timeline-group">
              @if (group.label) {
                <h3 class="group-label">
                  <span>{{ group.label }}</span>
                  <span class="group-rule" aria-hidden="true"></span>
                </h3>
              }
              <ol class="timeline-items">
                @for (item of group.items; track $index) {
                  <!-- 点击处理留在 li：内部 button 的原生 click 冒泡到这里，键盘与鼠标都只触发一次 -->
                  <li class="timeline-item" (click)="onItemSelect(item)">
                    <span class="node" [class]="nodeClass(item)" aria-hidden="true"></span>
                    <button type="button" class="item-trigger">
                      <span class="item-content">
                        <span class="item-title" [title]="item.title">{{ item.title }}</span>
                        @if (item.description) {
                          <span class="item-description" [title]="item.description">{{ item.description }}</span>
                        }
                      </span>
                      <span class="item-aside">
                        @if (item.meta) {
                          <span class="item-meta" [class]="metaClass(item)">{{ item.meta.text }}</span>
                        }
                        @if (item.time) {
                          <span class="item-time">{{ item.time }}</span>
                        }
                        <cds-icon class="item-chevron" shape="angle" direction="right" size="12" aria-hidden="true"></cds-icon>
                      </span>
                    </button>
                  </li>
                }
              </ol>
            </section>
          }
        </div>
      </div>
      <!-- 自绘浮层滚动条：各平台统一（原生滚动条已隐藏），仅悬停右侧区域或滚动时显示 -->
      <div class="scrollbar-rail" [class.visible]="scrollbarVisible()" aria-hidden="true">
        <div
          class="scrollbar-thumb"
          [style.height.px]="thumbHeight()"
          [style.transform]="'translateY(' + thumbOffset() + 'px)'"
          (pointerdown)="onThumbPointerDown($event)"
        ></div>
      </div>
    </div>
    @if (enablePagination()) {
      <!-- 分页 footer：复用 Clarity datagrid footer 结构与样式，覆盖为无背景、仅保留顶部分割线 -->
      <nav class="datagrid-footer" aria-label="时间线分页">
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
      </nav>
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
      /* 滚动视口 + 自绘滚动条的定位容器 */
      .timeline-shell {
        position: relative;
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
      }
      .timeline {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        /* 顶部不留内边距：sticky 组头贴住滚动视口上沿，避免内容从组头上方透出 */
        padding: 0 0 var(--app-spacing-2, 0.5rem);
        /* 隐藏原生滚动条（Firefox / 旧 Edge / WebKit 三条规则），统一改用组件自绘滚动条 */
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .timeline::-webkit-scrollbar {
        width: 0;
        height: 0;
      }
      /* 浮层滚动条：默认透明，悬停右侧区域、滚动中或拖动时淡入。
         z-index 必须高于日期组头（sticky + z-index: 2），否则日期行整条底色会压在浮层上，
         滚动条在每一条日期行位置都被截断 */
      .scrollbar-rail {
        position: absolute;
        top: 2px;
        right: 2px;
        bottom: 2px;
        z-index: 3;
        width: 0.5rem;
        border-radius: 999px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.16s ease;
      }
      .scrollbar-rail.visible {
        opacity: 1;
      }
      .scrollbar-thumb {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        border-radius: 999px;
        background: var(--cds-global-color-gray-400, #9a9a9a);
        cursor: default;
      }
      /* 仅在滚动条可见时接管指针事件，避免透明条挡住滚动区域内的条目点击 */
      .scrollbar-rail.visible .scrollbar-thumb {
        pointer-events: auto;
      }
      .scrollbar-thumb:hover {
        background: var(--cds-global-color-gray-600, #565656);
      }
      .timeline-group + .timeline-group {
        margin-top: var(--app-spacing-1, 0.25rem);
      }
      /* 日期组头：粘性分隔行，左侧与条目标题列对齐，右侧细线延伸到容器边缘。
         选择器带上 .timeline 前缀以压过 Clarity 全局 h3:not([cds-text]) 排版规则 */
      .timeline .group-label {
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        margin: 0;
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem) var(--app-spacing-1, 0.25rem);
        /* 与页面底色一致：滚动时直接遮盖下方内容，不出现白色横条 */
        background: var(--cds-alias-object-app-background, #fafafa);
        font-family: var(--app-font-sans);
        font-size: var(--app-p2-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.4;
        letter-spacing: 0.01em;
        color: var(--cds-global-color-gray-700, #313131);
      }
      .group-rule {
        flex: 1;
        height: 1px;
        background: var(--cds-global-color-gray-200, #cccccc);
      }
      .timeline-items {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      /* 条目：左节点 / 中内容 / 右元信息 */
      .timeline-item {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: var(--app-spacing-3, 0.75rem);
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
        border-radius: var(--cds-alias-object-border-radius-100, 4px);
        cursor: pointer;
        transition: background-color 0.12s ease;
      }
      /* 连接线拆成上下两段，且都画在条目自身盒内（伪元素绘制在本元素背景之上）：
         上半段 = 顶边 → 节点中心（第 1 条不画），下半段 = 节点中心 → 底边（末条不画）。
         这样条目 hover 时的整行底色不会盖住上一条延伸过来的线段 */
      .timeline-item::before,
      .timeline-item::after {
        content: '';
        position: absolute;
        left: calc(var(--app-spacing-3, 0.75rem) + 0.3125rem - 0.5px);
        width: 1px;
        background: var(--clr-timeline-line-color);
      }
      .timeline-item:not(:first-child)::before {
        top: 0;
        height: 1.125rem;
      }
      .timeline-item:not(:last-child)::after {
        top: 1.125rem;
        bottom: 0;
      }
      .timeline-item:hover,
      .timeline-item:has(.item-trigger:focus-visible) {
        background: var(--cds-alias-object-interaction-background-hover, var(--cds-global-color-gray-100, #f0f0f0));
      }
      .timeline-item:has(.item-trigger:focus-visible) {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: var(--cds-alias-object-interaction-outline-offset, 1px);
      }
      /* 节点：实心小圆点压在轨道线上，hover 时以同色光晕强调 */
      .node {
        position: relative;
        z-index: 1;
        flex: 0 0 auto;
        box-sizing: border-box;
        width: 0.625rem;
        height: 0.625rem;
        margin-top: 0.3125rem;
        border-radius: 50%;
        background: var(--node-color, var(--app-brand-color));
        transition: box-shadow 0.12s ease;
      }
      .timeline-item:hover .node,
      .timeline-item:has(.item-trigger:focus-visible) .node {
        box-shadow: 0 0 0 0.25rem color-mix(in srgb, var(--node-color) 18%, transparent);
      }
      /* status 模式：圆点颜色跟随状态；accent 模式回落品牌色 */
      .node.status-success {
        --node-color: var(--clr-timeline-success-step-color, #266900);
      }
      .node.status-warning {
        --node-color: var(--cds-alias-status-warning-shade, #8a6d00);
      }
      .node.status-danger {
        --node-color: var(--clr-timeline-error-step-color, #a11800);
      }
      .node.status-info {
        --node-color: var(--cds-alias-status-info-shade, #283593);
      }
      .node.status-default {
        --node-color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      /* 条目按钮：铺满内容区，承载键盘焦点与可访问名称 */
      .item-trigger {
        display: flex;
        flex: 1;
        align-items: flex-start;
        gap: var(--app-spacing-2, 0.5rem);
        min-width: 0;
        padding: 0;
        border: 0;
        background: transparent;
        font: inherit;
        color: inherit;
        text-align: left;
        cursor: pointer;
      }
      .item-trigger:focus {
        outline: none;
      }
      .item-content {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
        min-width: 0;
      }
      .item-title {
        font-size: var(--app-p1-font-size, 0.8125rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        line-height: 1.25rem;
        color: var(--cds-global-color-gray-800, #1a1a1a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .item-description {
        font-size: var(--app-p2-font-size, 0.75rem);
        line-height: 1.45;
        color: var(--cds-global-color-gray-600, #565656);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .item-aside {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        height: 1.25rem;
      }
      .item-time {
        font-family: var(--app-font-mono);
        font-size: var(--app-p3-font-size, 0.6875rem);
        font-variant-numeric: tabular-nums;
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      /* 状态标签：Clarity .label 语义色样式（非交互），chip-* 保留为业务语义标记 */
      .item-meta {
        min-height: 1.125rem;
        margin: 0;
        padding: 0 var(--app-spacing-2, 0.5rem);
        border-radius: 999px;
        /* 状态文字为中文，必须用项目 sans 字体（mono 不含中文字形，会回退到系统宋体） */
        font-family: var(--app-font-sans);
        font-size: var(--app-p3-font-size, 0.6875rem);
        letter-spacing: normal;
      }
      /* 主题色标签：沿用 Clarity label 结构，配色取项目品牌色 */
      .item-meta.label-brand {
        color: var(--app-brand-color);
        border-color: var(--app-brand-color);
      }
      .item-chevron {
        color: var(--cds-global-color-gray-400, #9a9a9a);
        opacity: 0;
        transform: translateX(-2px);
        transition: opacity 0.12s ease, transform 0.12s ease;
      }
      .timeline-item:hover .item-chevron,
      .timeline-item:has(.item-trigger:focus-visible) .item-chevron {
        opacity: 1;
        transform: translateX(0);
      }
      /* 内置分页 footer：复用 Clarity datagrid footer 结构与字体，
         覆盖为无背景、仅保留顶部分割线，内容整体靠右 */
      .datagrid-footer {
        flex-shrink: 0;
        margin-top: var(--app-spacing-1, 0.25rem);
        padding: 0 var(--app-spacing-3, 0.75rem);
        background-color: transparent;
        border: none;
        border-top: 1px solid var(--clr-table-footer-border-top-color, var(--cds-global-color-gray-200, #cccccc));
        border-radius: 0;
        justify-content: flex-end;
      }
      .datagrid-footer .pagination {
        justify-content: flex-end;
        gap: var(--app-spacing-3, 0.75rem);
        padding: 0;
      }
      .datagrid-footer .pagination-size {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: var(--clr-base-gap-m);
      }
      .datagrid-footer .pagination-size label {
        margin: 0;
        color: var(--cds-global-color-gray-600, #565656);
      }
      .pagination-list-persistent {
        display: inline-flex;
        align-items: center;
        vertical-align: middle;
      }
      .pagination-list-persistent button:focus-visible {
        outline: var(--cds-alias-object-interaction-outline, 2px solid var(--app-brand-color, #1d73a6));
        outline-offset: var(--cds-alias-object-interaction-outline-offset, 1px);
      }
      .pagination-current-page {
        margin: 0 var(--clr-base-gap-xs, 0.25rem);
        font-size: var(--app-p3-font-size, 0.6875rem);
        font-variant-numeric: tabular-nums;
        color: var(--cds-global-color-gray-600, #565656);
        display: inline-flex;
        align-items: center;
        gap: 0.15rem;
      }
      @media (prefers-reduced-motion: reduce) {
        .timeline-item,
        .node,
        .item-chevron {
          transition: none;
        }
        .timeline-item:hover .item-chevron,
        .timeline-item:has(.item-trigger:focus-visible) .item-chevron {
          transform: none;
        }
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

  /* ── 自绘浮层滚动条：原生滚动条已隐藏，各平台与浏览器表现一致 ── */
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly contentEl = viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly destroyRef = inject(DestroyRef);

  /** 由 scroll 事件与 ResizeObserver 同步的尺寸快照 */
  private readonly trackHeight = signal(0);
  private readonly contentHeight = signal(0);
  private readonly scrollTop = signal(0);

  private readonly hoverRail = signal(false);
  private readonly scrolling = signal(false);
  private readonly dragging = signal(false);
  private scrollIdleTimer: ReturnType<typeof setTimeout> | null = null;

  readonly scrollable = computed(() => this.contentHeight() > this.trackHeight() + 1);
  /** 仅在悬停右侧滚动条区域、滚动中或拖动滑杆时显示 */
  readonly scrollbarVisible = computed(
    () => this.scrollable() && (this.hoverRail() || this.scrolling() || this.dragging())
  );
  /** 滑杆高度按可视比例缩放，最矮 1.5rem 保证可抓取 */
  readonly thumbHeight = computed(() => {
    const track = this.trackHeight();
    if (!this.scrollable() || track <= 0) return 0;
    return Math.max(24, Math.round((track / this.contentHeight()) * track));
  });
  readonly thumbOffset = computed(() => {
    const travel = this.trackHeight() - this.thumbHeight();
    const maxScroll = this.contentHeight() - this.trackHeight();
    if (travel <= 0 || maxScroll <= 0) return 0;
    return Math.round((this.scrollTop() / maxScroll) * travel);
  });

  constructor() {
    afterNextRender(() => {
      this.measure();
      // jsdom 等无 ResizeObserver 的环境直接跳过监听，仅保留 scroll 驱动
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.scroller().nativeElement);
      observer.observe(this.contentEl().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    this.destroyRef.onDestroy(() => this.clearScrollIdleTimer());
  }

  onScroll(): void {
    this.measure();
    this.scrolling.set(true);
    this.clearScrollIdleTimer();
    this.scrollIdleTimer = setTimeout(() => this.scrolling.set(false), 700);
  }

  /** 指针进入右侧 14px 视为指向滚动条区域（触摸不参与） */
  onPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    const rect = this.scroller().nativeElement.getBoundingClientRect();
    this.hoverRail.set(event.clientX >= rect.right - 14);
  }

  onPointerLeave(): void {
    this.hoverRail.set(false);
  }

  onThumbPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    const el = this.scroller().nativeElement;
    const startY = event.clientY;
    const startScroll = el.scrollTop;
    const travel = this.trackHeight() - this.thumbHeight();
    const maxScroll = this.contentHeight() - this.trackHeight();
    this.dragging.set(true);
    this.scrolling.set(true);

    const onMove = (moveEvent: PointerEvent): void => {
      if (travel <= 0 || maxScroll <= 0) return;
      el.scrollTop = startScroll + ((moveEvent.clientY - startY) / travel) * maxScroll;
    };
    const onUp = (): void => {
      this.dragging.set(false);
      this.scrolling.set(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  private measure(): void {
    const el = this.scroller().nativeElement;
    this.trackHeight.set(el.clientHeight);
    this.contentHeight.set(el.scrollHeight);
    this.scrollTop.set(el.scrollTop);
  }

  private clearScrollIdleTimer(): void {
    if (this.scrollIdleTimer === null) return;
    clearTimeout(this.scrollIdleTimer);
    this.scrollIdleTimer = null;
  }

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

  /** 状态标签类：chip-* 保留业务语义，label-* 提供 Clarity 官方标签配色 */
  metaClass(item: TimelineItem): string {
    const chip = item.meta?.class ?? '';
    const color = chip.includes('brand')
      ? 'brand'
      : chip.includes('success')
        ? 'success'
        : chip.includes('warning')
          ? 'warning'
          : chip.includes('danger')
            ? 'danger'
            : chip.includes('info')
              ? 'info'
              : 'gray';
    return `${chip} label label-${color}`.trim();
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
