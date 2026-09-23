import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrIcon, ClrModalModule, ClrInputModule } from '@clr/angular';
import { ClrFormsModule } from '@clr/angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { PermissionApiService, RoleRow, PermissionRow } from '../permission-api.service';
import { PermissionTreeComponent } from './permission-tree.component';

@Component({
  selector: 'app-permission-tab',
  standalone: true,
  imports: [
    ClrIcon,
    ClrModalModule,
    ClrInputModule,
    ClrFormsModule,
    FormsModule,
    PermissionTreeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    @if (loading()) {
      <div class="loading-state">
        <span class="spinner spinner-md">加载中...</span>
      </div>
    } @else {
      <div class="permission-page">
        <div class="role-panel">
          <div class="panel-header">
            <span class="panel-title">角色列表</span>
            @if (auth.hasPermission(PERMISSIONS.ROLE_CREATE)) {
              <button type="button" class="btn btn-sm btn-link" (click)="showCreateModal.set(true)">
                <cds-icon shape="plus-circle" size="16"></cds-icon> 添加角色
              </button>
            }
          </div>
          <div class="role-list">
            @for (role of roles(); track role.roleId) {
              <div
                class="role-item"
                [class.selected]="selectedRoleId() === role.roleId"
                (click)="selectRole(role)"
              >
                <div class="role-info">
                  <span class="role-name" [class.disabled]="role.status === '0'">{{ role.name }}</span>
                  @if (role.status === '0') {
                    <span class="badge badge-停用">已停用</span>
                  }
                  @if (role.code === 'ROLE_ADMIN') {
                    <span class="badge badge-锁定">内核锁定</span>
                  }
                </div>
                <div class="role-actions">
                  @if (role.code !== 'ROLE_ADMIN') {
                    @if (auth.hasPermission(PERMISSIONS.ROLE_ENABLED)) {
                      <button
                        type="button"
                        class="btn btn-icon btn-sm"
                        [title]="role.status === '1' ? '停用' : '启用'"
                        (click)="toggleStatus($event, role)"
                      >
                        <cds-icon
                          [shape]="role.status === '1' ? 'times-circle' : 'check-circle'"
                          class="status-icon"
                          [class.icon-warn]="role.status === '1'"
                          [class.icon-success]="role.status !== '1'"
                          size="16"
                        ></cds-icon>
                      </button>
                    }
                    @if (auth.hasPermission(PERMISSIONS.ROLE_DELETE)) {
                      <button
                        type="button"
                        class="btn btn-icon btn-sm"
                        title="删除角色"
                        (click)="promptDelete($event, role)"
                      >
                        <cds-icon shape="trash" class="icon-danger" size="16"></cds-icon>
                      </button>
                    }
                  }
                </div>
              </div>
            }
          </div>
        </div>

        <div class="tree-panel">
          @if (selectedRole()) {
            <div class="tree-header">
              <div class="header-left">
                <h4 class="role-title">{{ selectedRole()!.name }}</h4>
                <span class="role-code-badge">{{ selectedRole()!.code }}</span>
                @if (selectedRole()!.code === 'ROLE_ADMIN') {
                  <span class="badge badge-锁定">内核锁定</span>
                }
              </div>
              @if (selectedRole()!.code !== 'ROLE_ADMIN' && auth.hasPermission(PERMISSIONS.ROLE_UPDATE)) {
                <div class="header-actions">
                  <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    [disabled]="!canSave()"
                    (click)="savePermissions()"
                  >
                    @if (saving()) {
                      <span class="spinner spinner-inline spinner-sm"></span> 保存中...
                    } @else {
                      保存权限
                    }
                  </button>
                </div>
              }
            </div>
            @if (selectedRole()!.code === 'ROLE_ADMIN') {
              <div class="admin-notice">
                <cds-icon shape="info-circle" size="16"></cds-icon>
                <span>超级管理员角色拥有系统所有权限，不可修改。</span>
              </div>
            }
            <div class="tree-body">
              @if (roleLoading()) {
                <div class="tree-loading">
                  <span class="spinner spinner-sm">加载权限...</span>
                </div>
              }
              <app-permission-tree
                [permissions]="allPermissions()"
                [checkedIds]="selectedRolePermissionIds()"
                [disabled]="isAdminRole() || selectedRole()!.status === '0' || saving()"
                (checkedIdsChange)="onCheckedIdsChange($event)"
              ></app-permission-tree>
            </div>
          } @else {
            <div class="empty-state">
              <cds-icon shape="info-circle" size="48"></cds-icon>
              <p>请在左侧选择一个角色以查看权限</p>
            </div>
          }
        </div>
      </div>

      @if (showDeleteConfirm()) {
        <clr-modal [clrModalOpen]="showDeleteConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="cancelDelete()">
          <h3 class="modal-title">确认删除角色</h3>
          <div class="modal-body" [innerHTML]="deleteDialogContent()"></div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" (click)="cancelDelete()">取消</button>
            <button type="button" class="btn btn-danger" [disabled]="deleting()" (click)="confirmDelete()">
              @if (deleting()) {
                <span class="spinner spinner-inline spinner-sm"></span>
              }
              {{ deleting() ? '删除中...' : '确认删除' }}
            </button>
          </div>
        </clr-modal>
      }

      <clr-modal
        [clrModalOpen]="showCreateModal()"
        [clrModalClosable]="true"
        [clrModalSize]="'sm'"
        (clrModalOpenChange)="showCreateModal.set(false)"
      >
        <h3 class="modal-title">添加角色</h3>
        <div class="modal-body">
          <clr-input-container>
            <label>角色名称</label>
            <input clrInput type="text" [(ngModel)]="newRoleName" placeholder="请输入角色名称" />
          </clr-input-container>
          <clr-input-container>
            <label>角色编码</label>
            <input
              clrInput
              type="text"
              [(ngModel)]="newRoleCode"
              placeholder="自动生成（自动大写）"
              (input)="onCodeInput()"
            />
          </clr-input-container>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="showCreateModal.set(false)">取消</button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="!newRoleName || !newRoleCode || creating()"
            (click)="createRole()"
          >
            @if (creating()) {
              <span class="spinner spinner-inline spinner-sm"></span> 创建中...
            } @else {
              创建
            }
          </button>
        </div>
      </clr-modal>
    }
  `,
  styles: [`
    .loading-state {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 60vh;
      gap: var(--app-spacing-3, 0.75rem);
      color: var(--cds-global-color-gray-600, #565656);
    }

    .permission-page {
      display: flex;
      gap: var(--app-spacing-6, 1.5rem);
      height: 100%;
      min-height: 0;
    }

    .role-panel {
      width: 300px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      border: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      overflow: hidden;
    }

    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--app-spacing-4, 1rem);
      border-bottom: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
      background: var(--cds-global-color-gray-50, #f5f5f5);
    }

    .panel-title {
  font-weight: var(--cds-alias-typography-font-weight-semibold);
  font-size: var(--app-p2-font-size, 0.6rem);
  color: var(--cds-global-color-gray-700, #333333);
}

    .role-list {
      flex: 1;
      overflow-y: auto;
      padding: var(--app-spacing-2, 0.5rem);
    }

    .role-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-3, 0.75rem);
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      cursor: pointer;
      transition: background-color 0.15s ease;
      position: relative;
    }

    .role-item:hover {
      background: var(--cds-global-color-gray-100, #f0f0f0);
    }

    .role-item.selected {
      background: var(--app-color-action-50, #e5f1ff);
      color: var(--app-color-action-700, #0072a3);
    }

    .role-info {
      display: flex;
      align-items: center;
      gap: var(--app-spacing-2, 0.5rem);
      min-width: 0;
      flex: 1;
    }

    .role-name {
  font-size: var(--app-p2-font-size, 0.6rem);
  font-weight: var(--cds-alias-typography-font-weight-medium);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

    .role-name.disabled {
      color: var(--cds-global-color-gray-500, #6a6a6a);
      text-decoration: line-through;
    }

    .badge {
  font-size: var(--app-caption-font-size, 0.55rem);
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: var(--cds-alias-typography-font-weight-semibold);
  white-space: nowrap;
  flex-shrink: 0;
}

    .badge-停用 {
      background: var(--cds-global-color-gray-200, #e0e0e0);
      color: var(--cds-global-color-gray-600, #565656);
    }

    .badge-锁定 {
      background: var(--cds-alias-status-danger-tint, #e627000d);
      color: var(--cds-alias-status-danger, #c92100);
    }

    .role-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
      opacity: 0;
      transition: opacity 0.15s ease;
    }

    .role-item:hover .role-actions {
      opacity: 1;
    }

    .role-item.selected .role-actions {
      opacity: 1;
    }

    .icon-warn {
      color: var(--cds-alias-status-danger, #c92100);
    }

    .icon-success {
      color: var(--cds-alias-status-success-shade, #266900);
    }

    .icon-danger {
      color: var(--cds-alias-status-danger, #c92100);
    }

    .tree-panel {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      border: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      overflow: hidden;
    }

    .tree-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding: var(--app-spacing-4, 1rem);
      border-bottom: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
      background: var(--cds-global-color-gray-50, #f5f5f5);
      flex-shrink: 0;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: var(--app-spacing-3, 0.75rem);
      flex-wrap: wrap;
    }

    .role-title {
      margin: 0;
      font-size: var(--app-h4-font-size, 1rem);
      font-weight: 600;
    }

    .role-code-badge {
      font-size: var(--app-caption-font-size, 0.55rem);
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid var(--cds-global-color-gray-300, #cccccc);
      font-weight: 600;
      color: var(--cds-global-color-gray-600, #565656);
    }

    .admin-notice {
      display: flex;
      align-items: center;
      gap: var(--app-spacing-2, 0.5rem);
      padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
      background: var(--cds-alias-status-info-tint, #5674ff0d);
      color: var(--cds-alias-status-info-shade, #283593);
      font-size: var(--app-p3-font-size, 0.65rem);
      flex-shrink: 0;
    }

    .tree-body {
      flex: 1;
      overflow-y: auto;
      padding: var(--app-spacing-4, 1rem);
      position: relative;
    }

    .tree-loading {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--app-spacing-10, 5rem);
      background: rgba(255, 255, 255, 0.6);
      z-index: 1;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: var(--cds-global-color-gray-500, #6a6a6a);
      gap: var(--app-spacing-3, 0.75rem);
    }
  `],
})
export class PermissionTabComponent {
  readonly PERMISSIONS = PERMISSIONS;
  private readonly permApi = inject(PermissionApiService);
  private readonly notification = inject(NotificationService);
  protected readonly auth = inject(AuthService);

  protected readonly roles = signal<RoleRow[]>([]);
  protected readonly allPermissions = signal<PermissionRow[]>([]);
  protected readonly selectedRoleId = signal<string | null>(null);
  protected readonly selectedRolePermissionIds = signal<Set<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly roleLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly creating = signal(false);
  protected readonly deleting = signal(false);
  protected readonly showDeleteConfirm = signal(false);
  protected readonly showCreateModal = signal(false);

  protected newRoleName = '';
  protected newRoleCode = '';

  protected readonly selectedRole = computed(() => {
    const id = this.selectedRoleId();
    if (!id) return null;
    return this.roles().find((r) => r.roleId === id) ?? null;
  });

  protected readonly isAdminRole = computed(() => {
    return this.selectedRole()?.code === 'ROLE_ADMIN';
  });

  protected readonly canSave = computed(() => {
    const role = this.selectedRole();
    return role !== null && role.code !== 'ROLE_ADMIN' && role.status === '1' && !this.saving();
  });

  protected readonly deleteDialogContent = computed(() => {
    const role = this.selectedRole();
    if (!role) return '';
    return `您将要永久删除角色 <strong>${role.name} (${role.code})</strong>。此操作将清除该角色的所有权限分配及用户绑定，且不可恢复。确认执行吗？`;
  });

  constructor() {
    this.loadData();
  }

  private loadData(): void {
    this.loading.set(true);
    Promise.all([this.permApi.getRoles(), this.permApi.getAllPermissions()])
      .then(([roles, perms]) => {
        this.roles.set(roles);
        this.allPermissions.set(perms);
        if (roles.length > 0) {
          this.selectRole(roles[0]);
        }
        this.loading.set(false);
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '加载权限数据失败');
        this.loading.set(false);
      });
  }

  selectRole(role: RoleRow): void {
    if (!this.auth.hasPermission(PERMISSIONS.ROLE_VIEW_DETAIL)) return;
    this.selectedRoleId.set(role.roleId);
    this.roleLoading.set(true);
    this.permApi
      .getRolePermissions(role.roleId)
      .then((ids) => {
        this.selectedRolePermissionIds.set(new Set(ids));
        this.roleLoading.set(false);
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '获取角色权限失败');
        this.roleLoading.set(false);
      });
  }

  toggleStatus(event: MouseEvent, role: RoleRow): void {
    event.stopPropagation();
    const newStatus = role.status === '1' ? '0' : '1';
    this.permApi
      .updateRoleStatus(role.roleId, newStatus)
      .then(() => {
        this.notification.success(`已${newStatus === '1' ? '启用' : '停用'}角色`);
        this.roles.update((list) =>
          list.map((r) => (r.roleId === role.roleId ? { ...r, status: newStatus } : r))
        );
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '状态更新失败');
      });
  }

  promptDelete(event: MouseEvent, role: RoleRow): void {
    event.stopPropagation();
    this.selectedRoleId.set(role.roleId);
    this.showDeleteConfirm.set(true);
  }

  confirmDelete(): void {
    const role = this.selectedRole();
    if (!role) return;
    this.deleting.set(true);
    this.permApi
      .deleteRole(role.roleId)
      .then(() => {
        this.notification.success('角色删除成功');
        this.showDeleteConfirm.set(false);
        this.deleting.set(false);
        this.selectedRoleId.set(null);
        this.loadData();
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '角色删除失败');
        this.deleting.set(false);
      });
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
  }

  savePermissions(): void {
    const role = this.selectedRole();
    if (!role || role.code === 'ROLE_ADMIN') return;
    this.saving.set(true);
    const ids = Array.from(this.selectedRolePermissionIds());
    this.permApi
      .updateRolePermissions({ roleId: role.roleId, permissionIds: ids })
      .then(() => {
        this.notification.success('权限配置更新成功');
        this.saving.set(false);
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '保存权限失败');
        this.saving.set(false);
      });
  }

  onCheckedIdsChange(newSet: Set<string>): void {
    this.selectedRolePermissionIds.set(newSet);
  }

  createRole(): void {
    if (!this.newRoleName || !this.newRoleCode) return;
    this.creating.set(true);
    this.permApi
      .createRole({ name: this.newRoleName, code: this.newRoleCode.toUpperCase() })
      .then(() => {
        this.notification.success('角色创建成功');
        this.showCreateModal.set(false);
        this.newRoleName = '';
        this.newRoleCode = '';
        this.creating.set(false);
        this.loadData();
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '创建角色失败');
        this.creating.set(false);
      });
  }

  onCodeInput(): void {
    this.newRoleCode = this.newRoleCode.toUpperCase();
  }
}
