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
import { ClrFormsModule } from '@clr/angular/forms';
import { CustomSelectComponent } from '../../../shared/components/custom-select.component';
import { DetailInputComponent } from '../../../shared/components/detail-input.component';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { UnsavedChangesModalComponent } from '../../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../../shared/styles/detail-form-styles';
import { UserApiService, UserRow } from '../user-api.service';
import { PermissionApiService, RoleRow } from '../permission-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';

const LEGACY_ROLE_MAP: Record<string, string> = {
  ADMIN: 'ROLE_ADMIN',
  USER: 'ROLE_USER',
};

function isPasswordValid(password: string): boolean {
  if (password.length < 8 || password.length > 30) return false;
  const kinds = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  return kinds >= 3;
}

function normalizeRoleCode(code: string): string {
  if (!code) return '';
  const match = code.match(/（([^）]+)）/);
  const cleanCode = match ? match[1] : code;
  return LEGACY_ROLE_MAP[cleanCode] ?? cleanCode;
}

@Component({
  selector: 'app-user-detail-content',
  standalone: true,
  imports: [
    FormsModule,
    ClrInputModule,
    ClrFormsModule,
    CustomSelectComponent,
    DetailInputComponent,
    UnsavedChangesModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [DETAIL_FORM_STYLES],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid">
        <app-detail-input
          label="UUID"
          [value]="item()?.userId || '-'"
          [disabled]="true"
        />

        <app-detail-input
          label="登录账号"
          [required]="true"
          placeholder="请输入登录账号"
          [isEditing]="isEditing()"
          [value]="username()"
          (valueChange)="username.set($event)"
        />

        <app-detail-input
          label="显示名称"
          [required]="true"
          placeholder="请输入显示名称"
          [isEditing]="isEditing()"
          [value]="nickname()"
          (valueChange)="nickname.set($event)"
        />

        <div class="clr-form-control custom-field">
          <label class="clr-control-label">角色权限 <span class="required">*</span></label>
          <div class="clr-control-container">
            <app-custom-select
              [options]="roleOptions()"
              valueKey="value"
              labelKey="label"
              [value]="role()"
              (valueChange)="onRoleChange($event)"
              [disabled]="isMe() || !isEditing()"
              placeholder="请选择角色"
            ></app-custom-select>
          </div>
        </div>

        @if (isNew()) {
          <app-detail-input
            class="full-width"
            label="密码"
            type="password"
            placeholder="8-30位，至少含大小写字母、数字、特殊字符中的三种"
            [isEditing]="isEditing()"
            [value]="password()"
            (valueChange)="password.set($event)"
          />

          <app-detail-input
            class="full-width"
            label="确认密码"
            type="password"
            placeholder="请再次输入密码"
            [isEditing]="isEditing()"
            [value]="confirmPassword()"
            (valueChange)="confirmPassword.set($event)"
          />
        }

        @if (isMe()) {
          <app-detail-input
            class="full-width"
            label="原密码"
            type="password"
            placeholder="修改密码或登录账号时需输入当前密码"
            [isEditing]="isEditing()"
            [value]="oldPassword()"
            (valueChange)="oldPassword.set($event)"
          />

          <app-detail-input
            class="full-width"
            label="新密码"
            type="password"
            placeholder="8-30位，至少含大小写字母、数字、特殊字符中的三种"
            [isEditing]="isEditing()"
            [value]="password()"
            (valueChange)="password.set($event)"
          />

          <app-detail-input
            class="full-width"
            label="确认新密码"
            type="password"
            placeholder="请再次输入新密码"
            [isEditing]="isEditing()"
            [value]="confirmPassword()"
            (valueChange)="confirmPassword.set($event)"
          />
        }

        @if (!isNew() && !isMe()) {
          <app-detail-input
            class="full-width"
            label="新密码"
            type="password"
            placeholder="留空则不修改密码；8-30位，至少含大小写字母、数字、特殊字符中的三种"
            [isEditing]="isEditing()"
            [value]="password()"
            (valueChange)="password.set($event)"
          />

          <app-detail-input
            class="full-width"
            label="确认新密码"
            type="password"
            placeholder="留空则不修改密码"
            [isEditing]="isEditing()"
            [value]="confirmPassword()"
            (valueChange)="confirmPassword.set($event)"
          />

          @if (!isSuperAdmin() && password()) {
            <app-detail-input
              class="full-width"
              label="原密码"
              type="password"
              [required]="true"
              placeholder="请输入被修改用户的当前密码"
              [isEditing]="isEditing()"
              [value]="oldPassword()"
              (valueChange)="oldPassword.set($event)"
            />
          }
        }
      </div>

    </form>

    <app-unsaved-changes-modal
      [open]="showUnsavedConfirm()"
      (openChange)="showUnsavedConfirm.set($event)"
      (continueEditing)="showUnsavedConfirm.set(false)"
      (discard)="confirmDiscard()"
    />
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
  readonly roleOptions = computed(() => {
    return this.roles().map((role) => ({
      value: role.code,
      label: role.name + (this.isRoleDisabled(role) ? '（已停用）' : ''),
      disabled: this.isRoleDisabled(role),
    }));
  });
  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  private readonly pendingClose = signal(false);

  readonly username = signal('');
  readonly nickname = signal('');
  readonly role = signal('');
  readonly password = signal('');
  readonly confirmPassword = signal('');
  readonly oldPassword = signal('');

  readonly isEditing = signal(true);

  private readonly original = signal<Record<string, string>>({});

  readonly savedItem = signal<UserRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());

  readonly isMe = computed(() => {
    const row = this.source();
    if (!row) return false;
    return !row.userId || row.userId === this.auth.user()?.userId;
  });

  readonly isNew = computed(() => {
    const row = this.source();
    return !row;
  });

  readonly isSuperAdmin = computed(() => this.auth.hasPermission('*:*'));

  readonly canEdit = computed(() => {
    return this.isNew() || this.isMe() || this.auth.hasPermission(PERMISSIONS.USER_UPDATE);
  });

  readonly roleName = computed(() => {
    const rc = this.role();
    return this.roles().find((r) => r.code === rc)?.name || rc;
  });

  private hasChanges = computed(() => {
    const orig = this.original();
    return (
      this.username() !== (orig['username'] ?? '') ||
      this.nickname() !== (orig['nickname'] ?? '') ||
      this.role() !== (orig['role'] ?? '') ||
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
      const row = this.source();
      this.isEditing.set((!row || this.isMe()) && !this.savedItem()); // Personal settings open directly in edit mode, new opens in edit mode
      if (row) {
        const rc = normalizeRoleCode(row.role);
        this.username.set(row.username);
        this.nickname.set(row.nickname);
        this.role.set(rc);
        this.password.set('');
        this.confirmPassword.set('');
        this.oldPassword.set('');
        this.original.set({
          username: row.username,
          nickname: row.nickname,
          role: rc,
        });
      } else {
        this.username.set('');
        this.nickname.set('');
        this.role.set('');
        this.password.set('');
        this.confirmPassword.set('');
        this.oldPassword.set('');
        this.original.set({});
      }
    });
  }

  onUsernameInput(event: Event): void {
    this.username.set((event.target as HTMLInputElement).value);
  }

  onNicknameInput(event: Event): void {
    this.nickname.set((event.target as HTMLInputElement).value);
  }

  onRoleChange(value: string): void {
    this.role.set(value);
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
    return role.status !== '1';
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onCancel(): void {
    this.pendingClose.set(false);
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

  onCloseRequest(): void {
    if (this.isEditing() && this.hasChanges()) {
      this.pendingClose.set(true);
      this.showUnsavedConfirm.set(true);
      return;
    }
    this.closed.emit();
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    if (this.pendingClose()) {
      this.pendingClose.set(false);
      this.closed.emit();
      return;
    }
    const row = this.source();
    if (row) {
      const rc = normalizeRoleCode(row.role);
      this.username.set(row.username);
      this.nickname.set(row.nickname);
      this.role.set(rc);
      this.password.set('');
      this.confirmPassword.set('');
      this.oldPassword.set('');
      this.isEditing.set(false);
    } else {
      this.closed.emit();
    }
  }

  onSave(): void {

    if (!this.username().trim()) {
      this.notification.warning('登录账号不能为空');
      return;
    }
    if (this.username().trim().length < 4 || this.username().trim().length > 30) {
      this.notification.warning('登录账号长度需为4-30位');
      return;
    }
    if (!this.nickname().trim()) {
      this.notification.warning('显示名称不能为空');
      return;
    }
    if (!this.role()) {
      this.notification.warning('请选择角色权限');
      return;
    }

    if (this.isNew() || this.password()) {
      if (!isPasswordValid(this.password())) {
        this.notification.warning('密码需 8-30 位，且至少包含大写字母、小写字母、数字、特殊字符中的三种');
        return;
      }
      if (this.password() !== this.confirmPassword()) {
        this.notification.warning('两次输入的密码不一致');
        return;
      }
    }

    if (!this.isNew() && !this.isMe() && !this.isSuperAdmin() && this.password() && !this.oldPassword()) {
      this.notification.warning('修改密码时需输入被修改用户的原密码');
      return;
    }

    if (this.isMe() && this.password() && !this.oldPassword()) {
      this.notification.warning('修改密码时需输入原密码');
      return;
    }

    if (this.isMe() && this.username().trim() !== (this.original()['username'] ?? '') && !this.oldPassword()) {
      this.notification.warning('修改登录账号需输入当前密码');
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
    };
    const uname = this.username().trim();
    if (uname) {
      data['username'] = uname;
    }
    const usernameChanged = uname !== (this.original()['username'] ?? '');
    if (this.password()) {
      data['password'] = this.password();
    }
    if (this.password() || usernameChanged) {
      data['oldPassword'] = this.oldPassword();
    }

    this.userApi
      .updateMe(data as Partial<UserRow>)
      .then(() => {
        this.notification.success('个人设置已更新');
        this.saving.set(false);
        const row = this.source();
        if (row) {
          this.savedItem.set({
            ...row,
            username: uname || row.username,
            nickname: this.nickname().trim(),
          });
        }
        this.original.set({
          username: this.username(),
          nickname: this.nickname().trim(),
          role: this.role(),
        });
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }

  private createNew(): void {
    const data = {
      username: this.username().trim(),
      nickname: this.nickname().trim(),
      role: normalizeRoleCode(this.role()),
      password: this.password(),
      confirmPassword: this.confirmPassword(),
    };

    this.userApi
      .create(data)
      .then((row) => {
        this.notification.success('用户创建成功');
        this.saving.set(false);
        this.savedItem.set(row);
        this.original.set({
          username: row.username,
          nickname: row.nickname,
          role: row.role,
        });
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }

  private updateExisting(): void {
    const row = this.source()!;
    const data: Record<string, unknown> = {
      username: this.username().trim() || row.username,
      nickname: this.nickname().trim(),
      role: normalizeRoleCode(this.role()),
      version: row.version,
    };

    if (this.password()) {
      data['password'] = this.password();
      data['confirmPassword'] = this.confirmPassword();
      if (!this.isSuperAdmin() && this.oldPassword()) {
        data['oldPassword'] = this.oldPassword();
      }
    }

    this.userApi
      .update(row.userId, data as Partial<UserRow>)
      .then(() => {
        this.notification.success('用户信息已更新');
        this.saving.set(false);
        const newRole = normalizeRoleCode(this.role());
        this.savedItem.set({
          ...row,
          username: this.username().trim() || row.username,
          nickname: this.nickname().trim(),
          role: newRole,
        });
        this.original.set({
          username: this.username(),
          nickname: this.nickname().trim(),
          role: this.role(),
        });
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }
}
