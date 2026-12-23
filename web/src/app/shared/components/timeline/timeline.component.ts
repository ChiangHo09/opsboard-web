import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** 条目状态语义（status 模式下圆点颜色与状态标签一致） */
export type TimelineItemStatus = 'success' | 'warning' | 'danger' | 'info' | 'default';

/** 圆点着色模式：status = 与状态标签颜色一致；accent = 项目主题色 */
export type TimelineColorMode = 'status' | 'accent';

/**
 * 时间线条目数据模型
 * status：状态语义，colorMode 为 status 时决定圆点颜色
 * time：可选时间文字，时间精度不足（仅日期）或无需展示时省略
 * meta：右侧状态 chip（class 沿用组件内置 chip-success/chip-warning/chip-default 配色）
 * data：原始业务数据，随 itemSelect 事件透传给使用方
 */
export interface TimelineItem {
  status?: TimelineItemStatus;
  time?: string;
  title: string;
  description?: string;
  meta?: { text: string; class?: string };
  data?: unknown;
}

/** 时间线分组（如按日期分组），按传入顺序渲染 */
export interface TimelineGroup {
  label: string;
  items: TimelineItem[];
}

/**
 * 公共垂直时间线组件（GitHub 提交列表风格）
 * 展示型组件：按组渲染日期标签 + 实心圆节点 + 条目内容，条目点击通过 itemSelect 输出发出。
 */
@Component({
  selector: 'app-timeline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="timeline">
      @for (group of groups(); track group.label) {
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
  `,
  styles: [
    `
      :host {
        display: block;
        font-family: var(--app-font-sans);
      }
      .timeline {
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
      }
      /* 日期组头：与条目内容列左对齐（圆点列 0.5rem + 0.625rem + 间距 0.75rem） */
      .group-label {
        margin: 0;
        padding: var(--app-spacing-2, 0.5rem) 0 var(--app-spacing-2, 0.5rem) 1.875rem;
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
      .timeline-item {
        position: relative;
        display: flex;
        gap: var(--app-spacing-3, 0.75rem);
        padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-2, 0.5rem) 0.625rem 0;
        border-radius: var(--cds-alias-object-border-radius-100, 4px);
        cursor: pointer;
      }
      /* 相邻条目间的连续轨道连线（对齐圆点中心 x = 0.5rem + 0.3125rem） */
      .timeline-item::before {
        content: '';
        position: absolute;
        left: calc(var(--app-spacing-2, 0.5rem) + 0.3125rem - 1px);
        top: 0;
        bottom: 0;
        width: 2px;
        background: var(--cds-global-color-gray-200, #d9d9d9);
      }
      /* 首条目轨道始于圆点中心；末条目轨道止于圆点中心 */
      .timeline-item:first-child::before {
        top: 0.875rem;
      }
      .timeline-item:last-child::before {
        bottom: auto;
        height: 0.875rem;
      }
      /* 组内仅一条时不需要轨道 */
      .timeline-item:first-child:last-child::before {
        display: none;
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
    `
  ]
})
export class AppTimelineComponent {
  readonly groups = input.required<TimelineGroup[]>();

  /** 圆点着色模式：status = 跟随条目状态标签颜色；accent = 项目主题色（默认） */
  readonly colorMode = input<TimelineColorMode>('accent');

  readonly itemSelect = output<TimelineItem>();

  nodeClass(item: TimelineItem): string {
    return this.colorMode() === 'status' ? `status-${item.status ?? 'default'}` : '';
  }

  onItemSelect(item: TimelineItem): void {
    this.itemSelect.emit(item);
  }
}
