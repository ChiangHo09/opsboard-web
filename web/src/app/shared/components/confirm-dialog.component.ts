import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrModalModule } from '@clr/angular';

/**
 * @deprecated 详情页确认对话框已由原生 Clarity modal 的 modal-title + modal-footer 统一管理，
 * 该组件不再被任何详情页使用，保留待后续清理。
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [ClrModalModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-modal [clrModalOpen]="open()" [clrModalClosable]="true" (clrModalOpenChange)="onModalOpenChange($event)">
      <h3 class="modal-title">{{ title() }}</h3>
      <div class="modal-body">
        <div class="content" [class]="severity()">{{ content() }}</div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" (click)="onCancel()">{{ cancelText() }}</button>
        <button type="button" class="btn" [class]="confirmColor()" (click)="onConfirm()">{{ confirmText() }}</button>
      </div>
    </clr-modal>
  `,
  styles: [
    `
      .content {
        padding: var(--app-spacing-4, 1rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .error {
        background: var(--cds-alias-status-danger-tint, #e627000d);
        border-left: 3px solid var(--cds-alias-status-danger, #e62700);
      }
      .warning {
        background: var(--cds-alias-status-warning-tint, #edcb000d);
        border-left: 3px solid var(--cds-alias-status-warning, #edcb00);
      }
      .info {
        background: var(--cds-alias-status-info-tint, #5674ff0d);
        border-left: 3px solid var(--cds-alias-status-info, #5674ff);
      }
    `
  ]
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('确认操作');
  readonly content = input('');
  readonly confirmText = input('确认');
  readonly cancelText = input('取消');
  readonly severity = input<'error' | 'warning' | 'info'>('warning');
  readonly confirmColor = input('btn-danger');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  onModalOpenChange(value: boolean): void {
    if (!value) {
      this.cancelled.emit();
    }
  }

  onConfirm(): void {
    this.confirmed.emit();
  }

  onCancel(): void {
    this.cancelled.emit();
  }
}