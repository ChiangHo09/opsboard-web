import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIcon, ClrSpinnerModule } from '@clr/angular';

/**
 * @deprecated 详情页标题栏已由 Clarity modal 的 modal-title + modal-footer 统一管理，
 * 该组件不再被任何 DetailContent 使用，保留待后续清理。
 */
@Component({
  selector: 'app-detail-header',
  standalone: true,
  imports: [ClrIcon, ClrSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="detail-header">
      <div class="header-left">
        <button type="button" class="btn btn-icon" aria-label="关闭详情" (click)="closeClick.emit()">
          <cds-icon shape="close" size="20"></cds-icon>
        </button>
        <h3 class="header-title">{{ title() }}</h3>
        @if (isSaving()) {
          <clr-spinner clrSmall></clr-spinner>
        }
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-outline" aria-label="取消" (click)="closeClick.emit()">取消</button>
        @if (readOnly()) {
          <button type="button" class="btn btn-primary" aria-label="编辑" (click)="editClick.emit()">编辑</button>
        } @else {
          <button
            type="button"
            class="btn btn-primary"
            aria-label="保存"
            [disabled]="isSaving()"
            (click)="saveClick.emit()"
          >
            {{ isSaving() ? '保存中...' : '保存' }}
          </button>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .detail-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
        background: var(--cds-global-color-gray-50, #fafafa);
      }
      .header-left {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .header-title {
        margin: 0;
        font-size: var(--app-h4-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .header-actions {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
      }
    `,
  ],
})
export class DetailHeaderComponent {
  readonly title = input('');
  readonly isSaving = input(false);
  readonly readOnly = input(false);

  readonly closeClick = output<void>();
  readonly saveClick = output<void>();
  readonly editClick = output<void>();
}
