import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';
import { TodosApiService, TodoRow, TodoSearchParams } from './todos-api.service';
import { TodoSearchFormComponent } from './todo-search-form.component';
import { TodoDetailContentComponent } from './todo-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { TooltipCellComponent } from '../../shared/components/tooltip-cell.component';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';
import { GoNullTimePipe } from '../../shared/pipes/go-null-time.pipe';
import { handleAsyncError } from '../../shared/utils/error-handler';

@Component({
  selector: 'app-todos-page',
  standalone: true,
  imports: [
    CommonModule,
    BaseListPageComponent,
    TooltipCellComponent,
    RowActionsComponent,
    RowActionButtonComponent,
    GoNullTimePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #actionsTpl let-row let-requestDelete="requestDelete" let-reloadData="reloadData">
      <app-row-actions>
        @if (auth.hasPermission('todo:update')) {
          <app-row-action-btn
            icon="note-edit"
            title="编辑"
            ariaLabel="编辑待办事项"
            (btnClick)="baseList.onRowClick(row)"
          ></app-row-action-btn>

          <app-row-action-btn
            [icon]="row.status === '完成' ? 'undo' : 'check'"
            [title]="row.status === '完成' ? '重置为挂起' : '标记为完成'"
            [ariaLabel]="row.status === '完成' ? '重置为挂起' : '标记为完成'"
            [colorClass]="row.status === '完成' ? 'row-action-btn--warning' : 'row-action-btn--success'"
            (btnClick)="toggleStatus(row, reloadData)"
          ></app-row-action-btn>
        }

        @if (auth.hasPermission('todo:delete')) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除待办事项"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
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

    <ng-template #contentTpl let-row>
      <app-tooltip-cell [content]="row.content" [isHtml]="true" />
    </ng-template>

    <ng-template #timeTpl let-row>
      <span>{{ row.createdAt | goNullTime }}</span>
    </ng-template>

    <app-base-list-page
      #baseList
      [title]="'待办事项'"
      [columns]="columns"
      [actionColumnTemplate]="actionsTpl"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [fetchDetail]="fetchDetailFn"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('todo:create')"
      [canDelete]="auth.hasPermission('todo:delete')"
      [canViewDetail]="auth.hasPermission('todo:view_detail')"
      [canExport]="false"
    />
  `
})
export class TodosPageComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(TodosApiService);
  private readonly notification = inject(NotificationService);

  @ViewChild('baseList') baseList!: BaseListPageComponent<TodoRow, TodoSearchParams>;
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: TodoRow }>;
  @ViewChild('contentTpl', { static: true }) contentTpl!: TemplateRef<{ $implicit: TodoRow }>;
  @ViewChild('timeTpl', { static: true }) timeTpl!: TemplateRef<{ $implicit: TodoRow }>;

  readonly SearchFormType = TodoSearchFormComponent;
  readonly DetailType = TodoDetailContentComponent;

  readonly initialParams: TodoSearchParams = {
    customerName: '',
    status: '',
    keyword: ''
  };

  columns: DataGridColumn<TodoRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: TodoSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '22%' },
      { id: 'status', label: '完成状态', template: this.statusTpl, width: '12%' },
      { id: 'createdAt', label: '创建时间', template: this.timeTpl, width: '16%' },
      { id: 'content', label: '待办内容', template: this.contentTpl }
    ];
  }

  toggleStatus(row: TodoRow, reloadData?: () => void): void {
    const nextStatus = row.status === '完成' ? '挂起' : '完成';
    this.api.toggleStatus(row.id, nextStatus, row.version)
      .then(() => {
        this.notification.success(nextStatus === '完成' ? '已标记为完成' : '已恢复为挂起');
        if (reloadData) reloadData();
        else this.baseList?.loadData();
      })
      .catch((err: unknown) => handleAsyncError(err, this.notification, '状态切换失败'));
  }
}
