import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import { ClrIcon, ClrModalModule } from '@clr/angular';
import { QueryResponse } from './sql-tool.models';
import { ResultGridComponent } from './result-grid.component';
import { SqlToolApiService } from './sql-tool-api.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { NotificationService } from '../../../core/notify/notification.service';

/** 表详情弹窗：双击表名打开，分页浏览全表；增删改直接复用 ResultGridComponent 的内建能力 */
@Component({
  selector: 'app-table-detail-modal',
  standalone: true,
  imports: [ClrIcon, ClrModalModule, ResultGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <clr-modal
        [clrModalOpen]="open()"
        [clrModalSize]="'xl'"
        [clrModalClosable]="true"
        (clrModalOpenChange)="onModalOpenChange($event)"
      >
        <h3 class="modal-title">
          <cds-icon shape="table" size="18"></cds-icon>
          表数据：{{ tableName() }}
        </h3>
        <div class="modal-body">
          <div class="detail-toolbar">
            <span class="row-count">
              @if (totalRows() !== null) {
                共 {{ totalRows() }} 行
              } @else {
                统计行数中…
              }
            </span>
            <span class="pager">
              <button
                type="button"
                class="btn btn-sm btn-link"
                [disabled]="!hasPrev()"
                (click)="goTo(-1)"
                aria-label="上一页"
              >
                <cds-icon shape="angle" direction="left" size="14"></cds-icon> 上一页
              </button>
              <span class="page-label">第 {{ page() }} 页（每页 {{ pageSize }} 行）</span>
              <button
                type="button"
                class="btn btn-sm btn-link"
                [disabled]="!hasNext()"
                (click)="goTo(1)"
                aria-label="下一页"
              >
                下一页 <cds-icon shape="angle" direction="right" size="14"></cds-icon>
              </button>
            </span>
            <span class="toolbar-spacer"></span>
            <button
              type="button"
              class="btn btn-sm btn-link"
              [disabled]="loading()"
              (click)="load()"
            >
              <cds-icon shape="refresh" size="14"></cds-icon> 刷新
            </button>
          </div>
          <div class="detail-grid-wrap">
            <app-result-grid
              [response]="response()"
              [loading]="loading()"
              [editable]="editable()"
              (reload)="load()"
            />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" (click)="onClose()">关闭</button>
        </div>
      </clr-modal>
    }
  `,
  styles: [
    `
      .modal-title {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
      }
      .detail-toolbar {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-4, 0.5rem);
        padding-bottom: var(--cds-global-space-3, 0.375rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
        margin-bottom: var(--cds-global-space-3, 0.375rem);
        flex-shrink: 0;
      }
      .row-count {
        font-size: var(--app-p3-font-size, 0.8rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .pager {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
      }
      .page-label {
        font-size: var(--app-p3-font-size, 0.8rem);
        color: var(--cds-global-color-gray-700, #555555);
      }
      .toolbar-spacer {
        flex: 1;
      }
      .detail-grid-wrap {
        display: flex;
        flex-direction: column;
        height: calc(72vh - 8rem);
        min-height: 0;
      }
    `
  ]
})
export class TableDetailModalComponent {
  readonly tableName = input<string | null>(null);
  readonly editable = input(false);
  readonly closed = output<void>();

  private readonly api = inject(SqlToolApiService);
  private readonly notification = inject(NotificationService);

  /** 弹窗可见性：由 tableName 驱动。关闭时先经 clrModalOpenChange 复位 _open 再销毁，避免 Clarity 内部状态残留 */
  readonly open = computed(() => this.tableName() !== null);

  /** 每页行数与后端单次查询上限（默认 500）保持一致，带 LIMIT 的语句后端不再改写 */
  readonly pageSize = 500;

  readonly page = signal(1);
  readonly response = signal<QueryResponse | null>(null);
  readonly loading = signal(false);
  readonly totalRows = signal<number | null>(null);

  private loadSeq = 0;

  readonly hasPrev = computed(() => this.page() > 1 && !this.loading());
  readonly hasNext = computed(() => {
    const total = this.totalRows();
    if (total !== null) return this.page() * this.pageSize < total;
    const rc = this.response()?.results?.[0]?.rowCount ?? 0;
    return rc >= this.pageSize;
  });

  constructor() {
    effect(() => {
      const t = this.tableName();
      if (!t) return;
      /* 副作用整体 untracked：load() 同步段读取的 loading/page 不得进入本 effect 依赖，
         否则 loading 翻转会反复重跑 effect、清空数据并重复发请求 */
      untracked(() => {
        this.page.set(1);
        this.totalRows.set(null);
        this.response.set(null);
        void this.load();
        void this.loadCount(t);
      });
    });

    /* 关闭时（tableName 置 null）复位内部状态，避免下次打开残留上一张表的数据 */
    effect(() => {
      const t = this.tableName();
      if (t !== null) return;
      untracked(() => {
        this.page.set(1);
        this.totalRows.set(null);
        this.response.set(null);
        this.loading.set(false);
      });
    });
  }

  /** 翻页：delta 为 -1 / 1 */
  goTo(delta: number): void {
    const next = this.page() + delta;
    if (next < 1 || this.loading()) return;
    this.page.set(next);
    void this.load();
  }

  async load(): Promise<void> {
    const t = this.tableName();
    if (!t || this.loading()) return;
    const seq = ++this.loadSeq;
    this.loading.set(true);
    const offset = (this.page() - 1) * this.pageSize;
    try {
      const res = await this.api.executeQuery({
        sql: `SELECT * FROM \`${t}\` LIMIT ${this.pageSize} OFFSET ${offset}`,
        requestId: createRequestId()
      });
      if (seq !== this.loadSeq) return;
      this.response.set(res);
    } catch (error) {
      if (seq !== this.loadSeq) return;
      handleAsyncError(error, this.notification, '查询表数据失败');
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }

  /** 总行数仅作展示，失败不阻塞分页浏览 */
  private async loadCount(t: string): Promise<void> {
    try {
      const res = await this.api.executeQuery({
        sql: `SELECT COUNT(*) FROM \`${t}\``,
        requestId: createRequestId()
      });
      const raw = res.results?.[0]?.rows?.[0]?.[0];
      const n = typeof raw === 'number' ? raw : Number(raw);
      if (Number.isFinite(n) && n >= 0) this.totalRows.set(n);
    } catch {
      // 静默失败：保持 hasNext 的本页行数兜底判断
    }
  }

  onModalOpenChange(value: boolean): void {
    if (!value) {
      this.onClose();
    }
  }

  onClose(): void {
    this.closed.emit();
  }
}

function createRequestId(): string {
  return `tdm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
