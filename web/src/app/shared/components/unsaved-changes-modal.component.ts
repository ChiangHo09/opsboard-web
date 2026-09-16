import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ClrModalModule } from '@clr/angular/modal';

/**
 * 未保存更改确认弹窗。
 * 所有可编辑详情页复用此组件，统一「未保存的更改」确认交互。
 */
@Component({
  selector: 'app-unsaved-changes-modal',
  standalone: true,
  imports: [ClrModalModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-modal
      [clrModalOpen]="open()"
      [clrModalClosable]="false"
      (clrModalOpenChange)="openChange.emit($event)"
    >
      <h3 class="modal-title">未保存的更改</h3>
      <div class="modal-body">当前有未保存的更改，确定要放弃吗？</div>
      <div class="modal-footer">
        <button
          type="button"
          class="btn btn-outline"
          (click)="continueEditing.emit()"
        >
          继续编辑
        </button>
        <button
          type="button"
          class="btn btn-primary"
          (click)="discard.emit()"
        >
          放弃
        </button>
      </div>
    </clr-modal>
  `,
})
export class UnsavedChangesModalComponent {
  readonly open = input.required<boolean>();
  readonly openChange = output<boolean>();
  readonly continueEditing = output<void>();
  readonly discard = output<void>();
}
