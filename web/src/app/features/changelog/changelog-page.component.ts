import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  inject,
  ViewChild,
  viewChild,
  TemplateRef,
  effect,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ChangelogApiService, ChangelogRow, ChangelogSearchParams } from './changelog-api.service';
import { ChangelogSearchFormComponent } from './changelog-search-form.component';
import { ChangelogDetailContentComponent } from './changelog-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { StripHtmlPipe } from '../../shared/pipes/strip-html.pipe';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';
import { JumpFilterBarComponent } from '../../shared/components/jump-filter-bar.component';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

@Component({
  selector: 'app-changelog-page',
  standalone: true,
  imports: [BaseListPageComponent, DatePipe, StripHtmlPipe, RowActionsComponent, RowActionButtonComponent, JumpFilterBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #jumpFilterTpl>
      <app-jump-filter-bar
        [jumpId]="jumpId()"
        messagePrefix="当前正在查看特定工单关联的记录"
        jumpIdLabel="记录 ID"
        (clearAll)="onClearJumpId()"
      />
    </ng-template>
    <ng-template #actionsTpl let-row let-requestDelete="requestDelete" let-openDetail="openDetail" let-reloadData="reloadData">
      <app-row-actions>
        @if (auth.hasPermission('changelog:update')) {
          <app-row-action-btn
            [icon]="row.status === '完成' ? 'minus-circle' : 'success-standard'"
            [title]="row.status === '完成' ? '取消完成' : '标记为完成'"
            [colorClass]="row.status === '完成' ? 'row-action-btn--warning' : 'row-action-btn--success'"
            (btnClick)="toggleStatus(row, reloadData)"
          ></app-row-action-btn>
          <app-row-action-btn
            icon="pencil"
            title="编辑"
            colorClass="row-action-btn--action"
            (btnClick)="openDetail?.(row)"
          ></app-row-action-btn>
        }
        @if (auth.hasPermission('changelog:delete')) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除更新日志"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
    </ng-template>

    <app-base-list-page
      [title]="'更新日志'"
      [columns]="columns"
      [actionColumnTemplate]="actionsTpl"
      [filterBar]="jumpFilterTpl"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [fetchDetail]="fetchDetailFn"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('changelog:create')"
      [canDelete]="auth.hasPermission('changelog:delete')"
      [canViewDetail]="auth.hasPermission('changelog:view_detail')"
      [canExport]="auth.hasPermission('changelog:export')"
    />

    <ng-template #updateTypeTpl let-row>
      <span class="label" [class]="getUpdateTypeClass(row.updateType)">
        {{ row.updateTypeName || getUpdateTypeLabel(row.updateType) }}
      </span>
    </ng-template>

    <ng-template #statusTpl let-row>
      @if (row.status === '完成') {
        <span class="label label-success">完成</span>
      } @else if (row.status === '挂起') {
        <span class="label label-warning">挂起</span>
      } @else {
        <span class="label">{{ row.statusName || row.status || '未知' }}</span>
      }
    </ng-template>

    <ng-template #timeTpl let-row>
      {{ row.updateTime | date:'yyyy/MM/dd' }}
    </ng-template>

    <ng-template #contentTpl let-row>
      <span class="cell-tooltip" [title]="row.updateContent | stripHtml">{{ row.updateContent | stripHtml }}</span>
    </ng-template>
  `,
  styles: [`
    :host { display: block; }
    .cell-tooltip {
      display: inline-block;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      vertical-align: middle;
    }
  `],
})
export class ChangelogPageComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ChangelogApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly notification = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly SearchFormType = ChangelogSearchFormComponent;
  readonly DetailType = ChangelogDetailContentComponent;

  /** 「跳转到源」过滤：按记录 ID 精确过滤列表 */
  readonly jumpId = signal<string>('');

  /** 待触发的新建弹窗 */
  readonly pendingNew = signal(false);

  toggleStatus(row: ChangelogRow, reloadData?: () => void): void {
    const isCompleted = row.status === '完成';
    const action = isCompleted ? this.api.markAsPending(row.id) : this.api.markAsCompleted(row.id);
    action.then(() => {
      this.notification.success(isCompleted ? '已取消完成' : '已标记为完成');
      reloadData?.();
    }).catch((err) => handleAsyncError(err, this.notification));
  }

  @ViewChild('updateTypeTpl', { static: true }) updateTypeTpl!: TemplateRef<{ $implicit: ChangelogRow }>;
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: ChangelogRow }>;
  @ViewChild('timeTpl', { static: true }) timeTpl!: TemplateRef<{ $implicit: ChangelogRow }>;
  @ViewChild('contentTpl', { static: true }) contentTpl!: TemplateRef<{ $implicit: ChangelogRow }>;
  readonly listPage = viewChild(BaseListPageComponent);

  private typeMap = new Map<string, SysCodeRow>();

  readonly initialParams: ChangelogSearchParams = {
    customerName: '',
    updateType: '',
    status: '',
    startTime: '',
    endTime: '',
    updateContent: ''
  };

  columns: DataGridColumn<ChangelogRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ChangelogSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, { ...params, id: this.jumpId() || undefined });

  readonly deleteFn = (id: string) => this.api.deleteById(id);

  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  readonly exportFn = (params: ChangelogSearchParams) =>
    this.api.export({ ...params, id: this.jumpId() || undefined });

  onClearJumpId(): void {
    this.jumpId.set('');
    // 静默更新地址栏，移除 query 参数，杜绝路由导航与滚动重置
    const url = window.location.pathname;
    window.history.replaceState(null, '', url);
    this.listPage()?.loadData();
  }

  constructor() {
    this.sysCodeApi.getByType('changelog_type').then((items) => {
      this.typeMap = new Map(items.map((item) => [item.codeValue, item]));
    });

    this.route.queryParams.subscribe((params) => {
      const j = params['jumpId'];
      if (j) {
        this.jumpId.set(j);
      }
      if (params['new'] === '1') {
        this.pendingNew.set(true);
        const url = window.location.pathname;
        window.history.replaceState(null, '', url);
      }
    });

    effect(() => {
      const pending = this.pendingNew();
      const lp = this.listPage();
      if (pending && lp) {
        // 延迟执行，确保 BaseListPage 内部的 viewChild 和 effect 全部就绪
        setTimeout(() => {
          lp.onAddClick();
          this.pendingNew.set(false);
        }, 0);
      }
    });
  }

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '22%' },
      { id: 'updateType', label: '更新类型', width: '12%', template: this.updateTypeTpl },
      { id: 'status', label: '状态', width: '10%', template: this.statusTpl },
      { id: 'updateTime', label: '发布时间', width: '14%', template: this.timeTpl },
      { id: 'updateContent', label: '更新内容', template: this.contentTpl }
    ];
  }

  getUpdateTypeLabel(value: string): string {
    return this.typeMap.get(value)?.codeLabel || value || '未设置';
  }

  getUpdateTypeClass(value: string): string {
    const listClass = this.typeMap.get(value)?.listClass;
    if (listClass) {
      return `label-${listClass}`;
    }
    return 'label-default';
  }
}
