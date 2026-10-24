import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { ClrIcon } from '@clr/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { ApiError } from '../../../core/http/api-error';
import { NotificationService } from '../../../core/notify/notification.service';
import { TabActionsDirective } from '../../../shared/components/tab-actions.directive';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { DbObjectTreeComponent } from './db-object-tree.component';
import { add as addHistory, HistoryEntry, load as loadHistory } from './query-history';
import { ResultGridComponent } from './result-grid.component';
import { SqlEditorComponent } from './sql-editor.component';
import { SqlToolApiService } from './sql-tool-api.service';
import { TableDetailModalComponent } from './table-detail-modal.component';
import {
  ConnectionInfo,
  MetaResponse,
  OPTIMISTIC_LOCK_CONFLICT_CODE,
  QueryResponse
} from './sql-tool.models';

/** 生成请求标识（crypto.randomUUID 在非安全上下文不可用时降级） */
function createRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * SQL 查询工具 tab 容器：
 * - 左侧数据库对象树（可折叠），右上编辑器、右下结果网格 + 语句历史
 * - 执行携带 requestId，支持取消（/cancel）；成功后写入本地历史
 * - 写操作成功后自动重执行当前语句
 * - 页头放「刷新元数据」按钮（Tab Actions Hoisting）
 */
@Component({
  selector: 'app-sql-tool-tab',
  standalone: true,
  imports: [
    ClrIcon,
    TabActionsDirective,
    SqlEditorComponent,
    DbObjectTreeComponent,
    ResultGridComponent,
    TableDetailModalComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    <ng-template appTabActions>
      <button
        type="button"
        class="btn btn-outline"
        [disabled]="refreshingMeta()"
        (click)="onRefreshMeta()"
      >
        <cds-icon shape="refresh" size="16"></cds-icon>
        {{ refreshingMeta() ? '刷新中…' : '刷新元数据' }}
      </button>
    </ng-template>

    <div class="sql-tool">
      <aside class="tree-pane" [class.tree-pane-collapsed]="treeCollapsed()">
        <div class="pane-header">
          @if (!treeCollapsed()) {
            <span class="pane-title">
              <cds-icon shape="database" size="14"></cds-icon>
              {{ meta()?.database || '数据库对象' }}
            </span>
          }
          <button
            type="button"
            class="btn btn-sm btn-link pane-toggle"
            (click)="treeCollapsed.set(!treeCollapsed())"
            [attr.aria-label]="treeCollapsed() ? '展开对象树' : '折叠对象树'"
            [title]="treeCollapsed() ? '展开对象树' : '折叠对象树'"
          >
            <cds-icon
              shape="angle-double"
              size="14"
              [direction]="treeCollapsed() ? 'right' : 'left'"
            ></cds-icon>
          </button>
        </div>
        @if (!treeCollapsed()) {
          <div class="tree-body">
            <app-db-object-tree [meta]="meta()" (tableDblClick)="onTableDblClick($event)" />
          </div>
        }
      </aside>

      <div class="main-pane">
        <div class="main-toolbar">
          @if (connection(); as conn) {
            <span class="conn-chip" [title]="'连接状态：' + conn.status">
              <cds-icon shape="connect" size="12"></cds-icon>
              {{ conn.database }} @ {{ conn.version }}
            </span>
          }
          <span class="toolbar-spacer"></span>
          <button
            type="button"
            class="btn btn-sm btn-link"
            (click)="historyOpen.set(!historyOpen())"
          >
            <cds-icon shape="history" size="14"></cds-icon>
            语句历史（{{ history().length }}）
          </button>
        </div>

        <app-sql-editor
          class="editor-pane"
          [sql]="sql()"
          [schema]="completionSchema()"
          [running]="running()"
          (sqlChange)="onSqlChange($event)"
          (run)="onRun()"
          (stop)="onStop()"
        />

        @if (errorMessage(); as msg) {
          <div class="sql-error" role="alert">
            <cds-icon shape="exclamation-circle" size="14"></cds-icon>
            <span class="sql-error-text">{{ msg }}</span>
            <button type="button" class="btn btn-sm btn-link" (click)="errorMessage.set(null)">
              关闭
            </button>
          </div>
        }

        <div class="bottom-pane">
          <app-result-grid
            class="grid-pane"
            [response]="response()"
            [loading]="running()"
            [cancelled]="cancelled()"
            [editable]="editable()"
            (reload)="onReload()"
          />

          @if (historyOpen()) {
            <aside class="history-pane">
              <div class="pane-header">
                <span class="pane-title">
                  <cds-icon shape="history" size="14"></cds-icon>
                  语句历史
                </span>
                <button type="button" class="btn btn-sm btn-link" (click)="historyOpen.set(false)">
                  收起
                </button>
              </div>
              @if (history().length === 0) {
                <p class="history-empty">暂无成功执行的语句</p>
              } @else {
                <ul class="history-list">
                  @for (entry of history(); track entry.sql) {
                    <li>
                      <button
                        type="button"
                        class="history-item"
                        [title]="entry.sql"
                        (click)="onPickHistory(entry)"
                      >
                        <span class="history-time">{{ formatTime(entry.executedAt) }}</span>
                        <span class="history-sql">{{ summarize(entry.sql) }}</span>
                      </button>
                    </li>
                  }
                </ul>
              }
            </aside>
          }
        </div>
      </div>
    </div>

    <app-table-detail-modal
      [tableName]="detailTable()"
      [editable]="editable()"
      (closed)="detailTable.set(null)"
    />
  `,
  styles: [
    `
      .sql-tool {
        display: flex;
        flex: 1;
        min-height: 0;
        gap: var(--cds-global-space-3, 0.375rem);
      }
      .tree-pane {
        display: flex;
        flex-direction: column;
        flex: 0 0 280px;
        min-height: 0;
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        overflow: hidden;
      }
      .tree-pane-collapsed {
        flex-basis: 2rem;
      }
      /* 折叠态：2rem 窄条内纵向排列，按钮全宽居中，清除横向 header 的边框与内边距残留 */
      .tree-pane-collapsed .pane-header {
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 0;
        padding: var(--cds-global-space-3, 0.375rem) 0;
        border-bottom: none;
      }
      .tree-pane-collapsed .pane-toggle,
      .tree-pane-collapsed .pane-header .btn {
        display: flex;
        width: 100%;
        min-width: 0;
        padding: 0;
        align-items: center;
        justify-content: center;
      }
      .tree-body {
        flex: 1;
        min-height: 0;
        /* 滚动由 app-db-object-tree 内部 .tree-scroll 负责，此处隐藏避免双滚动条 */
        overflow: hidden;
        padding: var(--cds-global-space-3, 0.375rem);
      }
      .pane-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--cds-global-space-2, 0.25rem);
        padding: var(--cds-global-space-2, 0.25rem) var(--cds-global-space-3, 0.375rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
        background: var(--cds-global-color-gray-100, #ececec);
        flex-shrink: 0;
      }
      .pane-title {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        font-size: var(--app-p3-font-size, 0.8rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        color: var(--cds-global-color-gray-800, #3c3c3c);
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .pane-header .btn {
        margin: 0;
        padding: 0 var(--cds-global-space-2, 0.25rem);
      }
      /* 收起按钮：Clarity .btn 默认 min-width 是一整块宽按钮，图标居中后会离右缘很远，
         视觉上像「靠左」。重置为图标尺寸，保留紧凑点击区并贴右缘 */
      .pane-header .pane-toggle {
        margin: 0 0 0 auto;
        padding: 0;
        min-width: 0;
        width: 1.25rem;
        height: 1.25rem;
        flex-shrink: 0;
      }
      .main-pane {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
        min-height: 0;
        gap: var(--cds-global-space-3, 0.375rem);
      }
      .main-toolbar {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        flex-wrap: wrap;
      }
      .main-toolbar .btn {
        margin: 0;
      }
      .toolbar-spacer {
        flex: 1;
      }
      .conn-chip {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        font-family: var(--app-font-mono, monospace);
        font-size: var(--app-caption-font-size, 0.65rem);
        padding: 0.05rem 0.4rem;
        border-radius: 0.2rem;
        background: var(--cds-global-color-gray-100, #ececec);
        color: var(--cds-global-color-gray-700, #555555);
      }
      .editor-pane {
        flex: 0 0 240px;
        min-height: 0;
      }
      .sql-error {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        padding: var(--cds-global-space-2, 0.25rem) var(--cds-global-space-3, 0.375rem);
        border: 1px solid var(--cds-global-color-red-300, #e6aaa4);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: var(--cds-global-color-red-50, #fce9e7);
        color: var(--cds-global-color-red-800, #7a1d00);
        font-size: var(--app-p3-font-size, 0.8rem);
      }
      .sql-error-text {
        flex: 1;
        min-width: 0;
        word-break: break-word;
      }
      .bottom-pane {
        display: flex;
        flex: 1;
        min-height: 0;
        gap: var(--cds-global-space-3, 0.375rem);
      }
      .grid-pane {
        flex: 1;
        min-width: 0;
        min-height: 0;
      }
      .history-pane {
        display: flex;
        flex-direction: column;
        flex: 0 0 260px;
        min-height: 0;
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        overflow: hidden;
      }
      .history-list {
        list-style: none;
        margin: 0;
        padding: 0;
        overflow: auto;
        flex: 1;
        min-height: 0;
      }
      .history-item {
        display: flex;
        flex-direction: column;
        gap: 0.1rem;
        width: 100%;
        text-align: left;
        border: none;
        border-bottom: 1px solid var(--cds-global-color-gray-100, #ececec);
        background: transparent;
        padding: var(--cds-global-space-2, 0.25rem) var(--cds-global-space-3, 0.375rem);
        cursor: pointer;
      }
      .history-item:hover {
        background: var(--cds-global-color-blue-50, #e8f4fa);
      }
      .history-time {
        font-size: var(--app-caption-font-size, 0.6rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .history-sql {
        font-family: var(--app-font-mono, monospace);
        font-size: var(--app-p3-font-size, 0.7rem);
        color: var(--cds-global-color-gray-800, #3c3c3c);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .history-empty {
        margin: 0;
        padding: var(--cds-global-space-4, 0.6rem);
        font-size: var(--app-p3-font-size, 0.75rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
    `
  ]
})
export class SqlToolTabComponent {
  private readonly api = inject(SqlToolApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly sql = signal('');
  readonly response = signal<QueryResponse | null>(null);
  readonly running = signal(false);
  readonly cancelled = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly meta = signal<MetaResponse | null>(null);
  readonly connection = signal<ConnectionInfo | null>(null);
  readonly refreshingMeta = signal(false);

  readonly treeCollapsed = signal(false);
  readonly historyOpen = signal(false);
  readonly history = signal<HistoryEntry[]>([]);

  /** 表详情弹窗当前展示的表名（null = 关闭） */
  readonly detailTable = signal<string | null>(null);

  /** 执行中的请求标识（取消后置空，用于丢弃迟到的响应） */
  private activeRequestId: string | null = null;

  /** 结果可编辑：后端判定 + 前端 sql:edit 权限双重约束 */
  readonly editable = computed(
    () => this.response()?.editable === true && this.auth.hasPermission(PERMISSIONS.SQL_EDIT)
  );

  /** 编辑器智能补全结构：表名 -> 列名列表（来自元数据缓存） */
  readonly completionSchema = computed<Record<string, string[]>>(() => {
    const meta = this.meta();
    if (!meta) return {};
    const schema: Record<string, string[]> = {};
    for (const table of meta.tables) {
      schema[table.name] = table.columns.map((column) => column.name);
    }
    return schema;
  });

  constructor() {
    // 历史按用户隔离：登录用户变化时重新加载
    effect(() => {
      const userId = this.auth.user()?.userId ?? '';
      this.history.set(userId ? loadHistory(userId) : []);
    });

    void this.loadMeta();
    void this.loadConnection();
  }

  onSqlChange(value: string): void {
    this.sql.set(value);
  }

  onTableDblClick(name: string): void {
    this.detailTable.set(name);
  }

  onPickHistory(entry: HistoryEntry): void {
    this.sql.set(entry.sql);
  }

  /** 执行当前 SQL（携带 requestId，便于取消） */
  async onRun(): Promise<void> {
    const text = this.sql().trim();
    if (!text || this.running()) return;

    const requestId = createRequestId();
    this.activeRequestId = requestId;
    this.running.set(true);
    this.cancelled.set(false);
    this.errorMessage.set(null);

    try {
      const res = await this.api.executeQuery({ sql: text, requestId });
      if (this.activeRequestId !== requestId) return;
      this.response.set(res);
      this.rememberSql(text);
    } catch (error) {
      // 用户主动取消导致的失败不提示
      if (this.cancelled() || this.activeRequestId !== requestId) return;
      this.response.set(null);
      this.errorMessage.set(this.describeError(error));
    } finally {
      if (this.activeRequestId === requestId) {
        this.activeRequestId = null;
        this.running.set(false);
      }
    }
  }

  /** 停止执行中的查询 */
  async onStop(): Promise<void> {
    const requestId = this.activeRequestId;
    if (!requestId) return;
    this.activeRequestId = null;
    this.running.set(false);
    this.cancelled.set(true);
    this.response.set(null);
    try {
      await this.api.cancel(requestId);
    } catch {
      // 取消接口失败时静默处理，不阻塞界面
    }
  }

  /** 写操作成功后重执行当前语句，刷新结果 */
  onReload(): void {
    void this.onRun();
  }

  async onRefreshMeta(): Promise<void> {
    if (this.refreshingMeta()) return;
    this.refreshingMeta.set(true);
    try {
      const meta = await this.api.refreshMeta();
      this.meta.set(meta);
      this.notification.success('元数据已刷新');
    } catch (error) {
      handleAsyncError(error, this.notification, '刷新元数据失败');
    } finally {
      this.refreshingMeta.set(false);
    }
  }

  formatTime(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  /** 历史条目摘要：压缩空白并截断 */
  summarize(sql: string): string {
    const flat = sql.replace(/\s+/g, ' ').trim();
    return flat.length > 40 ? `${flat.slice(0, 40)}…` : flat;
  }

  private async loadMeta(): Promise<void> {
    try {
      this.meta.set(await this.api.getMeta());
    } catch {
      // 元数据加载失败不阻塞查询；用户可点「刷新元数据」重试
    }
  }

  private async loadConnection(): Promise<void> {
    try {
      this.connection.set(await this.api.getConnection());
    } catch {
      // 连接信息仅作展示，失败时静默
    }
  }

  private rememberSql(sql: string): void {
    const userId = this.auth.user()?.userId;
    if (!userId) return;
    this.history.set(addHistory(userId, sql));
  }

  private describeError(error: unknown): string {
    if (error instanceof ApiError) {
      if (error.code === OPTIMISTIC_LOCK_CONFLICT_CODE) {
        return '数据已被其他用户修改，请刷新后重试';
      }
      return error.message;
    }
    if (error instanceof Error) return error.message;
    return '查询执行失败';
  }
}
