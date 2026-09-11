import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ClrIcon } from '@clr/angular';

@Component({
  selector: 'app-jump-filter-bar',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hasFilters()) {
      <div class="filter-bar">
        <div class="filter-content">
          <cds-icon shape="filter" size="16" class="filter-icon"></cds-icon>
          <span class="filter-text">{{ displayText() }}</span>
          <div class="filter-chips">
            @if (jumpId()) {
              <span class="filter-chip">
                {{ jumpIdLabel() }}: {{ jumpId() }}
                <button type="button" class="chip-close" (click)="onClearJumpId()">
                  <cds-icon shape="close" size="10"></cds-icon>
                </button>
              </span>
            }
            @if (dateRange()) {
              <span class="filter-chip">
                {{ dateRangeLabel() }}
                <button type="button" class="chip-close" (click)="onClearDateRange()">
                  <cds-icon shape="close" size="10"></cds-icon>
                </button>
              </span>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .filter-bar {
        display: flex;
        align-items: center;
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-4, 1rem);
        background: var(--app-color-action-100, #0072a30a);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .filter-content {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        flex-wrap: wrap;
      }
      .filter-icon {
        color: var(--app-color-action-700, #005983);
      }
      .filter-text {
        font-size: var(--app-p2-font-size);
        color: var(--cds-global-color-gray-700, #313131);
      }
      .filter-chips {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
        flex-wrap: wrap;
      }
      .filter-chip {
        display: inline-flex;
        align-items: center;
        gap: var(--app-spacing-1, 0.25rem);
        padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-2, 0.5rem);
        background: var(--app-color-action-100, #0072a314);
        border: 1px solid var(--app-color-action-700, #005983);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        font-size: var(--app-p3-font-size);
        color: var(--app-color-action-700, #004c6e);
        font-weight: var(--cds-alias-typography-font-weight-medium);
      }
      .chip-close {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        padding: 0;
        background: none;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        color: var(--app-color-action-700, #005983);
        transition: background-color 0.15s ease;
      }
      .chip-close:hover {
        background: var(--app-color-action-100, #0072a30a);
      }
    `,
  ],
})
export class JumpFilterBarComponent {
  readonly jumpId = input<string>();
  readonly dateRange = input<{ start: string; end: string }>();
  readonly jumpIdLabel = input('记录 ID');
  readonly dateRangeLabel = input('日期筛选');
  readonly messagePrefix = input('当前正在查看特定关联的记录');

  readonly clearJumpId = output<void>();
  readonly clearDateRange = output<void>();
  readonly clearAll = output<void>();

  readonly hasFilters = computed(() => {
    return !!this.jumpId() || !!this.dateRange();
  });

  readonly displayText = computed(() => {
    const jid = this.jumpId();
    const dr = this.dateRange();

    if (jid) {
      return this.messagePrefix();
    }

    if (dr) {
      const { start, end } = dr;
      return `当前正在查看 ${start}${start === end ? '' : ` 至 ${end}`} 的记录`;
    }

    return '';
  });

  onClearJumpId(): void {
    this.clearJumpId.emit();
    if (!this.dateRange()) {
      this.clearAll.emit();
    }
  }

  onClearDateRange(): void {
    this.clearDateRange.emit();
    if (!this.jumpId()) {
      this.clearAll.emit();
    }
  }
}
