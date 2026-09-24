import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewChild,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrIcon, ClrModalModule, ClrInputModule, ClrAlertModule } from '@clr/angular';
import { ClrFormsModule } from '@clr/angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { PermissionApiService, RoleRow, PermissionRow } from '../permission-api.service';
import { PermissionTreeComponent } from './permission-tree.component';
import { DataTableComponent, DataGridColumn } from '../../../shared/components/data-table.component';
import { RowActionsComponent } from '../../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../../shared/components/row-action-button.component';
import { TabActionsDirective } from '../../../shared/components/tab-actions.directive';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';
import { SanitizeHtmlPipe } from '../../../shared/pipes/sanitize-html.pipe';
import { UnsavedChangesModalComponent } from '../../../shared/components/unsaved-changes-modal.component';

interface RoleRowView extends RoleRow {
  id: string;
}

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
    DataTableComponent,
    PermissionTreeComponent,
    RowActionsComponent,
    RowActionButtonComponent,
    TabActionsDirective,
    GoNullTimePipe,
    SanitizeHtmlPipe,
    UnsavedChangesModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    <ng-template appTabActions>
      @if (auth.hasPermission(PERMISSIONS.ROLE_CREATE)) {
        <button type="button" class="btn btn-success-outline" (click)="showCreateModal.set(true)">
          <cds-icon shape="plus" size="16"></cds-icon> 添加角色
        </button>
      }
    </ng-template>

    <ng-template #statusTpl let-role>
      @if (role.code === 'ROLE_ADMIN') {
        <span class="label label-warning">内核锁定</span>
      } @else if (role.status === '1') {
        <span class="label label-success">正常</span>
      } @else {
        <span class="label label-danger">已停用</span>
      }
    </ng-template>

    <ng-template #createdAtTpl let-role>
      <span>{{ role.createdAt | goNullTime }}</span>
    </ng-template>

    <ng-template #actionsTpl let-role>
      <app-row-actions>
        @if (role.code !== 'ROLE_ADMIN') {
          @if (auth.hasPermission(PERMISSIONS.ROLE_ENABLED)) {
            <app-row-action-btn
              [icon]="role.status === '1' ? 'pause' : 'play'"
              [title]="role.status === '1' ? '停用角色' : '启用角色'"
              [colorClass]="role.status === '1' ? 'row-action-btn--warning' : 'row-action-btn--success'"
              (btnClick)="toggleStatus(role)"
            ></app-row-action-btn>
          }
          @if (auth.hasPermission(PERMISSIONS.ROLE_DELETE)) {
            <app-row-action-btn
              icon="trash"
              title="删除角色"
              colorClass="row-action-btn--danger"
              (btnClick)="promptDelete(role)"
            ></app-row-action-btn>
          }
        }
      </app-row-actions>
    </ng-template>

    <div class="table-container">
      <app-data-table
        [columns]="columns"
        [data]="roles()"
        [totalItems]="roles().length"
        [page]="1"
        [rowsPerPage]="roles().length || 15"
        [loading]="loading()"
        [selectionType]="'none'"
        [actionColumnTemplate]="rowActionsTpl()"
        (rowClick)="onRowClick($event)"
      ></app-data-table>
    </div>

    @if (showDetailModal()) {
      <clr-modal
        [clrModalOpen]="showDetailModal()"
        [clrModalSize]="'lg'"
        [clrModalClosable]="true"
        [clrModalPreventClose]="true"
        (clrModalAlternateClose)="onCloseRequest()"
      >
        <h3 class="modal-title">
          {{ selectedRole()?.name }}
          <span class="label" style="margin-left: 0.5rem;">{{ selectedRole()?.code }}</span>
        </h3>
        <div class="modal-body">
          @if (selectedRole()?.code === 'ROLE_ADMIN') {
            <clr-alert [clrAlertType]="'info'" [clrAlertClosable]="false" class="admin-alert">
              <clr-alert-item>
                <span class="alert-text">超级管理员角色拥有系统所有权限，不可修改。</span>
              </clr-alert-item>
            </clr-alert>
          }

          <div class="tree-wrapper">
            @if (roleLoading()) {
              <div class="tree-loading">
                <span class="spinner spinner-md">加载权限...</span>
              </div>
            }
            <app-permission-tree
              [permissions]="allPermissions()"
              [checkedIds]="selectedRolePermissionIds()"
              [disabled]="isAdminRole() || selectedRole()?.status === '0' || saving()"
              (checkedIdsChange)="onCheckedIdsChange($event)"
            ></app-permission-tree>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="onDiscardRequest()">放弃修改</button>
          @if (selectedRole()?.code !== 'ROLE_ADMIN' && auth.hasPermission(PERMISSIONS.ROLE_UPDATE)) {
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="!canSave()"
              (click)="savePermissions()"
            >
              @if (saving()) {
                <span class="spinner spinner-inline spinner-sm"></span> 保存中...
              } @else {
                保存权限
              }
            </button>
          }
        </div>
      </clr-modal>
    }

    <app-unsaved-changes-modal
      [open]="showUnsavedConfirm()"
      (openChange)="showUnsavedConfirm.set($event)"
      (continueEditing)="showUnsavedConfirm.set(false)"
      (discard)="confirmDiscard()"
    />

    @if (showDeleteConfirm()) {
      <clr-modal [clrModalOpen]="showDeleteConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="cancelDelete()">
        <h3 class="modal-title">确认删除角色</h3>
        <div class="modal-body" [innerHTML]="deleteDialogContent() | sanitizeHtml"></div>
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
  `,
  styles: [`
    .table-container {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    .tree-wrapper {
      position: relative;
      height: 55vh;
      overflow-y: auto;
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

    .admin-alert {
      margin-bottom: var(--app-spacing-4, 1rem);
    }
  `],
})
export class PermissionTabComponent implements AfterViewInit {
  readonly PERMISSIONS = PERMISSIONS;
  private readonly permApi = inject(PermissionApiService);
  private readonly notification = inject(NotificationService);
  protected readonly auth = inject(AuthService);

  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: RoleRowView }>;
  @ViewChild('createdAtTpl', { static: true }) createdAtTpl!: TemplateRef<{ $implicit: RoleRowView }>;
  readonly rowActionsTpl = viewChild<TemplateRef<{ $implicit: RoleRowView }>>('actionsTpl');

  protected readonly roles = signal<RoleRowView[]>([]);
  protected readonly allPermissions = signal<PermissionRow[]>([]);
  protected readonly selectedRoleId = signal<string | null>(null);
  protected readonly selectedRolePermissionIds = signal<Set<string>>(new Set());
  protected readonly baselinePermissionIds = signal<Set<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly roleLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly creating = signal(false);
  protected readonly deleting = signal(false);
  protected readonly showDeleteConfirm = signal(false);
  protected readonly showCreateModal = signal(false);
  protected readonly showDetailModal = signal(false);
  protected readonly showUnsavedConfirm = signal(false);
  protected readonly pendingClose = signal(false);

  protected newRoleName = '';
  protected newRoleCode = '';

  columns: DataGridColumn<RoleRowView>[] = [];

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

  protected readonly hasChanges = computed(() => {
    const current = this.selectedRolePermissionIds();
    const baseline = this.baselinePermissionIds();
    if (current.size !== baseline.size) return true;
    for (const id of current) {
      if (!baseline.has(id)) return true;
    }
    return false;
  });

  protected readonly deleteDialogContent = computed(() => {
    const role = this.selectedRole();
    if (!role) return '';
    return `您将要永久删除角色 <strong>${role.name} (${role.code})</strong>。此操作将清除该角色的所有权限分配及用户绑定，且不可恢复。确认执行吗？`;
  });

  constructor() {
    this.loadData();
  }

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'name', label: '角色名称', field: 'name', width: '30%' },
      { id: 'code', label: '角色标识', field: 'code', width: '30%' },
      { id: 'status', label: '状态', width: '15%', template: this.statusTpl },
      { id: 'createdAt', label: '创建时间', width: '25%', template: this.createdAtTpl },
    ];
  }

  private loadData(): void {
    this.loading.set(true);
    Promise.all([this.permApi.getRoles(), this.permApi.getAllPermissions()])
      .then(([roles, perms]) => {
        this.roles.set(roles.map((r) => ({ ...r, id: r.roleId })));
        this.allPermissions.set(perms);
        this.loading.set(false);
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '加载权限数据失败');
        this.loading.set(false);
      });
  }

  onRowClick(role: RoleRowView): void {
    if (!this.auth.hasPermission(PERMISSIONS.ROLE_VIEW_DETAIL)) return;
    this.selectedRoleId.set(role.roleId);
    this.selectedRolePermissionIds.set(new Set());
    this.baselinePermissionIds.set(new Set());
    this.pendingClose.set(false);
    this.showDetailModal.set(true);
    this.roleLoading.set(true);
    this.permApi
      .getRolePermissions(role.roleId)
      .then((ids) => {
        const set = new Set(ids);
        this.selectedRolePermissionIds.set(set);
        this.baselinePermissionIds.set(new Set(set));
        this.roleLoading.set(false);
      })
      .catch((error) => {
        handleAsyncError(error, this.notification, '获取角色权限失败');
        this.roleLoading.set(false);
      });
  }

  closeDetail(): void {
    this.showDetailModal.set(false);
    this.showUnsavedConfirm.set(false);
    this.pendingClose.set(false);
    this.selectedRoleId.set(null);
    this.selectedRolePermissionIds.set(new Set());
    this.baselinePermissionIds.set(new Set());
  }

  onDiscardRequest(): void {
    this.pendingClose.set(false);
    if (this.hasChanges()) {
      this.showUnsavedConfirm.set(true);
    } else {
      this.closeDetail();
    }
  }

  onCloseRequest(): void {
    this.pendingClose.set(true);
    if (this.hasChanges()) {
      this.showUnsavedConfirm.set(true);
    } else {
      this.closeDetail();
    }
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    this.pendingClose.set(false);
    this.selectedRolePermissionIds.set(new Set(this.baselinePermissionIds()));
    this.closeDetail();
  }

  toggleStatus(role: RoleRowView): void {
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

  promptDelete(role: RoleRowView): void {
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
        this.baselinePermissionIds.set(new Set(this.selectedRolePermissionIds()));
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
