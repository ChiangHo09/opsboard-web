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
import { ClrIconModule, ClrSpinnerModule } from '@clr/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { DataTableComponent, DataGridColumn } from '../../../shared/components/data-table.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { SETTINGS_CONTEXT, SettingsAction, SettingsContext } from '../../../shared/components/settings-list-page.component';
import { UserApiService, UserRow } from '../user-api.service';
import { PermissionApiService } from '../permission-api.service';
import { UserSearchFormComponent, UserSearchParams } from './user-search-form.component';
import { UserDetailContentComponent } from './user-detail-content.component';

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
  imports: [ClrIconModule, ClrSpinnerModule, DataTableComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .user-tab {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-4, 1rem);
      }
      .search-section {
        background: var(--clr-color-neutral-50, #fafafa);
        border: 1px solid var(--clr-color-neutral-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        overflow: hidden;
      }
      .search-toggle {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-2, 0.5rem);
        padding: var(--clr-spacing-2, 0.5rem) var(--clr-spacing-4, 1rem);
        cursor: pointer;
        font-size: 0.875rem;
        font-weight: 500;
        background: none;
        border: none;
        width: 100%;
        text-align: left;
      }
      .search-toggle:hover {
        background: var(--clr-color-neutral-100, #f0f0f0);
      }
      .search-toggle cds-icon {
        transition: transform 0.2s ease;
      }
      .search-toggle cds-icon.open {
        transform: rotate(90deg);
      }
      .search-footer {
        display: flex;
        justify-content: flex-end;
        gap: var(--clr-spacing-2, 0.5rem);
        padding: 0 var(--clr-spacing-4, 1rem) var(--clr-spacing-3, 0.75rem);
        border-top: 1px solid var(--clr-color-neutral-200, #cccccc);
        padding-top: var(--clr-spacing-3, 0.75rem);
      }
      .table-container {
        position: relative;
        min-height: 200px;
      }
      .loading-state,
      .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: var(--clr-spacing-9, 4rem);
        gap: var(--clr-spacing-4, 1rem);
        color: var(--clr-color-neutral-600, #666666);
      }
      .detail-panel {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: 480px;
        background: white;
        border-left: 1px solid var(--clr-color-neutral-200, #cccccc);
        box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
        z-index: 100;
        display: flex;
        flex-direction: column;
      }
      .detail-panel-content {
        flex: 1;
        overflow-y: auto;
      }
    `,
  ],
  template: `
    <div class="user-tab">
      <div class="search-section">
        <button type="button" class="search-toggle" (click)="toggleSearch()">
          <cds-icon shape="search" size="16"></cds-icon>
          <span>搜索条件</span>
          <cds-icon shape="angle" size="12" [class.open]="showSearch()"></cds-icon>
        </button>
        @if (showSearch()) {
          <div #searchFormContainer></div>
          <div class="search-footer">
            <button type="button" class="btn btn-outline btn-sm" (click)="resetSearch()">重置</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="executeSearch()">搜索</button>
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
        <app-confirm-dialog
          [open]="true"
          [title]="'确认删除'"
          [content]="'确定要删除用户「' + (itemToDelete()?.nickname ?? '') + '」吗？此操作不可撤销。'"
          [severity]="'warning'"
          [confirmText]="'删除'"
          [cancelText]="'取消'"
          (confirmed)="confirmDelete()"
          (cancelled)="cancelDelete()"
        ></app-confirm-dialog>
      }

      @if (showDetailPanel()) {
        <div class="detail-panel">
          <div class="detail-panel-content" #detailContainer></div>
        </div>
      }
    </div>
  `,
})
export class UserTabComponent {
  private readonly auth = inject(AuthService);
  private readonly userApi = inject(UserApiService);
  private readonly permApi = inject(PermissionApiService);
  private readonly notification = inject(NotificationService);
  private readonly settingsCtx = inject<SettingsContext | null>(SETTINGS_CONTEXT, { optional: true });

  readonly searchFormContainer = viewChild.required<ViewContainerRef>('searchFormContainer');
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

  private roleNameMap = new Map<string, string>();
  private searchFormRef?: ComponentRef<UserSearchFormComponent>;
  private detailRef?: ComponentRef<UserDetailContentComponent>;
  private detailSub: Subscription | null = null;

  readonly columns: DataGridColumn<UserRowWithId>[] = [
    { id: 'uuid', label: 'UUID', field: 'uuid', width: '280px' },
    { id: 'username', label: '登录账号', field: 'username', width: '140px' },
    { id: 'nickname', label: '显示名称', field: 'nickname', width: '140px' },
    { id: 'roleCode', label: '角色权限', field: 'roleCode', width: '120px' },
    { id: 'createdAt', label: '创建时间', field: 'createdAt', width: '140px' },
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
        this.searchFormRef.setInput('onSearch', () => {
          this.page.set(1);
          this.loadData();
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

    this.registerActions();
  }

  private registerActions(): void {
    if (!this.settingsCtx) return;

    const actions: SettingsAction[] = [];

    if (this.auth.hasPermission('user:create')) {
      actions.push({
        id: 'user-create',
        label: '新建用户',
        icon: 'plus',
        handler: () => this.onCreateUser(),
      });
    }

    if (this.auth.hasPermission('user:delete') && this.itemToDelete()) {
      actions.push({
        id: 'user-delete',
        label: '删除用户',
        icon: 'trash',
        handler: () => this.showDeleteConfirm.set(true),
      });
    }

    this.settingsCtx.registerActions(actions);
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

  closeDetail(): void {
    this.showDetailPanel.set(false);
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
