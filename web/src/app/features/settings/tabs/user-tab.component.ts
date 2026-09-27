import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { Subscription } from 'rxjs';
import {  ClrIcon, ClrSpinnerModule , ClrModalModule } from '@clr/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { DataTableComponent, DataGridColumn } from '../../../shared/components/data-table.component';
import { RowActionsComponent } from '../../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../../shared/components/row-action-button.component';
import { DetailFooterButton } from '../../../shared/components/base-list-page.component';
import { UserApiService, UserRow } from '../user-api.service';
import { PermissionApiService } from '../permission-api.service';
import { UserSearchFormComponent, UserSearchParams } from './user-search-form.component';
import { UserDetailContentComponent } from './user-detail-content.component';
import { SearchPanelActionsComponent } from '../../../shared/components/search-panel-actions.component';
import { SearchFilterBarComponent } from '../../../shared/components/search-filter-bar.component';
import { TabActionsDirective } from '../../../shared/components/tab-actions.directive';

interface UserRowWithId extends UserRow {
  id: string;
}

interface DetailInstanceShape {
  headerTitle?: () => string;
  secondaryButtons?: () => DetailFooterButton[];
  isEditing: () => boolean;
  isNew: () => boolean;
  canEdit: () => boolean;
  saving: () => boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onCloseRequest: () => void;
}

const LEGACY_ROLE_MAP: Record<string, string> = {
  ADMIN: 'ROLE_ADMIN',
  USER: 'ROLE_USER',
};

function normalizeRoleCode(code: string): string {
  return LEGACY_ROLE_MAP[code] ?? code;
}

@Component({
  selector: 'app-user-tab',
  standalone: true,
  imports: [
    ClrIcon,
    ClrSpinnerModule,
    DataTableComponent,
    ClrModalModule,
    SearchPanelActionsComponent,
    SearchFilterBarComponent,
    TabActionsDirective,
    UserSearchFormComponent,
    RowActionsComponent,
    RowActionButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  styles: [
    `
      .user-tab {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        gap: var(--app-spacing-4, 1rem);
      }
      .search-panel-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.28);
        z-index: 1040;
      }
      .search-panel {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: 360px;
        background: white;
        border-left: 1px solid var(--cds-global-color-gray-200, #cccccc);
        box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
        z-index: 1050;
        display: flex;
        flex-direction: column;
        animation: user-search-slide-in 0.28s ease-out;
      }
      @keyframes user-search-slide-in {
        from {
          transform: translateX(100%);
        }
        to {
          transform: translateX(0);
        }
      }
      .search-panel-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: var(--app-spacing-4, 1rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .search-panel-header h3 {
        margin: 0;
        font-size: var(--app-h4-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .search-panel-content {
        flex: 1;
        overflow-y: auto;
        padding: var(--app-spacing-4, 1rem);
      }
      .search-panel-footer {
        display: flex;
        justify-content: flex-end;
        gap: var(--app-spacing-2, 0.5rem);
        padding: var(--app-spacing-4, 1rem);
      }
      .table-container {
        flex: 1;
        min-height: 0;
        position: relative;
      }
      .loading-state,
      .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: var(--app-spacing-9, 4rem);
        gap: var(--app-spacing-4, 1rem);
        color: var(--cds-global-color-gray-500, #666666);
      }
      .detail-panel {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: 480px;
        background: white;
        border-left: 1px solid var(--cds-global-color-gray-200, #cccccc);
        box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
        z-index: 1050;
        display: flex;
        flex-direction: column;
      }
      .detail-panel-content {
        flex: 1;
        overflow-y: auto;
      }
      .edit-tag {
        margin-left: 8px;
        font-size: 12px;
        background: var(--cds-alias-status-info-shade, #007cbb);
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        vertical-align: middle;
      }
      /* 用户详情弹窗：高度随内容自适应（覆盖全局 .detail-modal-body 的固定 65vh），内容不足时不出现内部滚动条 */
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
    <ng-template appTabActions>
      @if (auth.hasPermission(PERMISSIONS.USER_CREATE)) {
        <button type="button" class="btn btn-success-outline" (click)="onCreateUser()">
          <cds-icon shape="plus" size="16"></cds-icon>
          新建用户
        </button>
      }
      <button type="button" class="btn btn-outline" (click)="toggleSearchPanel()">
        <cds-icon shape="search" size="16"></cds-icon>
        搜索
      </button>
    </ng-template>

    <ng-template #actionsTpl let-row let-requestDelete="requestDelete">
      <app-row-actions>
        @if (canDeleteRow(row)) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除用户"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
    </ng-template>

    <div class="user-tab">
      @if (showSearchPanel()) {
        <div class="search-panel-overlay" (click)="toggleSearchPanel()"></div>
        <div class="search-panel">
          <div class="search-panel-header">
            <h3>用户搜索</h3>
            <button type="button" class="btn btn-icon" (click)="toggleSearchPanel()">
              <cds-icon shape="close" size="16"></cds-icon>
            </button>
          </div>
          <div class="search-panel-content">
            <app-user-search-form
              [values]="searchParams()"
              [onChange]="onSearchParamChange"
            />
          </div>
          <div class="search-panel-footer">
            <app-search-panel-actions>
              <button type="button" class="btn btn-outline" (click)="resetSearch()">重置</button>
              <button type="button" class="btn btn-primary" (click)="executeSearch()">搜索</button>
            </app-search-panel-actions>
          </div>
        </div>
      }

      <div class="table-container">
        <app-search-filter-bar [activeCount]="activeSearchFilterCount()" (clearAll)="resetSearch()" />
        @if (loading()) {
          <div class="loading-state">
            <clr-spinner clrSmall></clr-spinner>
            <span>加载中...</span>
          </div>
        } @else if (rows().length === 0) {
          <div class="empty-state">
            <cds-icon shape="info-circle" size="48"></cds-icon>
            <p>暂无数据</p>
          </div>
        } @else {
          <app-data-table
            [columns]="columns"
            [data]="rows()"
            [totalItems]="totalItems()"
            [page]="page()"
            [rowsPerPage]="rowsPerPage()"
            [loading]="loading()"
            [selectionType]="'none'"
            [actionColumnTemplate]="actionsTpl"
            [requestDelete]="onRequestDelete"
            [reloadDataFn]="loadData"
            (pageChange)="onPageChange($event)"
            (rowsPerPageChange)="onRowsPerPageChange($event)"
            (rowClick)="onRowClick($event)"
          ></app-data-table>
        }
      </div>

      @if (showDeleteConfirm()) {
        <clr-modal [clrModalOpen]="showDeleteConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="cancelDelete()">
          <h3 class="modal-title">确认删除</h3>
          <div class="modal-body">确定要删除用户「{{ itemToDelete()?.nickname ?? '' }}」吗？此操作不可撤销。</div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" (click)="cancelDelete()">取消</button>
            <button type="button" class="btn btn-primary" (click)="confirmDelete()">删除</button>
          </div>
        </clr-modal>
      }

      @if (showDetailPanel()) {
        <clr-modal
          [clrModalOpen]="showDetailPanel()"
          [clrModalSize]="'md'"
          [clrModalClosable]="true"
          [clrModalPreventClose]="true"
          (clrModalAlternateClose)="onModalClose()"
        >
          <h3 class="modal-title">
            {{ detailInstance()?.headerTitle?.() || '详情' }}
            @if (detailInstance()?.isEditing?.() && !detailInstance()?.isNew?.()) {
              <span class="edit-tag">编辑中</span>
            }
          </h3>
          <div class="modal-body detail-modal-body">
            <ng-container #detailContainer></ng-container>
          </div>
          <div class="modal-footer">
            @for (btn of detailInstance()?.secondaryButtons?.() ?? []; track btn.label) {
              @if (btn.visible?.() ?? true) {
                <button type="button"
                        class="btn"
                        [class.btn-outline]="(btn.style ?? 'outline') === 'outline'"
                        [class.btn-primary]="btn.style === 'primary'"
                        [class.btn-link]="btn.style === 'link'"
                        [disabled]="btn.disabled?.() ?? false"
                        (click)="btn.onClick()">{{ btn.label }}</button>
              }
            }
            @if (detailInstance()?.isEditing?.()) {
               <button type="button" class="btn btn-outline" (click)="detailInstance()!.onCancel()">放弃修改</button>
               <button type="button" class="btn btn-primary"
                       [disabled]="detailInstance()?.saving?.()"
                       (click)="detailInstance()!.onSave()">
                 {{ detailInstance()?.saving?.() ? '保存中...' : (detailInstance()?.isNew?.() ? '创建' : '保存') }}
               </button>
            } @else if (detailInstance()?.canEdit?.()) {
               <button type="button" class="btn btn-primary" (click)="detailInstance()!.onEdit()">编辑</button>
            }
          </div>
        </clr-modal>
      }
    </div>
  `,
})
export class UserTabComponent {
  readonly PERMISSIONS = PERMISSIONS;
  readonly auth = inject(AuthService);
  private readonly userApi = inject(UserApiService);
  private readonly permApi = inject(PermissionApiService);
  private readonly notification = inject(NotificationService);

  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });

  readonly rows = signal<UserRowWithId[]>([]);
  readonly totalItems = signal(0);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly rowsPerPage = signal(15);
  readonly searchParams = signal<UserSearchParams>({ uuid: '', username: '', nickname: '' });
  readonly onSearchParamChange = (v: UserSearchParams): void => {
    this.searchParams.set(v);
  };
  readonly activeSearchFilterCount = computed(() =>
    Object.values(this.searchParams()).filter((v) => v !== '' && v != null).length
  );
  readonly showSearchPanel = signal(false);
  readonly showDeleteConfirm = signal(false);
  readonly itemToDelete = signal<UserRowWithId | null>(null);
  readonly selectedRow = signal<UserRowWithId | null>(null);
  readonly showDetailPanel = signal(false);
  readonly detailInstance = signal<DetailInstanceShape | null>(null);

  private roleNameMap = new Map<string, string>();
  private detailRef?: ComponentRef<UserDetailContentComponent>;
  private detailSub: Subscription | null = null;

  readonly columns: DataGridColumn<UserRowWithId>[] = [
    { id: 'userId', label: 'UUID', field: 'userId', width: '28%' },
    { id: 'username', label: '登录账号', field: 'username', width: '14%' },
    { id: 'nickname', label: '显示名称', field: 'nickname', width: '14%' },
    { id: 'role', label: '角色权限', field: 'role', width: '24%' },
    { id: 'createdAt', label: '创建时间', field: 'createdAt', width: '20%' },
  ];

  constructor() {
    this.permApi.getRoles().then((roles: { code: string; name: string }[]) => {
      const map = new Map<string, string>();
      for (const r of roles) {
        const code = normalizeRoleCode(r.code);
        map.set(code, r.name);
      }
      this.roleNameMap = map;
      this.loadData();
    });

    effect(() => {
      const row = this.selectedRow();
      const container = this.detailContainer();
      this.detailSub?.unsubscribe();
      this.detailSub = null;
      this.detailRef?.destroy();
      this.detailRef = undefined;
      if (container) {
        this.detailRef = container.createComponent(UserDetailContentComponent);
        this.detailRef.setInput('item', row); 
        this.detailInstance.set(this.detailRef.instance);
        const sub = new Subscription(() => {
          this.detailRef?.destroy();
          this.detailRef = undefined;
        });
        this.detailRef.instance.saved.subscribe(() => {
          this.loadData();
        });
        this.detailRef.instance.closed.subscribe(() => this.closeDetail());
        this.detailSub = sub;
      }
    });
  }

  readonly loadData = (): void => {
    this.loading.set(true);
    const params = this.searchParams();
    const currentPage = this.page();
    const size = this.rowsPerPage();

    this.userApi
      .getList({ page: currentPage, size, ...params })
      .then((result: { data: UserRow[]; total: number }) => {
        const mapped = result.data.map((r: UserRow) => ({
          ...r,
          id: r.userId,
          role: this.formatRoleName(normalizeRoleCode(r.role)),
          createdAt: r.createdAt,
        }));
        this.rows.set(mapped);
        this.totalItems.set(result.total);
        this.loading.set(false);
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.loading.set(false);
      });
  };

  private formatRoleName(code: string): string {
    const name = this.roleNameMap.get(code);
    return name ? `${name}（${code}）` : code;
  }

  onPageChange(newPage: number): void {
    this.page.set(newPage);
    this.loadData();
  }

  onRowsPerPageChange(newSize: number): void {
    this.rowsPerPage.set(newSize);
    this.page.set(1);
    this.loadData();
  }

  onRowClick(row: UserRowWithId): void {
    if (this.auth.hasPermission(PERMISSIONS.USER_VIEW_DETAIL)) {
      this.selectedRow.set(row);
      this.showDetailPanel.set(true);
    }
  }

  onCreateUser(): void {
    this.selectedRow.set(null as unknown as UserRowWithId);
    this.showDetailPanel.set(true);
  }

  onModalClose(): void {
    const inst = this.detailInstance();
    if (inst?.onCloseRequest) {
      inst.onCloseRequest();
    } else if (inst?.onCancel) {
      inst.onCancel();
    } else {
      this.closeDetail();
    }
  }

  closeDetail(): void {
    this.showDetailPanel.set(false);
    this.detailInstance.set(null);
    this.selectedRow.set(null);
    this.detailSub?.unsubscribe();
    this.detailSub = null;
    this.detailRef?.destroy();
    this.detailRef = undefined;
  }

  toggleSearchPanel(): void {
    this.showSearchPanel.update((v) => !v);
  }

  resetSearch(): void {
    this.searchParams.set({ uuid: '', username: '', nickname: '' });
    this.page.set(1);
    this.loadData();
  }

  executeSearch(): void {
    this.showSearchPanel.set(false);
    this.page.set(1);
    this.loadData();
  }

  readonly onRequestDelete = (row: UserRowWithId): void => {
    this.itemToDelete.set(row);
    this.showDeleteConfirm.set(true);
  };

  canDeleteRow(row: UserRowWithId): boolean {
    return this.auth.hasPermission(PERMISSIONS.USER_DELETE)
      && row.userId !== (this.auth.user()?.userId ?? '')
      && !this.isSuperAdminRow(row);
  }

  private isSuperAdminRow(row: UserRowWithId): boolean {
    const m = row.role.match(/（([^（）]+)）$/);
    return normalizeRoleCode(m ? m[1] : row.role) === 'ROLE_ADMIN';
  }

  confirmDelete(): void {
    const item = this.itemToDelete();
    if (!item) return;

    this.userApi
      .delete(item.userId)
      .then(() => {
        this.notification.success('删除成功');
        this.showDeleteConfirm.set(false);
        this.itemToDelete.set(null);
        this.loadData();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
      });
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
    this.itemToDelete.set(null);
  }
}
