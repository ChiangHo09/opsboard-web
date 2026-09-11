import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrFormsModule } from '@clr/angular/forms';
import { DetailHeaderComponent } from '../../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { UserApiService, UserRow } from '../user-api.service';
import { PermissionApiService, RoleRow } from '../permission-api.service';
import { AuthService } from '../../../core/auth/auth.service';

const LEGACY_ROLE_MAP: Record<string, string> = {
  ADMIN: 'ROLE_ADMIN',
  USER: 'ROLE_USER',
};

const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,30}$/;

function normalizeRoleCode(code: string): string {
  return LEGACY_ROLE_MAP[code] ?? code;
}

@Component({
  selector: 'app-user-detail-content',
  standalone: true,
  imports: [
    FormsModule,
    ClrInputModule,
    ClrSelectModule,
    ClrFormsModule,
    DetailHeaderComponent,
    ConfirmDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .detail-content {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding: 1rem;
      }
      .form-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem;
      }
      .full-width {
        grid-column: 1 / -1;
      }
      .field-readonly {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 0.5rem 0;
      }
      .field-label {
        font-size: var(--app-p2-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .field-value {
        font-size: var(--app-p0-font-size);
        white-space: pre-wrap;
      }
      .error-text {
        color: var(--cds-alias-status-danger, #e62700);
        font-size: var(--app-p2-font-size);
        margin-top: 0.25rem;
      }
      .button-row {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        padding-top: 1rem;
        border-top: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
    `,
  ],
  template: `
    <div class="detail-content">
      @if (isEditing()) {
        <app-detail-header
          [title]="headerTitle()"
          [isSaving]="saving()"
          (closeClick)="onCancel()"
          (saveClick)="onSave()"
        ></app-detail-header>
      } @else {
        <app-detail-header
          [title]="headerTitle()"
          [readOnly]="headerReadOnly()"
          (closeClick)="onCancel()"
          (editClick)="onEdit()"
        ></app-detail-header>
      }

      @if (!isEditing()) {
        <div class="form-grid">
          <div class="field-readonly">
            <span class="field-label">UUID</span>
            <span class="field-value">{{ item()?.uuid || '-' }}</span>
          </div>
          <div class="field-readonly">
            <span class="field-label">登录账号</span>
            <span class="field-value">{{ item()?.username || '-' }}</span>
          </div>
          <div class="field-readonly">
            <span class="field-label">显示名称</span>
            <span class="field-value">{{ item()?.nickname || '-' }}</span>
          </div>
          <div class="field-readonly">
            <span class="field-label">角色权限</span>
            <span class="field-value">{{ roleName() || '-' }}</span>
          </div>
        </div>
      } @else {
        <div class="form-grid">
          <div class="field-readonly">
            <span class="field-label">UUID</span>
            <span class="field-value">{{ item()?.uuid || '-' }}</span>
          </div>

          @if (isMe()) {
            <div class="field-readonly">
              <span class="field-label">登录账号</span>
              <span class="field-value">{{ item()?.username || '-' }}</span>
            </div>
          } @else {
            <clr-input-container>
              <label>登录账号 <span class="required">*</span></label>
              <input
                clrInput
                type="text"
                [value]="username()"
                (input)="onUsernameInput($event)"
                [readonly]="!isNew()"
                placeholder="请输入登录账号"
              />
            </clr-input-container>
          }

          <clr-input-container>
            <label>显示名称 <span class="required">*</span></label>
            <input
              clrInput
              type="text"
              [value]="nickname()"
              (input)="onNicknameInput($event)"
              placeholder="请输入显示名称"
            />
          </clr-input-container>

          <clr-select-container>
            <label>角色权限 <span class="required">*</span></label>
            <select
              clrSelect
              [value]="roleCode()"
              (change)="onRoleCodeChange($event)"
              [disabled]="isMe()"
            >
              <option value="">请选择角色</option>
              @for (role of roles(); track role.roleId) {
                <option [value]="role.code" [disabled]="isRoleDisabled(role)">
                  {{ role.name }}{{ isRoleDisabled(role) ? '（已停用）' : '' }}
                </option>
              }
            </select>
          </clr-select-container>

          @if (isNew()) {
            <clr-input-container>
              <label>密码</label>
              <input
                clrInput
                type="password"
                [value]="password()"
                (input)="onPasswordInput($event)"
                placeholder="8-30位，至少含大小写字母、数字、特殊字符中的三种"
              />
            </clr-input-container>

            <clr-input-container>
              <label>确认密码</label>
              <input
                clrInput
                type="password"
                [value]="confirmPassword()"
                (input)="onConfirmPasswordInput($event)"
                placeholder="请再次输入密码"
              />
            </clr-input-container>
          }

          @if (isMe()) {
            <clr-input-container>
              <label>原密码</label>
              <input
                clrInput
                type="password"
                [value]="oldPassword()"
                (input)="onOldPasswordInput($event)"
                placeholder="修改密码时需输入原密码"
              />
            </clr-input-container>

            <clr-input-container>
              <label>新密码</label>
              <input
                clrInput
                type="password"
                [value]="password()"
                (input)="onPasswordInput($event)"
                placeholder="8-30位，至少含大小写字母、数字、特殊字符中的三种"
              />
            </clr-input-container>

            <clr-input-container>
              <label>确认新密码</label>
              <input
                clrInput
                type="password"
                [value]="confirmPassword()"
                (input)="onConfirmPasswordInput($event)"
                placeholder="请再次输入新密码"
              />
            </clr-input-container>
          }
        </div>

        @if (validationError()) {
          <div class="error-text">{{ validationError() }}</div>
        }

        <div class="button-row">
          <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
          <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="onSave()">
            {{ saving() ? '保存中...' : (isNew() ? '创建' : '保存') }}
          </button>
        </div>
      }
    </div>

    @if (showUnsavedConfirm()) {
      <app-confirm-dialog
        [open]="true"
        [title]="'未保存的更改'"
        [content]="'当前有未保存的更改，确定要放弃吗？'"
        [severity]="'warning'"
        [confirmText]="'放弃'"
        [cancelText]="'继续编辑'"
        (confirmed)="confirmDiscard()"
        (cancelled)="showUnsavedConfirm.set(false)"
      ></app-confirm-dialog>
    }
  `,
})
export class UserDetailContentComponent {
  readonly item = input.required<UserRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly userApi = inject(UserApiService);
  private readonly permApi = inject(PermissionApiService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly roles = signal<RoleRow[]>([]);
  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');

  readonly username = signal('');
  readonly nickname = signal('');
  readonly roleCode = signal('');
  readonly password = signal('');
  readonly confirmPassword = signal('');
  readonly oldPassword = signal('');

  readonly isEditing = signal(true);

  private readonly original = signal<Record<string, string>>({});

  readonly isMe = computed(() => {
    const row = this.item();
    return !!row && !row.userId;
  });

  readonly isNew = computed(() => {
    const row = this.item();
    return !row;
  });

  readonly canEdit = computed(() => {
    return this.isNew() || this.isMe() || true; // Replace with auth logic. Assuming auth logic in AuthService: `this.auth.hasPermission('settings:update')`
  });

  readonly headerReadOnly = computed(() => !this.isEditing() || !this.canEdit());

  readonly headerTitle = computed(() => {
    if (this.isNew()) return '新建用户';
    if (this.isMe()) return '个人设置';
    return this.isEditing() ? '编辑用户' : '用户详情';
  });

  readonly roleName = computed(() => {
    const rc = this.roleCode();
    return this.roles().find((r) => r.code === rc)?.name || rc;
  });

  private hasChanges = computed(() => {
    const orig = this.original();
    return (
      this.username() !== (orig['username'] ?? '') ||
      this.nickname() !== (orig['nickname'] ?? '') ||
      this.roleCode() !== (orig['roleCode'] ?? '') ||
      this.password() !== '' ||
      this.confirmPassword() !== '' ||
      this.oldPassword() !== ''
    );
  });

  constructor() {
    this.permApi.getRoles().then((roles: RoleRow[]) => {
      this.roles.set(roles.map((r: RoleRow) => ({ ...r, code: normalizeRoleCode(r.code) })));
    });

    effect(() => {
      const row = this.item();
      this.isEditing.set(!row || this.isMe()); // Personal settings open directly in edit mode, new opens in edit mode
      if (row) {
        const rc = normalizeRoleCode(row.roleCode);
        this.username.set(row.username);
        this.nickname.set(row.nickname);
        this.roleCode.set(rc);
        this.password.set('');
        this.confirmPassword.set('');
        this.oldPassword.set('');
        this.original.set({
          username: row.username,
          nickname: row.nickname,
          roleCode: rc,
        });
      } else {
        this.username.set('');
        this.nickname.set('');
        this.roleCode.set('');
        this.password.set('');
        this.confirmPassword.set('');
        this.oldPassword.set('');
        this.original.set({});
      }
      this.validationError.set('');
    });
  }

  onUsernameInput(event: Event): void {
    this.username.set((event.target as HTMLInputElement).value);
  }

  onNicknameInput(event: Event): void {
    this.nickname.set((event.target as HTMLInputElement).value);
  }

  onRoleCodeChange(event: Event): void {
    this.roleCode.set((event.target as HTMLSelectElement).value);
  }

  onPasswordInput(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  onConfirmPasswordInput(event: Event): void {
    this.confirmPassword.set((event.target as HTMLInputElement).value);
  }

  onOldPasswordInput(event: Event): void {
    this.oldPassword.set((event.target as HTMLInputElement).value);
  }

  isRoleDisabled(role: RoleRow): boolean {
    return role.status !== 1;
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onCancel(): void {
    if (!this.isEditing()) {
      this.closed.emit();
    } else if (this.hasChanges()) {
      this.showUnsavedConfirm.set(true);
    } else if (this.isNew()) {
      this.closed.emit();
    } else {
      this.isEditing.set(false);
    }
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    const row = this.item();
    if (row) {
      const rc = normalizeRoleCode(row.roleCode);
      this.username.set(row.username);
      this.nickname.set(row.nickname);
      this.roleCode.set(rc);
      this.password.set('');
      this.confirmPassword.set('');
      this.oldPassword.set('');
      this.isEditing.set(this.isMe());
    } else {
      this.closed.emit();
    }
  }

  onSave(): void {
    this.validationError.set('');

    if (!this.isMe() && this.isNew() && !this.username().trim()) {
      this.validationError.set('登录账号不能为空');
      return;
    }
    if (!this.nickname().trim()) {
      this.validationError.set('显示名称不能为空');
      return;
    }
    if (!this.roleCode()) {
      this.validationError.set('请选择角色权限');
      return;
    }

    if (this.isNew() || this.password()) {
      if (!PASSWORD_PATTERN.test(this.password())) {
        this.validationError.set('密码需 8-30 位，且至少包含大写字母、小写字母、数字、特殊字符中的三种');
        return;
      }
      if (this.password() !== this.confirmPassword()) {
        this.validationError.set('两次输入的密码不一致');
        return;
      }
    }

    if (this.isMe() && this.password() && !this.oldPassword()) {
      this.validationError.set('修改密码时需输入原密码');
      return;
    }

    this.saving.set(true);

    if (this.isMe()) {
      this.saveMe();
    } else if (this.isNew()) {
      this.createNew();
    } else {
      this.updateExisting();
    }
  }

  private saveMe(): void {
    const data: Record<string, unknown> = {
      nickname: this.nickname().trim(),
      roleCode: this.roleCode(),
      version: this.item()?.version,
    };

    if (this.password()) {
      data['password'] = this.password();
      data['oldPassword'] = this.oldPassword();
    }

    this.userApi
      .updateMe(data as Partial<UserRow>)
      .then(() => {
        this.notification.success('个人设置已更新');
        this.saving.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }

  private createNew(): void {
    const data = {
      uuid: '',
      username: this.username().trim(),
      nickname: this.nickname().trim(),
      roleCode: this.roleCode(),
      version: 0,
    };

    this.userApi
      .create(data)
      .then(() => {
        this.notification.success('用户创建成功');
        this.saving.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }

  private updateExisting(): void {
    const row = this.item()!;
    const data: Record<string, unknown> = {
      nickname: this.nickname().trim(),
      roleCode: this.roleCode(),
      version: row.version,
    };

    if (this.password()) {
      data['password'] = this.password();
    }

    this.userApi
      .update(row.userId, data as Partial<UserRow>)
      .then(() => {
        this.notification.success('用户信息已更新');
        this.saving.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }
}
