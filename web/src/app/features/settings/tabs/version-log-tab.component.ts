import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  TemplateRef,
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
import { TooltipCellComponent } from '../../../shared/components/tooltip-cell.component';
import { SETTINGS_CONTEXT, SettingsAction, SettingsContext } from '../../../shared/components/settings-context';
import { VersionLogApiService, VersionLogRow } from '../version-log-api.service';
import { VersionLogSearchFormComponent, VersionLogSearchParams } from './version-log-search-form.component';
import { VersionLogDetailContentComponent } from './version-log-detail-content.component';

@Component({
  selector: 'app-version-log-tab',
  standalone: true,
  imports: [
    ClrIcon,
    ClrSpinnerModule,
    DataTableComponent,
    TooltipCellComponent,
    ClrModalModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .version-log-tab {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-4, 1rem);
      }
      .toolbar {
        display: flex;
        justify-content: flex-end;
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
        width: 560px;
        max-width: 92vw;
        background: var(--cds-global-color-gray-0, #ffffff);
        border-left: 1px solid var(--cds-global-color-gray-200, #cccccc);
        box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
        z-index: 1050;
        display: flex;
        flex-direction: column;
      }
      .detail-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .detail-panel-header h3 {
        margin: 0;
        font-size: var(--app-h5-font-size, 1rem);
      }
      .detail-panel-actions {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .detail-panel-content {
        flex: 1;
        overflow-y: auto;
        padding: var(--app-spacing-4, 1rem);
      }
      .search-section {
        background: var(--cds-global-color-gray-50, #fafafa);
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .search-footer {
        display: flex;
        justify-content: flex-end;
        gap: var(--app-spacing-2, 0.5rem);
        padding: 0 var(--app-spacing-4, 1rem) var(--app-spacing-3, 0.75rem);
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
    <div class="version-log-tab">
      <div class="toolbar">
        @if (canCreate()) {
          <button type="button" class="btn btn-primary btn-sm" (click)="onCreate()">
            <cds-icon shape="plus" size="16"></cds-icon>
            新建版本日志
          </button>
        }
      </div>

      <div class="search-section">
        <div #searchFormContainer></div>
        <div class="search-footer">
          <button type="button" class="btn btn-outline btn-sm" (click)="resetSearch()">重置</button>
          <button type="button" class="btn btn-primary btn-sm" (click)="executeSearch()">搜索</button>
        </div>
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
          <div class="modal-body">确定要删除版本「{{ itemToDelete()?.version ?? '' }}」吗？此操作不可撤销。</div>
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

    <ng-template #logContentTpl let-row>
      <app-tooltip-cell [content]="row.logContent" [isHtml]="true"></app-tooltip-cell>
    </ng-template>
  `,
})
export class VersionLogTabComponent {
  private readonly api = inject(VersionLogApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly settingsCtx = inject<SettingsContext | null>(SETTINGS_CONTEXT, { optional: true });

  readonly searchFormContainer = viewChild<ViewContainerRef>('searchFormContainer');
  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });
  readonly logContentTpl = viewChild<TemplateRef<{ $implicit: VersionLogRow }>>('logContentTpl');

  readonly rows = signal<VersionLogRow[]>([]);
  readonly totalItems = signal(0);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly rowsPerPage = signal(15);
  readonly searchParams = signal<VersionLogSearchParams>({
    version: '',
    startTime: '',
    endTime: '',
    logContent: '',
  });
  readonly showDeleteConfirm = signal(false);
  readonly itemToDelete = signal<VersionLogRow | null>(null);
  readonly selectedRow = signal<VersionLogRow | null>(null);
  readonly showDetailPanel = signal(false);
  readonly detailInstance = signal<any>(null);

  private searchFormRef?: ComponentRef<VersionLogSearchFormComponent>;
  private detailRef?: ComponentRef<VersionLogDetailContentComponent>;
  private detailSub: Subscription | null = null;

  readonly columns: DataGridColumn<VersionLogRow>[] = [
    { id: 'version', label: '版本号', field: 'version', width: '15%' },
    { id: 'buildDate', label: '构建日期', field: 'buildDate', width: '18%' },
    { id: 'logContent', label: '日志', template: undefined },
  ];

  constructor() {
    effect(() => {
      const tpl = this.logContentTpl();
      if (tpl && this.columns[2].template !== tpl) {
        this.columns[2].template = tpl;
      }
    });

    effect(() => {
      const container = this.searchFormContainer();
      if (container && !this.searchFormRef) {
        this.searchFormRef = container.createComponent(VersionLogSearchFormComponent);
        this.searchFormRef.setInput('values', this.searchParams());
        this.searchFormRef.setInput('onChange', (v: VersionLogSearchParams) => {
          this.searchParams.set(v);
        });
      }
    });

    effect(() => {
      this.selectedRow();
      const container = this.detailContainer();
      if (!container) return;
      this.detailSub?.unsubscribe();
      this.detailSub = null;
      this.detailRef?.destroy();
      this.detailRef = undefined;
      if (this.showDetailPanel()) {
        this.detailRef = container.createComponent(VersionLogDetailContentComponent);
        this.detailRef.setInput('item', this.selectedRow());
        this.detailRef.instance.saved.subscribe(() => {
          this.closeDetail();
          this.loadData();
        });
        this.detailRef.instance.closed.subscribe(() => this.closeDetail());
      }
    });

    this.registerActions();
    this.loadData();
  }

  readonly canCreate = () => this.auth.hasPermission('version_log:create');
  readonly canDelete = () => this.auth.hasPermission('version_log:delete');

  private registerActions(): void {
    if (!this.settingsCtx) return;
    const actions: SettingsAction[] = [];
    if (this.canCreate()) {
      actions.push({
        id: 'version-log-create',
        label: '新建版本日志',
        icon: 'plus',
        handler: () => this.onCreate(),
      });
    }
    this.settingsCtx.registerActions(actions);
  }

  loadData(): void {
    this.loading.set(true);
    const params = this.searchParams();

    this.api
      .getList({
        page: this.page(),
        pageSize: this.rowsPerPage(),
        version: params.version || undefined,
        startTime: params.startTime || undefined,
        endTime: params.endTime || undefined,
        logContent: params.logContent || undefined,
      })
      .then((result) => {
        this.rows.set(result.data);
        this.totalItems.set(result.total);
        this.loading.set(false);
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.loading.set(false);
      });
  }

  executeSearch(): void {
    this.page.set(1);
    this.loadData();
  }

  resetSearch(): void {
    this.searchParams.set({ version: '', startTime: '', endTime: '', logContent: '' });
    this.page.set(1);
    this.loadData();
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

  onRowClick(row: VersionLogRow): void {
    if (!this.auth.hasPermission('version_log:view_detail')) return;
    this.selectedRow.set(row);
    this.showDetailPanel.set(true);
  }

  onCreate(): void {
    this.selectedRow.set(null);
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

  requestDelete(row: VersionLogRow): void {
    this.itemToDelete.set(row);
    this.showDeleteConfirm.set(true);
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
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
      });
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
    this.itemToDelete.set(null);
  }
}
