import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIcon } from '@clr/angular';

@Component({
  selector: 'app-search-filter-bar',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (activeCount() > 0) {
      <div class="search-filter-bar">
        <div class="filter-content">
          <cds-icon shape="filter" size="16" class="filter-icon"></cds-icon>
          <span class="filter-text">{{ message() }}（{{ activeCount() }} 项条件）</span>
        </div>
        <button type="button" class="btn btn-sm btn-link filter-clear-btn" (click)="clearAll.emit()">
          <cds-icon shape="close" size="14"></cds-icon>
          清除筛选
        </button>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        flex-shrink: 0;
      }
      .search-filter-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-4, 1rem);
        min-height: 32px;
        background: var(--app-color-action-100, #0072a30a);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .filter-content {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .filter-icon {
        color: var(--app-color-action-700, #005983);
      }
      .filter-text {
        font-size: var(--app-p3-font-size);
        color: var(--cds-global-color-gray-700, #313131);
      }
      .filter-clear-btn {
        display: inline-flex;
        align-items: center;
        gap: var(--app-spacing-1, 0.25rem);
        font-size: var(--app-p3-font-size);
        color: var(--app-color-action-700, #005983);
      }
    `,
  ],
})
export class SearchFilterBarComponent {
  readonly activeCount = input<number>(0);
  readonly message = input<string>('当前正在查看筛选后的结果');

  readonly clearAll = output<void>();
}
