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
import { ChangelogApiService, ChangelogRow, ChangelogSearchParams } from './changelog-api.service';
import { ChangelogSearchFormComponent } from './changelog-search-form.component';
import { ChangelogDetailContentComponent } from './changelog-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { ClrIconModule } from '@clr/angular';
import { NotificationService } from '../../core/notify/notification.service';

@Component({
  selector: 'app-changelog-page',
  standalone: true,
  imports: [BaseListPageComponent, ClrIconModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'更新日志'"
      [columns]="columns"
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
      [actionColumnTemplate]="rowActionsTpl()"
    />

    <ng-template #actionsTpl let-row>
      <div class="action-buttons">
        @if (auth.hasPermission('changelog:update')) {
          @if (row.status === '完成') {
            <button class="btn btn-icon btn-warning" title="取消完成" (click)="toggleStatus(row); $event.stopPropagation()">
              <cds-icon shape="close" size="16"></cds-icon>
            </button>
          } @else {
            <button class="btn btn-icon btn-success" title="标记为完成" (click)="toggleStatus(row); $event.stopPropagation()">
              <cds-icon shape="check-circle" size="16"></cds-icon>
            </button>
          }
        }
        @if (auth.hasPermission('changelog:delete')) {
          <button class="btn btn-icon btn-danger" title="删除" (click)="onDelete(row); $event.stopPropagation()">
            <cds-icon shape="trash" size="16"></cds-icon>
          </button>
        }
      </div>
    </ng-template>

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
      <span class="cell-tooltip" [title]="row.updateContent">{{ row.updateContent }}</span>
    </ng-template>
  `,
  styles: [`
    :host { display: block; }
    .action-buttons { display: flex; gap: 4px; align-items: center; }
    .btn-success { color: var(--cds-alias-status-success-shade); }
    .btn-warning { color: var(--cds-alias-status-warning-shade); }
    .btn-danger { color: var(--cds-alias-status-danger-shade); }
    .btn-icon { background: none; border: none; cursor: pointer; padding: 2px; min-width: auto; min-height: auto; }
    .btn-icon:hover { opacity: 0.7; }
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

  readonly rowActionsTpl = viewChild<TemplateRef<{ $implicit: ChangelogRow }>>('actionsTpl');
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
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '200px' },
    { id: 'updateType', label: '更新类型', field: 'updateType', width: '100px' },
    { id: 'status', label: '状态', width: '80px' },
    { id: 'updateTime', label: '发布时间', width: '100px' },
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

  async toggleStatus(row: ChangelogRow): Promise<void> {
    try {
      if (row.status === '完成') {
        await this.api.markAsPending(row.id);
        this.notification.success('已取消完成');
      } else {
        await this.api.markAsCompleted(row.id);
        this.notification.success('已标记为完成');
      }
    } catch {
      this.notification.error('操作失败');
    }
  }

  async onDelete(row: ChangelogRow): Promise<void> {
    if (confirm('确定删除此记录？')) {
      try {
        await this.api.deleteById(row.id);
        this.notification.success('删除成功');
      } catch {
        this.notification.error('删除失败');
      }
    }
  }
}
