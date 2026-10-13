import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { ClrModalModule } from '@clr/angular/modal';
import { AuthService } from '../../core/auth/auth.service';
import type { UserDetailContentComponent } from '../../features/settings/tabs/user-detail-content.component';
import { UserRow } from '../../features/settings/user-api.service';

interface DetailInstanceShape {
  headerTitle?: () => string;
  isEditing: () => boolean;
  isNew: () => boolean;
  canEdit: () => boolean;
  saving: () => boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onCloseRequest: () => void;
}

@Component({
  selector: 'app-self-password-dialog',
  standalone: true,
  imports: [ClrModalModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .edit-tag {
        margin-left: 8px;
        font-size: 12px;
        background: var(--cds-alias-status-info-shade, #007cbb);
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        vertical-align: middle;
      }
      /* 详情弹窗：高度随内容自适应（覆盖全局 .detail-modal-body 的固定 65vh），内容不足时不出现内部滚动条 */
      :host ::ng-deep .detail-modal-body {
        height: auto;
        max-height: 80vh;
        overflow-y: auto !important;
      }
      :host ::ng-deep .detail-modal-body app-user-detail-content,
      :host ::ng-deep .detail-modal-body .detail-content {
        flex: 0 0 auto;
        overflow-y: visible;
      }
    `,
  ],
  template: `
    @if (open()) {
      <clr-modal
        [clrModalOpen]="open()"
        [clrModalSize]="'md'"
        [clrModalClosable]="true"
        [clrModalPreventClose]="true"
        (clrModalAlternateClose)="onModalClose()"
      >
        <h3 class="modal-title">
          {{ detailInstance()?.headerTitle?.() || '个人设置' }}
          @if (detailInstance()?.isEditing?.() && !detailInstance()?.isNew?.()) {
            <span class="edit-tag">编辑中</span>
          }
        </h3>
        <div class="modal-body detail-modal-body">
          <ng-container #detailContainer></ng-container>
        </div>
        <div class="modal-footer">
          @if (detailInstance()?.isEditing?.()) {
            <button type="button" class="btn btn-outline" (click)="detailInstance()!.onCancel()">放弃修改</button>
            <button type="button" class="btn btn-primary"
                    [disabled]="detailInstance()?.saving?.()"
                    (click)="detailInstance()!.onSave()">
              {{ detailInstance()?.saving?.() ? '保存中...' : '保存' }}
            </button>
          } @else if (detailInstance()?.canEdit?.()) {
            <button type="button" class="btn btn-primary" (click)="detailInstance()!.onEdit()">编辑</button>
          }
        </div>
      </clr-modal>
    }
  `,
})
export class SelfPasswordDialogComponent {
  readonly open = input.required<boolean>();
  readonly closed = output<void>();

  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });
  readonly detailInstance = signal<DetailInstanceShape | null>(null);

  private detailRef?: ComponentRef<UserDetailContentComponent>;

  constructor() {
    effect(async () => {
      if (!this.open()) return;
      const container = this.detailContainer();
      if (!container) return;
      if (this.detailRef) return;

      const { UserDetailContentComponent } = await import(
        '../../features/settings/tabs/user-detail-content.component'
      );
      if (!this.open()) return;
      if (this.detailRef) return;

      const selfRow = this.buildSelfRow();
      this.detailRef = container.createComponent(UserDetailContentComponent);
      this.detailRef.setInput('item', selfRow);
      this.detailInstance.set(this.detailRef.instance);
      this.detailRef.instance.saved.subscribe(() => {
        void this.auth.loadCurrentUser().subscribe();
        this.closeDialog();
      });
      this.detailRef.instance.closed.subscribe(() => this.closeDialog());
    });

    this.destroyRef.onDestroy(() => this.destroyDetail());
  }

  onModalClose(): void {
    const inst = this.detailInstance();
    if (inst?.onCloseRequest) {
      inst.onCloseRequest();
    } else {
      this.closeDialog();
    }
  }

  private closeDialog(): void {
    this.destroyDetail();
    this.closed.emit();
  }

  private destroyDetail(): void {
    this.detailRef?.destroy();
    this.detailRef = undefined;
    this.detailInstance.set(null);
  }

  private buildSelfRow(): UserRow {
    const u = this.auth.user();
    return {
      userId: '',
      username: u?.username ?? '',
      nickname: u?.nickname ?? '',
      role: u?.role ?? '',
      version: u?.version ?? 0,
      createdAt: u?.createdAt ?? '',
      updatedAt: u?.updatedAt ?? '',
    };
  }
}
