import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  TemplateRef,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { TicketApiService, TicketDetail, TicketRow, TicketSearchParams } from './ticket-api.service';
import { TicketSearchFormComponent } from './ticket-search-form.component';
import { TicketDetailContentComponent } from './ticket-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';
import { GoNullTimePipe } from '../../shared/pipes/go-null-time.pipe';
import { BackupTicketPrintComponent } from './print/backup-ticket-print.component';
import { UpdateTicketPrintComponent } from './print/update-ticket-print.component';
import { InspectionTicketPrintComponent } from './print/inspection-ticket-print.component';

@Component({
  selector: 'app-ticket-page',
  standalone: true,
  imports: [
    BaseListPageComponent,
    GoNullTimePipe,
    RowActionsComponent,
    RowActionButtonComponent,
    BackupTicketPrintComponent,
    UpdateTicketPrintComponent,
    InspectionTicketPrintComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .print-outlet { position: absolute; top: -9999px; left: -9999px; z-index: -1; opacity: 0; pointer-events: none; width: 100%; overflow: visible; }
    .tag { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-medium); }
    .tag-success { background: var(--cds-alias-status-success-tint, #e5f5e0); color: var(--cds-alias-status-success-dark, #266900); }
    .tag-warning { background: var(--cds-alias-status-warning-tint, #fef3cd); color: var(--cds-alias-status-warning-dark, #856404); }
  `],
  template: `
    <ng-template #publicationTimeTpl let-row>
      <span>{{ row.publicationTime | goNullTime }}</span>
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

    <ng-template #operationTypeTpl let-row>
      <span>{{ row.ticketType?.trim() === '更新' ? (row.operationTypeName || row.operationType) : row.operationType }}</span>
    </ng-template>

    <ng-template #printActionTpl let-row>
      <app-row-actions>
        <app-row-action-btn
          icon="printer"
          title="打印工单"
          colorClass="row-action-btn--action"
          (btnClick)="onPrintRow(row)"
        ></app-row-action-btn>
      </app-row-actions>
    </ng-template>

    <div class="print-outlet">
      @if (printData()) {
        @if (printData()?.ticketType?.trim() === '更新') {
          <app-update-ticket-print [data]="printData()!" />
        } @else if (printData()?.ticketType?.trim() === '备份') {
          <app-backup-ticket-print [data]="printData()!" />
        } @else if (printData()?.ticketType?.trim() === '巡检') {
          <app-inspection-ticket-print [data]="printData()!" />
        } @else {
          <div style="padding:40px;font-family:var(--app-font-sans)">
            <h1>工单详情</h1>
            <p>类型: {{ printData()?.ticketType }}</p>
            <p>暂无专用打印模板</p>
          </div>
        }
      }
    </div>

    <app-base-list-page
      [title]="'工单'"
      [columns]="columns"
      [actionColumnTemplate]="rowActionTpl"
      [fetchPage]="fetchPageFn"
      [fetchDetail]="fetchDetailFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailContentType"
      [initialSearchParams]="initialParams"
      [canAdd]="false"
      [canDelete]="false"
      [canViewDetail]="auth.hasPermission('ticket:view_detail')"
      [canExport]="false"
    />
  `
})
export class TicketPageComponent implements AfterViewInit {
  @ViewChild('publicationTimeTpl', { static: true }) rowTimeTpl!: TemplateRef<{ $implicit: TicketRow }>;
  @ViewChild('statusTpl', { static: true }) rowStatusTpl!: TemplateRef<{ $implicit: TicketRow }>;
  @ViewChild('operationTypeTpl', { static: true }) rowOpTypeTpl!: TemplateRef<{ $implicit: TicketRow }>;
  @ViewChild('printActionTpl', { static: true }) rowActionTpl!: TemplateRef<{ $implicit: TicketRow }>;

  readonly auth = inject(AuthService);
  private readonly api = inject(TicketApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly SearchFormType = TicketSearchFormComponent;
  readonly DetailContentType = TicketDetailContentComponent;

  readonly printData = signal<TicketDetail | null>(null);

  readonly initialParams: TicketSearchParams = {
    customerName: '',
    ticketType: '',
    status: '',
    startTime: '',
    endTime: ''
  };

  columns: DataGridColumn<TicketRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: TicketSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '25%' },
      { id: 'ticketType', label: '工单类型', field: 'ticketType', width: '10%' },
      { id: 'status', label: '状态', width: '9%', template: this.rowStatusTpl },
      { id: 'operationType', label: '操作类别', width: '12%', template: this.rowOpTypeTpl },
      { id: 'operationContent', label: '操作内容', field: 'operationContent' },
      { id: 'publicationTime', label: '发布时间', width: '15%', template: this.rowTimeTpl }
    ];
    this.cdr.detectChanges();
  }

  onPrintRow(row: TicketRow): void {
    this.api.fetchById(row.id).then((detail) => {
      this.printData.set(detail);
      setTimeout(() => {
        window.print();
        this.printData.set(null);
      }, 100);
    }).catch(() => {
      this.printData.set(row);
      setTimeout(() => {
        window.print();
        this.printData.set(null);
      }, 100);
    });
  }
}
