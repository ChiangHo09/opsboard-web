import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClarityModule } from '@clr/angular';

/**
 * 确认对话框组件
 * 封装 ClrModal，提供标准的确认/取消交互
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [ClarityModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-modal [(clrModalOpen)]="isOpen" [clrModalClosable]="true">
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
        padding: var(--clr-spacing-4, 1rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .error {
        background: var(--clr-color-danger-100, #e627000d);
        border-left: 3px solid var(--clr-color-danger-600, #e62700);
      }
      .warning {
        background: var(--clr-color-warning-100, #edcb000d);
        border-left: 3px solid var(--clr-color-warning-600, #edcb00);
      }
      .info {
        background: var(--clr-color-info-100, #5674ff0d);
        border-left: 3px solid var(--clr-color-info-600, #5674ff);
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

  readonly confirmClick = output<void>();
  readonly cancelClick = output<void>();

  get isOpen(): boolean {
    return this.open();
  }

  set isOpen(value: boolean) {
    if (!value) {
      this.cancelClick.emit();
    }
  }

  onConfirm(): void {
    this.confirmClick.emit();
    this.isOpen = false;
  }

  onCancel(): void {
    this.cancelClick.emit();
    this.isOpen = false;
  }
}