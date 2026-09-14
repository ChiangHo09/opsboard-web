import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
  TemplateRef,
  effect,
} from '@angular/core';
import { DatePipe } from '@angular/common';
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

@Component({
  selector: 'app-changelog-page',
  standalone: true,
  imports: [BaseListPageComponent, DatePipe, StripHtmlPipe, RowActionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #actionsTpl let-row let-requestDelete="requestDelete" let-openDetail="openDetail" let-reloadData="reloadData">
      <app-row-actions
        [showCustom]="auth.hasPermission('changelog:update')"
        [customIcon]="row.status === '完成' ? 'minus-circle' : 'success-standard'"
        [customTitle]="row.status === '完成' ? '取消完成' : '标记为完成'"
        [customColorClass]="row.status === '完成' ? 'row-action-btn--warning' : 'row-action-btn--success'"
        (customClick)="toggleStatus(row, reloadData)"
        [showToggle]="auth.hasPermission('changelog:update')"
        [toggleIcon]="'pencil'"
        [toggleTitle]="'编辑'"
        [toggleColorClass]="'row-action-btn--action'"
        (toggleClick)="openDetail?.(row)"
        [showDelete]="auth.hasPermission('changelog:delete')"
        [deleteTitle]="'删除'"
        [deleteAriaLabel]="'删除更新日志'"
        (deleteClick)="requestDelete?.(row)"
      />
    </ng-template>

    <app-base-list-page
      [title]="'更新日志'"
      [columns]="columns"
      [actionColumnTemplate]="actionsTpl"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('changelog:create')"
      [canDelete]="auth.hasPermission('changelog:delete')"
      [canViewDetail]="auth.hasPermission('changelog:view_detail')"
      [canExport]="auth.hasPermission('changelog:export')"
    />

    <ng-template #statusTpl let-row>
      @if (row.status === '完成') {
        <span class="tag tag-success">完成</span>
      } @else if (row.status === '挂起') {
        <span class="tag tag-warning">挂起</span>
      } @else {
        <span class="tag">{{ row.status || '未知' }}</span>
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
    .tag {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: var(--app-p2-font-size);
      line-height: 18px;
      font-weight: var(--cds-alias-typography-font-weight-medium);
    }
    .tag-success {
      background-color: var(--app-color-success-50, #e3f8e5);
      color: var(--cds-alias-status-success-dark, #266900);
    }
    .tag-warning {
      background-color: var(--app-color-warning-50, #fff3cd);
      color: var(--cds-alias-status-warning-dark, #664d03);
    }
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
export class ChangelogPageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ChangelogApiService);
  private readonly notification = inject(NotificationService);

  readonly SearchFormType = ChangelogSearchFormComponent;
  readonly DetailType = ChangelogDetailContentComponent;

  toggleStatus(row: ChangelogRow, reloadData?: () => void): void {
    const isCompleted = row.status === '完成';
    const action = isCompleted ? this.api.markAsPending(row.id) : this.api.markAsCompleted(row.id);
    action.then(() => {
      this.notification.success(isCompleted ? '已取消完成' : '已标记为完成');
      reloadData?.();
    }).catch((err) => handleAsyncError(err, this.notification));
  }

  readonly rowStatusTpl = viewChild<TemplateRef<{ $implicit: ChangelogRow }>>('statusTpl');
  readonly rowTimeTpl = viewChild<TemplateRef<{ $implicit: ChangelogRow }>>('timeTpl');
  readonly rowContentTpl = viewChild<TemplateRef<{ $implicit: ChangelogRow }>>('contentTpl');

  readonly initialParams: ChangelogSearchParams = {
    customerName: '',
    updateType: '',
    status: '',
    startTime: '',
    endTime: '',
    updateContent: ''
  };

  readonly columns: DataGridColumn<ChangelogRow>[] = [
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '22%' },
    { id: 'updateType', label: '更新类型', field: 'updateType', width: '12%' },
    { id: 'status', label: '状态', width: '10%' },
    { id: 'updateTime', label: '发布时间', width: '14%' },
    { id: 'updateContent', label: '更新内容' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ChangelogSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);

  readonly exportFn = (params: ChangelogSearchParams) => this.api.export(params);

  constructor() {
    effect(() => {
      const tpl = this.rowStatusTpl();
      const tpls = this.rowTimeTpl();
      const ct = this.rowContentTpl();
      if (tpl) {
        const col = this.columns.find(c => c.id === 'status');
        if (col) col.template = tpl;
      }
      if (tpls) {
        const col = this.columns.find(c => c.id === 'updateTime');
        if (col) col.template = tpls;
      }
      if (ct) {
        const col = this.columns.find(c => c.id === 'updateContent');
        if (col) col.template = ct;
      }
    });
  }
}
