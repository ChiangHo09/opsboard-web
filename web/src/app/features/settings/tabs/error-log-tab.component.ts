import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { DataGridColumn } from '../../../shared/components/base-list-page.component';
import { BaseListPageComponent } from '../../../shared/components/base-list-page.component';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { TooltipCellComponent } from '../../../shared/components/tooltip-cell.component';
import { ErrorLogApiService, ErrorLogRow } from '../error-log-api.service';
import { ErrorLogSearchFormComponent, ErrorLogSearchParams } from './error-log-search-form.component';
import { ErrorLogDetailContentComponent } from './error-log-detail-content.component';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';

@Component({
  selector: 'app-error-log-tab',
  standalone: true,
  imports: [
    BaseListPageComponent,
    GoNullTimePipe,
    TooltipCellComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    <ng-template #sourceTpl let-row>
      <span>{{ row.source === 'frontend' ? '前端' : row.source === 'backend' ? '后端' : (row.source || '-') }}</span>
    </ng-template>

    <ng-template #levelTpl let-row>
      @if (row.level === 'error') {
        <span class="label label-danger">错误</span>
      } @else if (row.level === 'warning') {
        <span class="label label-warning">警告</span>
      } @else {
        <span>{{ row.level || '-' }}</span>
      }
    </ng-template>

    <ng-template #messageTpl let-row>
      <app-tooltip-cell [content]="row.message"></app-tooltip-cell>
    </ng-template>

    <ng-template #pageTpl let-row>
      <app-tooltip-cell [content]="row.apiPath || row.url || '-'"></app-tooltip-cell>
    </ng-template>

    <ng-template #userTpl let-row>
      <span>{{ row.userName || row.userId || '-' }}</span>
    </ng-template>

    <ng-template #createdAtTpl let-row>
      <span>{{ row.createdAt | goNullTime : '-' : true }}</span>
    </ng-template>

    <app-base-list-page
      [title]="'错误日志'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [fetchDetail]="fetchDetailFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailContentType"
      [initialSearchParams]="initialParams"
      [canAdd]="false"
      [canDelete]="false"
      [canViewDetail]="hasPermission(PERMISSIONS.SETTINGS_ERRORS)"
      [canExport]="false"
      [hoistActionsToPageHeader]="true"
    />
  `
})
export class ErrorLogTabComponent implements AfterViewInit {
  readonly PERMISSIONS = PERMISSIONS;
  @ViewChild('sourceTpl', { static: true }) sourceTpl!: TemplateRef<{ $implicit: ErrorLogRow }>;
  @ViewChild('levelTpl', { static: true }) levelTpl!: TemplateRef<{ $implicit: ErrorLogRow }>;
  @ViewChild('messageTpl', { static: true }) messageTpl!: TemplateRef<{ $implicit: ErrorLogRow }>;
  @ViewChild('pageTpl', { static: true }) pageTpl!: TemplateRef<{ $implicit: ErrorLogRow }>;
  @ViewChild('userTpl', { static: true }) userTpl!: TemplateRef<{ $implicit: ErrorLogRow }>;
  @ViewChild('createdAtTpl', { static: true }) createdAtTpl!: TemplateRef<{ $implicit: ErrorLogRow }>;

  readonly auth = inject(AuthService);
  private readonly api = inject(ErrorLogApiService);

  readonly hasPermission = (code: string) => this.auth.hasPermission(code);

  readonly SearchFormType = ErrorLogSearchFormComponent;
  readonly DetailContentType = ErrorLogDetailContentComponent;

  readonly initialParams: ErrorLogSearchParams = {
    source: '',
    level: '',
    keyword: '',
    startTime: '',
    endTime: '',
  };

  columns: DataGridColumn<ErrorLogRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ErrorLogSearchParams) =>
    this.api.getList({
      page,
      pageSize: rowsPerPage,
      source: params.source || undefined,
      level: params.level || undefined,
      keyword: params.keyword || undefined,
      startTime: params.startTime || undefined,
      endTime: params.endTime || undefined,
    });

  readonly fetchDetailFn = (id: string) => this.api.getById(id);

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'source', label: '来源', width: '10%', template: this.sourceTpl },
      { id: 'level', label: '级别', width: '10%', template: this.levelTpl },
      { id: 'message', label: '错误消息', template: this.messageTpl },
      { id: 'page', label: '页面/接口', width: '20%', template: this.pageTpl },
      { id: 'user', label: '用户', width: '12%', template: this.userTpl },
      { id: 'createdAt', label: '发生时间', width: '14%', template: this.createdAtTpl },
    ];
  }
}
