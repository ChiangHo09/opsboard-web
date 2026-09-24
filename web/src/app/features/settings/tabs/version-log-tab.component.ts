import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  TemplateRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ClrIcon, ClrSpinnerModule, ClrModalModule } from '@clr/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { DataTableComponent, DataGridColumn } from '../../../shared/components/data-table.component';
import { DetailFooterButton } from '../../../shared/components/base-list-page.component';
import { TooltipCellComponent } from '../../../shared/components/tooltip-cell.component';
import { VersionLogApiService, VersionLogRow } from '../version-log-api.service';
import { VersionLogSearchFormComponent, VersionLogSearchParams } from './version-log-search-form.component';
import { VersionLogDetailContentComponent } from './version-log-detail-content.component';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';
import { SearchPanelActionsComponent } from '../../../shared/components/search-panel-actions.component';
import { SearchFilterBarComponent } from '../../../shared/components/search-filter-bar.component';
import { TabActionsDirective } from '../../../shared/components/tab-actions.directive';

interface VersionLogRowWithId extends VersionLogRow {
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

@Component({
  selector: 'app-version-log-tab',
  standalone: true,
  imports: [
    ClrIcon,
    ClrSpinnerModule,
    DataTableComponent,
    ClrModalModule,
    GoNullTimePipe,
    SearchPanelActionsComponent,
    SearchFilterBarComponent,
    TooltipCellComponent,
    TabActionsDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  styles: [
    `
      .version-log-tab {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
        gap: var(--app-spacing-4, 1rem);
      }
      .overview-cards {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--app-spacing-4, 1rem);
        flex-shrink: 0;
      }
      .stat-card {
        background: white;
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-4, 1rem);
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .stat-title {
        color: var(--cds-global-color-gray-600, #555555);
        font-size: 0.75rem;
        font-weight: 500;
        text-transform: uppercase;
      }
      .stat-value {
        font-family: var(--app-font-mono);
        font-size: 1.5rem;
        font-weight: 600;
        color: var(--cds-global-color-gray-900, #000000);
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
        animation: version-search-slide-in 0.28s ease-out;
      }
      @keyframes version-search-slide-in {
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
      .edit-tag {
        margin-left: 8px;
        font-size: 12px;
        background: var(--cds-alias-status-info-shade, #007cbb);
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        vertical-align: middle;
      }
      .table-container {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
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
    `,
  ],
  template: `
    <ng-template appTabActions>
      @if (auth.hasPermission(PERMISSIONS.VERSION_LOG_CREATE)) {
        <button type="button" class="btn btn-success-outline" (click)="onCreateVersion()">
          <cds-icon shape="plus" size="16"></cds-icon>
          新增版本记录
        </button>
      }
      @if (auth.hasPermission(PERMISSIONS.VERSION_LOG_DELETE) && itemToDelete()) {
        <button type="button" class="btn btn-danger" (click)="showDeleteConfirm.set(true)">
          <cds-icon shape="trash" size="16"></cds-icon>
          删除版本
        </button>
      }
      <button type="button" class="btn btn-outline" (click)="toggleSearchPanel()">
        <cds-icon shape="search" size="16"></cds-icon>
        搜索
      </button>
    </ng-template>

    <div class="version-log-tab">
      <div class="overview-cards">
        <div class="stat-card">
          <span class="stat-title">当前版本</span>
          <span class="stat-value">{{ latestVersion() || '暂无' }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-title">最近更新时间</span>
          <span class="stat-value">{{ (latestBuildDate() | goNullTime) || '暂无' }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-title">总更新记录数</span>
          <span class="stat-value">{{ totalItems() }}</span>
        </div>
      </div>

      @if (showSearchPanel()) {
        <div class="search-panel-overlay" (click)="toggleSearchPanel()"></div>
        <div class="search-panel">
          <div class="search-panel-header">
            <h3>版本搜索</h3>
            <button type="button" class="btn btn-icon" (click)="toggleSearchPanel()">
              <cds-icon shape="close" size="16"></cds-icon>
            </button>
          </div>
          <div class="search-panel-content">
            <div #searchFormContainer></div>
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
            <p>暂无版本记录</p>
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
          <div class="modal-body">确定要删除版本「{{ itemToDelete()?.version ?? '' }}」吗？此操作不可撤销。</div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" (click)="cancelDelete()">取消</button>
            <button type="button" class="btn btn-danger" (click)="confirmDelete()">删除</button>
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
            {{ detailInstance()?.headerTitle?.() || '版本详情' }}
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

    <ng-template #logContentTpl let-row>
      <app-tooltip-cell [content]="row.logContent" [isHtml]="true"></app-tooltip-cell>
    </ng-template>

    <ng-template #buildDateTpl let-row>
      <span>{{ row.buildDate | goNullTime }}</span>
    </ng-template>

    <ng-template #createdAtTpl let-row>
      <span>{{ row.createdAt | goNullTime }}</span>
    </ng-template>
  `,
})
export class VersionLogTabComponent implements AfterViewInit {
  readonly PERMISSIONS = PERMISSIONS;
  readonly auth = inject(AuthService);
  private readonly api = inject(VersionLogApiService);
  private readonly notification = inject(NotificationService);

  readonly searchFormContainer = viewChild('searchFormContainer', { read: ViewContainerRef });
  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });
  @ViewChild('logContentTpl', { static: true }) logContentTpl!: TemplateRef<{ $implicit: VersionLogRowWithId }>;
  @ViewChild('buildDateTpl', { static: true }) buildDateTpl!: TemplateRef<{ $implicit: VersionLogRowWithId }>;
  @ViewChild('createdAtTpl', { static: true }) createdAtTpl!: TemplateRef<{ $implicit: VersionLogRowWithId }>;

  readonly rows = signal<VersionLogRowWithId[]>([]);
  readonly totalItems = signal(0);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly rowsPerPage = signal(15);
  readonly searchParams = signal<VersionLogSearchParams>({ version: '', startTime: '', endTime: '', logContent: '' });
  readonly activeSearchFilterCount = computed(() =>
    Object.values(this.searchParams()).filter((v) => v !== '' && v != null).length
  );
  readonly showSearchPanel = signal(false);
  
  readonly latestVersion = signal('');
  readonly latestBuildDate = signal('');
  
  readonly showDeleteConfirm = signal(false);
  readonly itemToDelete = signal<VersionLogRowWithId | null>(null);
  readonly selectedRow = signal<VersionLogRowWithId | null>(null);
  readonly showDetailPanel = signal(false);
  readonly detailInstance = signal<DetailInstanceShape | null>(null);

  private searchFormRef?: ComponentRef<VersionLogSearchFormComponent>;
  private detailRef?: ComponentRef<VersionLogDetailContentComponent>;
  private detailSub: Subscription | null = null;

  columns: DataGridColumn<VersionLogRowWithId>[] = [];

  constructor() {
    this.loadData();

    effect(() => {
      const container = this.searchFormContainer();
      if (container) {
        this.searchFormRef?.destroy();
        this.searchFormRef = container.createComponent(VersionLogSearchFormComponent);
        this.searchFormRef.setInput('values', this.searchParams());
        this.searchFormRef.setInput('onChange', (v: VersionLogSearchParams) => {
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
        this.detailRef = container.createComponent(VersionLogDetailContentComponent);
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

    this.api
      .getList({ page: currentPage, pageSize: size, ...params })
      .then((result) => {
        const mapped = result.data.map((r) => ({
          ...r,
          id: String(r.id),
        }));
        this.rows.set(mapped);
        this.totalItems.set(result.total);
        
        if (currentPage === 1 && mapped.length > 0) {
          this.latestVersion.set(mapped[0].version);
          this.latestBuildDate.set(mapped[0].buildDate);
        } else if (currentPage === 1) {
          this.latestVersion.set('');
          this.latestBuildDate.set('');
        }
        
        this.loading.set(false);
      })
      .catch((error) => {
        handleAsyncError(error, this.notification);
        this.loading.set(false);
      });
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

  onRowClick(row: VersionLogRowWithId): void {
    if (this.auth.hasPermission(PERMISSIONS.VERSION_LOG_VIEW_DETAIL)) {
      this.selectedRow.set(row);
      this.showDetailPanel.set(true);
    }
  }

  onCreateVersion(): void {
    this.selectedRow.set(null as unknown as VersionLogRowWithId);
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
    this.searchParams.set({ version: '', startTime: '', endTime: '', logContent: '' });
    this.page.set(1);
    this.loadData();
  }

  executeSearch(): void {
    this.showSearchPanel.set(false);
    this.page.set(1);
    this.loadData();
  }

  confirmDelete(): void {
    const item = this.itemToDelete();
    if (!item) return;

    this.api
      .delete(item.id)
      .then(() => {
        this.notification.success('删除成功');
        this.showDeleteConfirm.set(false);
        this.itemToDelete.set(null);
        this.loadData();
      })
      .catch((error) => {
        handleAsyncError(error, this.notification);
      });
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
    this.itemToDelete.set(null);
  }

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'version', label: '版本号', field: 'version', width: '20%' },
      { id: 'buildDate', label: '构建日期', template: this.buildDateTpl, width: '20%' },
      { id: 'logContent', label: '日志', template: this.logContentTpl, width: '30%' },
      { id: 'createdAt', label: '记录时间', template: this.createdAtTpl, width: '30%' },
    ];
  }
}
