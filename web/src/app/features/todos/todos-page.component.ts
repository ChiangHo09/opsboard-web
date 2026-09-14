import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * 待办事项模块（仅占位）
 */
@Component({
  selector: 'app-todos-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-content">
      <h2 class="page-title">待办事项</h2>
      <p class="page-desc">待办事项功能开发中...</p>
    </section>
  `,
  styles: [
    `
      .page-content {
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
export class TodosPageComponent {}
