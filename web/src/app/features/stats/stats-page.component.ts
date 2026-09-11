import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * 统计信息页（t08）——与 react-web 源实现一致：纯占位。
 * 后续若需图表功能（t08 任务文档提及但 React 端未实现），作为独立需求迭代。
 */
@Component({
  selector: 'app-stats-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-content">
      <h2 class="page-title">统计信息 (Stats)</h2>
      <p class="page-desc">这里实现一些快速统计的内容，比如列表展示服务器磁盘空间、内存、操作系统</p>
    </section>
  `,
  styles: [
    `
      .page-content {
        padding: var(--app-spacing-7);
      }
      .page-title {
        margin: 0 0 var(--app-spacing-4) 0;
        font-size: var(--app-h5-font-size, 1.25rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-800);
      }
      .page-desc {
        color: var(--cds-global-color-gray-600);
        font-size: var(--app-p3-font-size, 0.875rem);
      }
    `
  ]
})
export class StatsPageComponent {}
