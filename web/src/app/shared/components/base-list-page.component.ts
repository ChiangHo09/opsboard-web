import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  computed,
  DestroyRef,
  Injector,
  Type,
  effect,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  ViewContainerRef
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClrIcon, ClrSpinnerModule } from '@clr/angular';
import { ClrModalModule } from '@clr/angular/modal';
import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { ResponsiveService } from '../../core/layout/responsive.service';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../utils/error-handler';
import { mergeRowsById } from '../utils/row-merge';
import { DataTableComponent, DataGridColumn } from './data-table.component';
export type { DataGridColumn } from './data-table.component';
import { PageHeaderActionsComponent } from './page-header-actions.component';
import { SearchPanelActionsComponent } from './search-panel-actions.component';
import { DetailLoadingComponent } from './detail-loading.component';
import { SearchFilterBarComponent } from './search-filter-bar.component';
import { ErrorBoundaryComponent } from './error-boundary.component';
import { TabActionsDirective, TAB_ACTIONS_CONTEXT } from './tab-actions.directive';

export interface SearchFormContext<T> {
  values: T;
  onChange: (values: T) => void;
}

export interface DetailFooterButton {
  label: string;
  onClick: () => void;
  style?: 'outline' | 'primary' | 'link';
  disabled?: () => boolean;
  visible?: () => boolean;
}

@Component({
  selector: 'app-base-list-page',
  standalone: true,
  imports: [
    ClrIcon,
    ClrSpinnerModule,
    ClrModalModule,
    DataTableComponent,
    PageHeaderActionsComponent,
    SearchPanelActionsComponent,
    DetailLoadingComponent,
    SearchFilterBarComponent,
    ErrorBoundaryComponent,
    NgComponentOutlet,
    NgTemplateOutlet,
    TabActionsDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hoistActionsToPageHeader() && tabActionsAvailable()) {
      <ng-template appTabActions>
        @if (pageHeaderActionsTemplate()) {
          <ng-container *ngTemplateOutlet="pageHeaderActionsTemplate()!"></ng-container>
        } @else {
          @if (canAdd()) {
            <button type="button" class="btn btn-success-outline" (click)="onAddClick()">
              <cds-icon shape="plus" size="16"></cds-icon>
              添加
            </button>
          }
          @if (canExport()) {
            <button type="button" class="btn btn-outline" (click)="onExportClick()">
              <cds-icon shape="download" size="16"></cds-icon>
              导出
            </button>
          }
          @if (SearchFormComponent()) {
            <button type="button" class="btn btn-outline" (click)="toggleSearchPanel()">
              <cds-icon shape="search" size="16"></cds-icon>
              搜索
            </button>
          }
        }
      </ng-template>
    }

    <div class="list-page app-page-wrapper">
      @if (!actionsHoisted()) {
        <div class="page-header">
          <h2 class="page-title">{{ title() }}</h2>
          <app-page-header-actions>
            @if (pageHeaderActionsTemplate()) {
              <ng-container *ngTemplateOutlet="pageHeaderActionsTemplate()!"></ng-container>
            } @else {
              @if (canAdd()) {
                <button type="button" class="btn btn-success-outline" (click)="onAddClick()">
                  <cds-icon shape="plus" size="16"></cds-icon>
                  添加
                </button>
              }
              @if (canExport()) {
                <button type="button" class="btn btn-outline" (click)="onExportClick()">
                  <cds-icon shape="download" size="16"></cds-icon>
                  导出
                </button>
              }
              @if (SearchFormComponent()) {
                <button type="button" class="btn btn-outline" (click)="toggleSearchPanel()">
                  <cds-icon shape="search" size="16"></cds-icon>
                  搜索
                </button>
              }
            }
          </app-page-header-actions>
        </div>
      }

      @if (showSearchPanel()) {
        <div class="search-panel-overlay" (click)="toggleSearchPanel()"></div>
        <div class="search-panel">
          <div class="search-panel-header">
            <h3>{{ title() }}搜索</h3>
            <button type="button" class="btn btn-icon" (click)="toggleSearchPanel()">
              <cds-icon shape="close" size="16"></cds-icon>
            </button>
          </div>
          <div class="search-panel-content">
            @if (showSearchPanel() && SearchFormComponent()) {
              <ng-container
                *ngComponentOutlet="SearchFormComponent()!; inputs: searchFormInputs()"
              ></ng-container>
            }
          </div>
          <div class="search-panel-footer">
            <app-search-panel-actions>
              @if (searchPanelActionsTemplate()) {
                <ng-container *ngTemplateOutlet="searchPanelActionsTemplate()!"></ng-container>
              } @else {
                <button type="button" class="btn btn-outline" (click)="resetSearch()">重置</button>
                <button type="button" class="btn btn-primary" (click)="executeSearch()">搜索</button>
              }
            </app-search-panel-actions>
          </div>
        </div>
      }

      <app-error-boundary #listBoundary (retry)="loadData()">
        <div class="table-container">
          @if (filterBar()) {
            <ng-container *ngTemplateOutlet="filterBar()!"></ng-container>
          }
          <app-search-filter-bar
            [activeCount]="activeSearchFilterCount()"
            (clearAll)="resetSearch()"
          />
          <app-data-table
            [columns]="columns()"
            [data]="rows()"
            [requestDelete]="requestDelete"
            [openDetailRow]="onRowClick.bind(this)"
            [reloadDataFn]="silentReload"
            [totalItems]="totalItems()"
            [page]="page()"
            [rowsPerPage]="rowsPerPage()"
            [loading]="loading()"
            [selectionType]="selectionType()"
            [singleSelected]="selectedRow()"
            [multiSelected]="selectedRows()"
            [actionColumnTemplate]="actionColumnTemplate()"
            (pageChange)="onPageChange($event)"
            (rowsPerPageChange)="onRowsPerPageChange($event)"
            (rowClick)="onRowClick($event)"
          ></app-data-table>
        </div>
      </app-error-boundary>

      @if (showDeleteConfirm()) {
        <clr-modal [clrModalOpen]="showDeleteConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="cancelDelete()">
          <h3 class="modal-title">确认删除</h3>
          <div class="modal-body">确定要删除这条记录吗？此操作不可撤销。</div>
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
            @if (detailInstance()?.titleTemplate?.()) {
              <ng-container *ngTemplateOutlet="detailInstance()!.titleTemplate!()!"></ng-container>
            } @else {
              {{ detailInstance()?.headerTitle?.() || '详情' }}
              @if (detailInstance()?.isEditing?.() && !detailInstance()?.isNew?.()) {
                <span class="edit-tag">编辑中</span>
              }
            }
          </h3>
          <div class="modal-body detail-modal-body">
            @if (detailLoading()) {
              <app-detail-loading></app-detail-loading>
            }
            <app-error-boundary #detailBoundary (retry)="retryDetail()">
              <ng-container #detailContainer></ng-container>
            </app-error-boundary>
          </div>
          <div class="modal-footer">
            @if (detailInstance()?.footerTemplate?.()) {
              <ng-container *ngTemplateOutlet="detailInstance()!.footerTemplate!()!"></ng-container>
            } @else {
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
                <button type="button" class="btn btn-outline" (click)="detailInstance()!.onCancel!()">放弃修改</button>
                <button type="button" class="btn btn-primary"
                        [disabled]="detailInstance()?.saving?.()"
                        (click)="detailInstance()!.onSave!()">
                  {{ detailInstance()?.saving?.() ? '保存中...' : (detailInstance()?.isNew?.() ? '创建' : '保存') }}
                </button>
              } @else if (detailInstance()?.canEdit?.()) {
                <button type="button" class="btn btn-primary" (click)="detailInstance()!.onEdit!()">编辑</button>
              }
            }
          </div>
        </clr-modal>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: flex !important;
        flex-direction: column !important;
        flex: 1 !important;
        min-height: 0 !important;
      }
      .list-page {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-4, 1rem);
        flex: 1 !important;
        min-height: 0 !important;
        overflow: hidden;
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
        animation: slide-in 0.28s ease-out;
      }
      @keyframes slide-in {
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
      .detail-modal-body {
        display: flex !important;
        flex-direction: column !important;
        min-height: 0 !important;
      }
      .table-container {
        position: relative;
        flex: 1 !important;
        min-height: 0 !important;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .edit-tag {
        margin-left: var(--app-spacing-2, 0.5rem);
        font-size: var(--app-p2-font-size, 0.75rem);
        background: var(--cds-alias-status-info-shade, #007cbb);
        color: white;
        padding: 2px 6px;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        vertical-align: middle;
      }
      .loading-state,
      .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        flex: 1;
        padding: var(--app-spacing-9, 4rem);
        gap: var(--app-spacing-4, 1rem);
        color: var(--cds-global-color-gray-500, #666666);
      }
    `
  ]
})
export class BaseListPageComponent<TRow extends { id: string }, TSearchParams extends object> {
  readonly title = input.required<string>();
  readonly columns = input.required<DataGridColumn<TRow>[]>();
  /** 开启后，页头操作按钮通过 TAB_ACTIONS_CONTEXT 提升到外层页面页头右侧；
   *  若外层未提供 context 则回退为页内标题栏渲染，保证按钮不丢失。 */
  readonly hoistActionsToPageHeader = input(false);
  readonly pageHeaderActionsTemplate = input<TemplateRef<unknown> | null | undefined>(null);
  readonly searchPanelActionsTemplate = input<TemplateRef<unknown> | null | undefined>(null);
  readonly actionColumnTemplate = input<
    TemplateRef<{ $implicit: TRow; requestDelete?: (row: TRow) => void; openDetail?: (row: TRow) => void; reloadData?: () => void }> | null | undefined
  >(null);
  readonly fetchPage =
    input.required<
      (
        page: number,
        rowsPerPage: number,
        params: TSearchParams
      ) => Promise<{ data: TRow[]; total: number }>
    >();
  readonly deleteItem = input<(id: string) => Promise<void>>();
  readonly exportData = input<(params: TSearchParams) => Promise<Blob>>();
  readonly SearchFormComponent = input<Type<unknown>>();
  readonly DetailContentComponent = input<Type<unknown>>();
  readonly fetchDetail = input<(id: string) => Promise<TRow | object>>();
  readonly initialSearchParams = input.required<TSearchParams>();
  readonly canAdd = input(true);
  readonly canDelete = input(true);
  readonly canExport = input(true);
  readonly canViewDetail = input(true);
  readonly selectionType = input<'single' | 'multi' | 'none'>('none');
  readonly isMobile = input(false);
  private readonly responsive = inject(ResponsiveService);
  protected readonly effectiveIsMobile = computed(() => this.isMobile() || this.responsive.isMobile());
  /** 开启后，「新建」按钮直接打开空详情面板（传入 item=null），由 DetailContentComponent 自行处理新建 */
  readonly detailForNew = input(false);
  /** 可选：在 page-header 与 table-container 之间渲染的提示条模板（用于「跳转到源」等过滤提示） */
  readonly filterBar = input<TemplateRef<unknown> | null>(null);

  readonly rowAdded = output<void>();
  readonly dataExported = output<Blob>();
  readonly detailOpened = output<string>();

  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });
  readonly listBoundary = viewChild('listBoundary', { read: ErrorBoundaryComponent });
  readonly detailBoundary = viewChild('detailBoundary', { read: ErrorBoundaryComponent });

  private readonly tabActionsContext = inject(TAB_ACTIONS_CONTEXT, { optional: true });

  /** 外层是否存在可接收操作按钮的 tabs 容器（提供 TAB_ACTIONS_CONTEXT） */
  protected readonly tabActionsAvailable = computed(() => this.tabActionsContext != null);
  /** 操作按钮是否已提升到外层页面页头（此时页内不再渲染标题栏） */
  protected readonly actionsHoisted = computed(
    () => this.hoistActionsToPageHeader() && this.tabActionsAvailable()
  );

  readonly rows = signal<TRow[]>([]);
  readonly totalItems = signal(0);
  readonly loading = signal(false);
  readonly initialLoading = signal(true);
  readonly page = signal(1);
  readonly rowsPerPage = signal(15);
  /** 已生效搜索参数：驱动筛选提示条、fetchPage、导出与重置 */
  readonly appliedSearchParams = signal<TSearchParams>({} as TSearchParams);
  /** 搜索面板表单草稿值：仅驱动表单回显，未点击「搜索」前不影响列表 */
  readonly searchFormParams = signal<TSearchParams>({} as TSearchParams);
  readonly activeSearchFilterCount = computed(() => {
    const current = this.appliedSearchParams();
    const initial = this.initialSearchParams();
    return Object.keys(initial as object).filter((key) => {
      const cur = (current as Record<string, unknown>)?.[key];
      const init = (initial as Record<string, unknown>)?.[key];
      return cur !== init && cur !== '' && cur != null;
    }).length;
  });
  readonly hasActiveSearchFilters = computed(() => this.activeSearchFilterCount() > 0);
  readonly showSearchPanel = signal(false);
  readonly showDeleteConfirm = signal(false);
  readonly itemToDelete = signal<TRow | null>(null);
  readonly selectedRow = signal<TRow | null>(null);
  readonly selectedRows = signal<TRow[]>([]);
  readonly showDetailPanel = signal(false);
  readonly detailLoading = signal(false);
  private readonly detailReloadToken = signal(0);
  readonly detailInstance = signal<{
    headerTitle?: () => string;
    titleTemplate?: () => TemplateRef<unknown> | undefined;
    footerTemplate?: () => TemplateRef<unknown> | undefined;
    isEditing?: () => boolean;
    isNew?: () => boolean;
    canEdit?: () => boolean;
    saving?: () => boolean;
    secondaryButtons?: () => DetailFooterButton[];
    onEdit?: () => void;
    onCancel?: () => void;
    onSave?: () => void;
    onCloseRequest?: () => void;
  } | null>(null);

  private readonly notification = inject(NotificationService);
  private readonly appRef = inject(ApplicationRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private queryKeyword: string | null = this.route.snapshot.queryParamMap.get('q');
  private queryStatus: string | null = this.route.snapshot.queryParamMap.get('status');
  private queryStartTime: string | null = this.route.snapshot.queryParamMap.get('startTime');
  private queryEndTime: string | null = this.route.snapshot.queryParamMap.get('endTime');
  private searchFormRef?: ComponentRef<unknown>;
  private detailRef?: ComponentRef<unknown>;
  detailVersion = 0;

  readonly searchFormInputs = computed(() => {
    const values = this.searchFormParams();
    return {
      values: values,
      onChange: (v: TSearchParams) => this.searchFormParams.set(v)
    };
  });

  constructor() {
    effect(() => {
      const params = this.initialSearchParams();
      let initial = { ...params };
      if (this.queryKeyword && Object.prototype.hasOwnProperty.call(params, 'keyword')) {
        initial = { ...initial, keyword: this.queryKeyword } as TSearchParams;
      }
      if (this.queryStatus && Object.prototype.hasOwnProperty.call(params, 'status')) {
        initial = { ...initial, status: this.queryStatus } as TSearchParams;
      }
      if (this.queryStartTime && Object.prototype.hasOwnProperty.call(params, 'startTime')) {
        initial = { ...initial, startTime: this.queryStartTime } as TSearchParams;
      }
      if (this.queryEndTime && Object.prototype.hasOwnProperty.call(params, 'endTime')) {
        initial = { ...initial, endTime: this.queryEndTime } as TSearchParams;
      }
      this.appliedSearchParams.set(initial);
      this.searchFormParams.set(initial);
    });

    let initialQueryEmission = true;
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((map) => {
      if (initialQueryEmission) {
        initialQueryEmission = false;
        return;
      }
      const q = map.get('q');
      const status = map.get('status');
      const startTime = map.get('startTime');
      const endTime = map.get('endTime');
      const params = this.initialSearchParams();
      let changed = false;
      let next = { ...this.appliedSearchParams() };

      if (q && q !== this.queryKeyword && Object.prototype.hasOwnProperty.call(params, 'keyword')) {
        this.queryKeyword = q;
        next = { ...next, keyword: q } as TSearchParams;
        changed = true;
      }
      if (status && status !== this.queryStatus && Object.prototype.hasOwnProperty.call(params, 'status')) {
        this.queryStatus = status;
        next = { ...next, status } as TSearchParams;
        changed = true;
      }
      if (startTime && startTime !== this.queryStartTime && Object.prototype.hasOwnProperty.call(params, 'startTime')) {
        this.queryStartTime = startTime;
        next = { ...next, startTime } as TSearchParams;
        changed = true;
      }
      if (endTime && endTime !== this.queryEndTime && Object.prototype.hasOwnProperty.call(params, 'endTime')) {
        this.queryEndTime = endTime;
        next = { ...next, endTime } as TSearchParams;
        changed = true;
      }

      if (changed) {
        this.appliedSearchParams.set(next);
        this.searchFormParams.set(next);
        this.page.set(1);
        this.loadData();
      }
    });

    let detailSub: Subscription | null = null;
    effect(() => {
      this.detailReloadToken();
      const Component = this.DetailContentComponent();
      const row = this.selectedRow();
      const panelOpen = this.showDetailPanel();
      const fetcher = this.fetchDetail();
      const v = ++this.detailVersion;
      detailSub?.unsubscribe();
      detailSub = null;
      this.detailRef?.destroy();
      this.detailRef = undefined;
      this.detailBoundary()?.reset();
      this.detailLoading.set(Boolean(Component && row && fetcher && panelOpen && !this.effectiveIsMobile()));

      if (!Component || !panelOpen || !this.detailContainer() || this.effectiveIsMobile()) return;

      const createDetail = (item: unknown): void => {
        if (v !== this.detailVersion || !this.showDetailPanel() || !this.detailContainer()) return;
        this.detailLoading.set(false);
        this.detailRef = this.detailContainer()!.createComponent(Component);
        this.detailRef.setInput('item', item);
        const instance = this.detailRef.instance as {
          saved?: { subscribe: (fn: () => void) => void };
          closed?: { subscribe: (fn: () => void) => void };
          headerTitle?: { (): string };
          titleTemplate?: { (): TemplateRef<unknown> | undefined };
          footerTemplate?: { (): TemplateRef<unknown> | undefined };
          isEditing?: { (): boolean };
          isNew?: { (): boolean };
          canEdit?: { (): boolean };
          saving?: { (): boolean };
          secondaryButtons?: { (): DetailFooterButton[] };
          onEdit?: { (): void };
          onCancel?: { (): void };
          onSave?: { (): void };
          onCloseRequest?: { (): void };
        };
        this.detailInstance.set({
          headerTitle: instance.headerTitle?.bind(instance),
          titleTemplate: instance.titleTemplate?.bind(instance),
          footerTemplate: instance.footerTemplate?.bind(instance),
          isEditing: instance.isEditing?.bind(instance),
          isNew: instance.isNew?.bind(instance),
          canEdit: instance.canEdit?.bind(instance),
          saving: instance.saving?.bind(instance),
          secondaryButtons: instance.secondaryButtons?.bind(instance),
          onEdit: instance.onEdit?.bind(instance),
          onCancel: instance.onCancel?.bind(instance),
          onSave: instance.onSave?.bind(instance),
          onCloseRequest: instance.onCloseRequest?.bind(instance),
        });
        instance.saved?.subscribe(() => {
          this.loadData({ silent: true });
        });
        instance.closed?.subscribe(() => {
          this.closeDetail();
          this.loadData({ silent: true });
        });
        detailSub = new Subscription(() => {
          if (v === this.detailVersion) {
            this.detailRef?.destroy();
            this.detailRef = undefined;
          }
        });
        this.appRef.tick();
      };

      if (row && fetcher) {
        this.runBoundarySafe(this.detailBoundary(), async () => {
          try {
            const detail = await fetcher(row.id);
            createDetail(detail);
          } catch (error) {
            if (v !== this.detailVersion || !this.showDetailPanel()) return;
            this.detailLoading.set(false);
            handleAsyncError(error, this.notification, '详情加载失败');
            this.appRef.tick();
            throw error;
          }
        });
      } else {
        // 无 fetchDetail 时把当前行数据作为 item 传入（新建场景 selectedRow 为 null，仍传 null）
        Promise.resolve(row ?? null).then((detail) => createDetail(detail));
      }
    });

    // 首次加载必须等 required inputs 就绪：构造期读取 fetchPage 会抛 NG0950，
    // effect 首次执行发生在输入赋值之后（Angular 官方 signal input 时序）。
    let initialLoadDone = false;
    effect(() => {
      this.fetchPage();
      if (initialLoadDone) return;
      initialLoadDone = true;
      untracked(() => this.loadData());
    });
  }

  /** 单调递增的加载序号：并发时仅最新一次请求的结果写入 rows/totalItems，过期请求不覆盖、不上报兜底 */
  private loadToken = 0;

  private runBoundarySafe(
    boundary: ErrorBoundaryComponent | undefined,
    fn: () => Promise<unknown>
  ): void {
    if (boundary) {
      boundary.runSafe(fn);
    } else {
      fn().catch(() => {});
    }
  }

  loadData(options?: { silent?: boolean }): void {
    const token = ++this.loadToken;
    if (!options?.silent) {
      this.loading.set(true);
    }
    const params = this.appliedSearchParams();
    const currentPage = this.page();
    const size = this.rowsPerPage();

    this.listBoundary()?.reset();
    this.runBoundarySafe(this.listBoundary(), async () => {
      try {
        const result = await this.fetchPage()(currentPage, size, params);
        if (token !== this.loadToken) return;
        this.rows.set(mergeRowsById(this.rows(), result.data));
        this.totalItems.set(result.total);
      } catch (error) {
        if (token !== this.loadToken) return;
        handleAsyncError(error, this.notification);
        throw error;
      } finally {
        if (token === this.loadToken) {
          if (!options?.silent) {
            this.loading.set(false);
          }
          this.initialLoading.set(false);
          this.appRef.tick();
        }
      }
    });
  }

  readonly silentReload = (): void => this.loadData({ silent: true });

  onPageChange(newPage: number): void {
    this.page.set(newPage);
    this.loadData();
  }

  onRowsPerPageChange(newSize: number): void {
    this.rowsPerPage.set(newSize);
    this.page.set(1);
    this.loadData();
  }

  onAddClick(): void {
    if (this.detailForNew() && this.DetailContentComponent()) {
      this.selectedRow.set(null);
      this.showDetailPanel.set(true);
    } else {
      this.rowAdded.emit();
    }
  }

  onExportClick(): void {
    const exporter = this.exportData();
    if (exporter) {
      exporter(this.appliedSearchParams())
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${this.title()}.xlsx`;
          a.click();
          URL.revokeObjectURL(url);
          this.dataExported.emit(blob);
        })
        .catch((error) => {
          handleAsyncError(error, this.notification, '导出失败');
        });
    }
  }

  onRowClick(row: TRow): void {
    if (this.canViewDetail()) {
      if (this.effectiveIsMobile()) {
        this.detailOpened.emit(row.id);
      } else {
        this.selectedRow.set(row);
        this.showDetailPanel.set(true);
      }
    }
  }

  toggleSearchPanel(): void {
    const opening = !this.showSearchPanel();
    if (!opening) {
      this.searchFormParams.set(this.appliedSearchParams());
    }
    this.showSearchPanel.set(opening);
  }

  resetSearch(): void {
    this.queryKeyword = null;
    this.queryStatus = null;
    this.queryStartTime = null;
    this.queryEndTime = null;
    window.history.replaceState(null, '', window.location.pathname);
    const initial = this.initialSearchParams();
    this.appliedSearchParams.set(initial);
    this.searchFormParams.set(initial);
    this.page.set(1);
    this.loadData();
  }

  executeSearch(): void {
    this.appliedSearchParams.set(this.searchFormParams());
    this.showSearchPanel.set(false);
    this.page.set(1);
    this.loadData();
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

  retryDetail(): void {
    this.detailReloadToken.update((v) => v + 1);
  }

  closeDetail(): void {
    this.detailVersion++;
    this.detailLoading.set(false);
    this.detailInstance.set(null);
    this.showDetailPanel.set(false);
    this.selectedRow.set(null);
    if (this.detailRef) {
      this.detailRef.destroy();
      this.detailRef = undefined;
    }
  }

  requestDelete = (row: TRow): void => {
    if (!this.canDelete() || !this.deleteItem()) return;
    this.itemToDelete.set(row);
    this.showDeleteConfirm.set(true);
  };

  confirmDelete(): void {
    const item = this.itemToDelete();
    const deleter = this.deleteItem();
    if (item && deleter) {
      deleter(item.id)
        .then(() => {
          this.notification.success('删除成功');
          this.showDeleteConfirm.set(false);
          this.itemToDelete.set(null);
          this.loadData({ silent: true });
        })
        .catch((error) => {
          handleAsyncError(error, this.notification);
        });
    }
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
    this.itemToDelete.set(null);
  }
}
