import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  effect,
  inject,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { Subscription } from 'rxjs';
import {  ClrIcon, ClrSpinnerModule , ClrModalModule } from '@clr/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { DataTableComponent, DataGridColumn } from '../../../shared/components/data-table.component';
import { UserApiService, UserRow } from '../user-api.service';
import { PermissionApiService } from '../permission-api.service';
import { UserSearchFormComponent, UserSearchParams } from './user-search-form.component';
import { UserDetailContentComponent } from './user-detail-content.component';
import { PageHeaderActionsComponent } from '../../../shared/components/page-header-actions.component';
import { SearchPanelActionsComponent } from '../../../shared/components/search-panel-actions.component';

interface UserRowWithId extends UserRow {
  id: string;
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
  imports: [ClrIcon, ClrSpinnerModule, DataTableComponent, ClrModalModule, PageHeaderActionsComponent, SearchPanelActionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .user-tab {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-4, 1rem);
      }
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .page-title {
        margin: 0;
        font-size: var(--app-h4-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .search-section {
        background: var(--cds-global-color-gray-50, #fafafa);
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        overflow: hidden;
      }
      .search-toggle {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-4, 1rem);
        cursor: pointer;
        font-size: 0.875rem;
        font-weight: 500;
        background: none;
        border: none;
        width: 100%;
        text-align: left;
      }
      .search-toggle:hover {
        background: var(--cds-global-color-gray-100, #f0f0f0);
      }
      .search-toggle cds-icon {
        transition: transform 0.2s ease;
      }
      .search-toggle cds-icon.open {
        transform: rotate(90deg);
      }
      .search-footer {
        padding: 0 var(--app-spacing-4, 1rem) var(--app-spacing-3, 0.75rem);
        border-top: 1px solid var(--cds-global-color-gray-200, #cccccc);
        padding-top: var(--app-spacing-3, 0.75rem);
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
    `,
  ],
  template: `
    <div class="user-tab">
      <div class="page-header">
        <h2 class="page-title">用户管理</h2>
        <app-page-header-actions>
          @if (auth.hasPermission('user:create')) {
            <button type="button" class="btn btn-success-outline" (click)="onCreateUser()">
              <cds-icon shape="plus" size="16"></cds-icon>
              新建用户
            </button>
          }
          @if (auth.hasPermission('user:delete') && itemToDelete()) {
            <button type="button" class="btn btn-danger" (click)="showDeleteConfirm.set(true)">
              <cds-icon shape="trash" size="16"></cds-icon>
              删除用户
            </button>
          }
        </app-page-header-actions>
      </div>

      <div class="search-section">
        <button type="button" class="search-toggle" (click)="toggleSearch()">
          <cds-icon shape="search" size="16"></cds-icon>
          <span>搜索条件</span>
          <cds-icon shape="angle" size="12" [class.open]="showSearch()"></cds-icon>
        </button>
        @if (showSearch()) {
          <div #searchFormContainer></div>
          <div class="search-footer">
            <app-search-panel-actions>
              <button type="button" class="btn btn-outline btn-sm" (click)="resetSearch()">重置</button>
              <button type="button" class="btn btn-primary btn-sm" (click)="executeSearch()">搜索</button>
            </app-search-panel-actions>
          </div>
        }
      </div>

      <div class="table-container">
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
          [clrModalSize]="'lg'"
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
               <button type="button" class="btn btn-outline" (click)="detailInstance().onCancel()">放弃修改</button>
               <button type="button" class="btn btn-primary"
                       [disabled]="detailInstance()?.saving?.()"
                       (click)="detailInstance().onSave()">
                 {{ detailInstance()?.saving?.() ? '保存中...' : (detailInstance()?.isNew?.() ? '创建' : '保存') }}
               </button>
            } @else if (detailInstance()?.canEdit?.()) {
               <button type="button" class="btn btn-primary" (click)="detailInstance().onEdit()">编辑</button>
            }
          </div>
        </clr-modal>
      }
    </div>
  `,
})
export class UserTabComponent {
  readonly auth = inject(AuthService);
  private readonly userApi = inject(UserApiService);
  private readonly permApi = inject(PermissionApiService);
  private readonly notification = inject(NotificationService);

  readonly searchFormContainer = viewChild<ViewContainerRef>('searchFormContainer');
  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });

  readonly rows = signal<UserRowWithId[]>([]);
  readonly totalItems = signal(0);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly rowsPerPage = signal(15);
  readonly searchParams = signal<UserSearchParams>({ uuid: '', username: '', nickname: '' });
  readonly showSearch = signal(false);
  readonly showDeleteConfirm = signal(false);
  readonly itemToDelete = signal<UserRowWithId | null>(null);
  readonly selectedRow = signal<UserRowWithId | null>(null);
  readonly showDetailPanel = signal(false);
  readonly detailInstance = signal<any>(null);

  private roleNameMap = new Map<string, string>();
  private searchFormRef?: ComponentRef<UserSearchFormComponent>;
  private detailRef?: ComponentRef<UserDetailContentComponent>;
  private detailSub: Subscription | null = null;

  readonly columns: DataGridColumn<UserRowWithId>[] = [
    { id: 'uuid', label: 'UUID', field: 'uuid', width: '28%' },
    { id: 'username', label: '登录账号', field: 'username', width: '14%' },
    { id: 'nickname', label: '显示名称', field: 'nickname', width: '14%' },
    { id: 'roleCode', label: '角色权限', field: 'roleCode', width: '12%' },
    { id: 'createdAt', label: '创建时间', field: 'createdAt', width: '14%' },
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
      const container = this.searchFormContainer();
      if (container) {
        this.searchFormRef?.destroy();
        this.searchFormRef = container.createComponent(UserSearchFormComponent);
        this.searchFormRef.setInput('values', this.searchParams());
        this.searchFormRef.setInput('onChange', (v: UserSearchParams) => {
          this.searchParams.set(v);
        });
      }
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
          this.closeDetail();
          this.loadData();
        });
        this.detailRef.instance.closed.subscribe(() => this.closeDetail());
        this.detailSub = sub;
      }
    });
  }

  loadData(): void {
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
          roleCode: this.formatRoleName(normalizeRoleCode(r.roleCode)),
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
  }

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
    if (this.auth.hasPermission('user:view_detail')) {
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

  toggleSearch(): void {
    this.showSearch.update((v) => !v);
  }

  resetSearch(): void {
    this.searchParams.set({ uuid: '', username: '', nickname: '' });
    this.page.set(1);
    this.loadData();
  }

  executeSearch(): void {
    this.page.set(1);
    this.loadData();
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
