import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * 通用占位页：t01 供 12 条路由挂载导航验证；t04~t08 以真实页面组件替换路由指向
 */
@Component({
  selector: 'app-placeholder-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="placeholder">
      <h1>{{ title() }}</h1>
      <p>页面迁移中（见 migr/ 任务计划）</p>
    </section>
  `,
  styles: [
    `
      .placeholder {
        padding: var(--app-spacing-7, 2rem);
      }
    `
  ]
})
export class PlaceholderPageComponent {
  readonly title = input.required<string>();
}
