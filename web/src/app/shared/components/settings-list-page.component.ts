import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  Type,
  effect,
  inject,
  InjectionToken,
  input,
  output,
  signal,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ClrIcon, ClrSpinnerModule } from '@clr/angular';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../utils/error-handler';
import { DataTableComponent, DataGridColumn } from './data-table.component';
import { ConfirmDialogComponent } from './confirm-dialog.component';

export interface SettingsContext {
  registerActions: (actions: SettingsAction[]) => void;
  unregisterActions: () => void;
}

export interface SettingsAction {
  id: string;
  label: string;
  icon?: string;
  handler: () => void;
}

export const SETTINGS_CONTEXT = new InjectionToken<SettingsContext>('SETTINGS_CONTEXT');

@Component({
  selector: 'app-settings-list-page',
  standalone: true,
  imports: [ClrIcon, ClrSpinnerModule, DataTableComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="settings-list-page">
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
          [columns]="columns()"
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

      @if (showDeleteConfirm()) {
        <app-confirm-dialog
          [open]="true"
          [title]="'确认删除'"
          [content]="'确定要删除这条记录吗？此操作不可撤销。'"
          [severity]="'warning'"
          [confirmText]="'删除'"
          [cancelText]="'取消'"
          (confirmed)="confirmDelete()"
          (cancelled)="cancelDelete()"
        ></app-confirm-dialog>
      }
    </div>
  `,
  styles: [
    `
      .settings-list-page {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-4, 1rem);
      }
      .loading-state,
      .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: var(--clr-spacing-9, 4rem);
        gap: var(--clr-spacing-4, 1rem);
        color: var(--clr-color-neutral-500, #666666);
      }
    `,
  ],
})
export class SettingsListPageComponent<
  TRow extends { id: string },
  TSearchParams,
> {
  readonly title = input.required<string>();
  readonly columns = input.required<DataGridColumn<TRow>[]>();
  readonly fetchPage = input.required<
    (page: number, rowsPerPage: number, params: TSearchParams) => Promise<{ data: TRow[]; total: number }>
  >();
  readonly deleteItem = input<(id: string) => Promise<void>>();
  readonly DetailContentComponent = input<Type<unknown>>();
  readonly initialSearchParams = input.required<TSearchParams>();

  readonly rowAdded = output<void>();
  readonly detailOpened = output<string>();

  readonly detailContainer = viewChild('detailContainer', { read: ViewContainerRef });

  readonly rows = signal<TRow[]>([]);
  readonly totalItems = signal(0);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly rowsPerPage = signal(15);
  readonly searchParams = signal<TSearchParams>({} as TSearchParams);
  readonly showDeleteConfirm = signal(false);
  readonly itemToDelete = signal<TRow | null>(null);
  readonly selectedRow = signal<TRow | null>(null);
  readonly showDetailPanel = signal(false);

  private readonly notification = inject(NotificationService);
  private readonly appRef = inject(ApplicationRef);
  private detailRef?: ComponentRef<unknown>;

  constructor() {
    effect(() => {
      const params = this.initialSearchParams();
      this.searchParams.set(params);
    });

    let detailSub: Subscription | null = null;
    let detailVersion = 0;
    effect(() => {
      const Component = this.DetailContentComponent();
      const row = this.selectedRow();
      const v = ++detailVersion;
      detailSub?.unsubscribe();
      detailSub = null;
      this.detailRef?.destroy();
      this.detailRef = undefined;
      if (Component && row && this.detailContainer()) {
        this.detailRef = this.detailContainer()!.createComponent(Component);
        this.detailRef.setInput('item', row);
        detailSub = new Subscription(() => {
          if (v === detailVersion) {
            this.detailRef?.destroy();
            this.detailRef = undefined;
          }
        });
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

  private isLoadingData = false;

  loadData(): void {
    if (this.isLoadingData) return;
    this.isLoadingData = true;
    this.loading.set(true);
    const params = this.searchParams();
    const currentPage = this.page();
    const size = this.rowsPerPage();

    try {
      this.fetchPage()(currentPage, size, params)
        .then((result) => {
          this.rows.set(result.data);
          this.totalItems.set(result.total);
          this.loading.set(false);
          this.isLoadingData = false;
          this.appRef.tick();
        })
        .catch((error) => {
          handleAsyncError(error, this.notification);
          this.loading.set(false);
          this.isLoadingData = false;
          this.appRef.tick();
        });
    } catch (error) {
      handleAsyncError(error, this.notification);
      this.loading.set(false);
      this.isLoadingData = false;
    }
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

  onAddClick(): void {
    this.rowAdded.emit();
  }

  onRowClick(row: TRow): void {
    this.selectedRow.set(row);
    this.showDetailPanel.set(true);
  }

  confirmDelete(): void {
    const item = this.itemToDelete();
    const deleter = this.deleteItem();
    if (item && deleter) {
      deleter(item.id)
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
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
    this.itemToDelete.set(null);
  }
}
