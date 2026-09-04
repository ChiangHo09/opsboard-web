import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * 实验性功能页（t08）——与 react-web 源实现一致：纯占位。
 * 后续若需具体实验功能（t08 任务文档提及但 React 端未实现），作为独立需求迭代。
 */
@Component({
  selector: 'app-labs-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-content">
      <h2 class="page-title">实验性功能 (Labs)</h2>
      <p class="page-desc">这里实现一些不常用的功能，比如自定义内容的工单</p>
    </section>
  `,
  styles: [
    `
      .page-content {
        padding: var(--clr-spacing-7);
      }
      .page-title {
        margin: 0 0 var(--clr-spacing-4) 0;
        font-size: var(--clr-h5-font-size, 1.25rem);
        font-weight: var(--clr-h5-font-weight, 500);
        color: var(--clr-color-neutral-800);
      }
      .page-desc {
        color: var(--clr-color-neutral-600);
        font-size: var(--clr-p3-font-size, 0.875rem);
      }
    `
  ]
})
export class LabsPageComponent {}
