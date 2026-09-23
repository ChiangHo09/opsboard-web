import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrIcon, ClrModalModule, ClrInputModule, ClrAlertModule } from '@clr/angular';
import { ClrFormsModule } from '@clr/angular/forms';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { PermissionApiService, RoleRow, PermissionRow } from '../permission-api.service';
import { PermissionTreeComponent } from './permission-tree.component';
import { RowActionsComponent } from '../../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../../shared/components/row-action-button.component';

@Component({
  selector: 'app-permission-tab',
  standalone: true,
  imports: [
    ClrIcon,
    ClrModalModule,
    ClrInputModule,
    ClrAlertModule,
    ClrFormsModule,
    FormsModule,
    ClrDatagridModule,
    PermissionTreeComponent,
    RowActionsComponent,
    RowActionButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    @if (loading()) {
      <div class="loading-state">
        <span class="spinner spinner-md">加载中...</span>
      </div>
    } @else {
      <div class="clr-row">
        <!-- 左侧：角色列表 -->
        <div class="clr-col-12 clr-col-md-4 clr-col-lg-3">
          <div class="card role-card">
            <div class="card-header role-card-header">
              <span class="panel-title">系统角色</span>
              @if (auth.hasPermission(PERMISSIONS.ROLE_CREATE)) {
                <button type="button" class="btn btn-sm btn-link add-btn" (click)="showCreateModal.set(true)">
                  添加角色
                </button>
              }
            </div>
            <div class="card-block p-0 role-list-container">
              <ul class="list-unstyled role-list">
                @for (role of roles(); track role.roleId) {
                  <li class="role-item" [class.active]="selectedRole()?.roleId === role.roleId" (click)="selectRole(role)">
                    <div class="role-item-content">
                      <span class="role-name" [class.disabled]="role.status === '0'">{{ role.name }}</span>
                    </div>
                    @if (role.code !== 'ROLE_ADMIN') {
                      <div class="row-action-overlay role-actions">
                        <app-row-actions>
                          @if (auth.hasPermission(PERMISSIONS.ROLE_ENABLED)) {
                            <app-row-action-btn
                              [icon]="role.status === '1' ? 'minus-circle' : 'check'"
                              [colorClass]="role.status === '1' ? 'row-action-btn--warning' : 'row-action-btn--success'"
                              [title]="role.status === '1' ? '停用角色' : '启用角色'"
                              (btnClick)="toggleStatus(role)"
                            ></app-row-action-btn>
                          }
                          @if (auth.hasPermission(PERMISSIONS.ROLE_DELETE)) {
                            <app-row-action-btn
                              icon="trash"
                              colorClass="row-action-btn--danger"
                              title="删除角色"
                              (btnClick)="promptDelete(role)"
                            ></app-row-action-btn>
                          }
                        </app-row-actions>
                      </div>
                    }
                  </li>
                }
              </ul>
            </div>
          </div>
        </div>

        <!-- 右侧：权限配置 -->
        <div class="clr-col-12 clr-col-md-8 clr-col-lg-9">
          <div class="card tree-card">
            @if (selectedRole()) {
              <div class="card-header tree-card-header">
                <div class="header-left">
                  <h4 class="role-title">{{ selectedRole()!.name }}</h4>
                  <span class="label">{{ selectedRole()!.code }}</span>
                  @if (selectedRole()!.code === 'ROLE_ADMIN') {
                    <span class="label label-warning">内核锁定</span>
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
                        <cds-icon shape="floppy"></cds-icon> 保存权限
                      }
                    </button>
                  </div>
                }
              </div>
              <div class="card-block tree-card-block">
                @if (selectedRole()!.code === 'ROLE_ADMIN') {
                  <clr-alert [clrAlertType]="'info'" [clrAlertClosable]="false" class="admin-alert">
                    <clr-alert-item>
                      <span class="alert-text">超级管理员角色拥有系统所有权限，不可修改。</span>
                    </clr-alert-item>
                  </clr-alert>
                }
                
                <div class="tree-body-wrapper">
                  @if (roleLoading()) {
                    <div class="tree-loading">
                      <span class="spinner spinner-md">加载权限...</span>
                    </div>
                  }
                  <app-permission-tree
                    [permissions]="allPermissions()"
                    [checkedIds]="selectedRolePermissionIds()"
                    [disabled]="isAdminRole() || selectedRole()!.status === '0' || saving()"
                    (checkedIdsChange)="onCheckedIdsChange($event)"
                  ></app-permission-tree>
                </div>
              </div>
            } @else {
              <div class="card-block empty-state">
                <cds-icon shape="info-circle" size="48"></cds-icon>
                <p>请在左侧选择一个角色以查看权限</p>
              </div>
            }
          </div>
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
      color: var(--cds-global-color-gray-600, #565656);
    }

    .clr-row {
      height: 100%;
      min-height: 0;
      margin: 0;
    }

    .clr-col-12 {
      padding: 0 var(--app-spacing-3, 0.75rem);
      display: flex;
      flex-direction: column;
    }

    .card {
      margin-top: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }

    .role-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--app-spacing-4, 1rem);
    }

    .panel-title {
      font-weight: 600;
      font-size: var(--app-p2-font-size, 0.6rem);
    }

    .add-btn {
      margin: 0;
    }

    .role-list-container {
      flex: 1;
      overflow-y: auto;
      padding: 0 !important;
    }

    .role-list {
      margin: 0;
      padding: var(--app-spacing-3, 0.75rem);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .role-item {
      position: relative;
      display: flex;
      align-items: center;
      padding: var(--app-spacing-4, 1rem);
      padding-right: 3.5rem;
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      cursor: pointer;
      transition: background-color 0.2s;
    }

    .role-item:hover {
      background-color: var(--cds-global-color-gray-50, #f5f5f5);
    }

    .role-item.active {
      background-color: var(--cds-alias-status-info-tint, #5674ff0d);
    }
    .role-item.active .role-name {
      color: var(--cds-alias-status-info, #005691);
      font-weight: 600;
    }

    .role-item-content {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .role-name.disabled {
      color: var(--cds-global-color-gray-500, #6a6a6a);
      text-decoration: line-through;
    }

    .role-actions {
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
    }

    .role-item:hover .role-actions,
    .role-item.active .role-actions {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
    }

    .tree-card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding: var(--app-spacing-4, 1rem);
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: var(--app-spacing-3, 0.75rem);
      flex-wrap: wrap;
    }

    .role-title {
      margin: 0;
      font-weight: 600;
    }

    .tree-card-block {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      padding: var(--app-spacing-4, 1rem);
    }

    .tree-body-wrapper {
      flex: 1;
      overflow-y: auto;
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

  onRoleSelect(items: RoleRow[] | undefined | null): void {
    const role = items && items.length > 0 ? items[0] : null;
    if (role) {
      this.selectRole(role);
    } else {
      this.selectedRoleId.set(null);
      this.selectedRolePermissionIds.set(new Set());
    }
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

  toggleStatus(role: RoleRow): void {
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

  promptDelete(role: RoleRow): void {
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
