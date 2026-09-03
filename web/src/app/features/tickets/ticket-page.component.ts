import {
  AfterViewInit,
  ChangeDetectionStrategy,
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
    BackupTicketPrintComponent,
    UpdateTicketPrintComponent,
    InspectionTicketPrintComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .print-outlet { position: absolute; top: -9999px; left: -9999px; z-index: -1; opacity: 0; pointer-events: none; width: 100%; overflow: visible; }
    `
  ],
  template: `
    <ng-template #publicationTimeTpl let-row>
      <span>{{ row.publicationTime | goNullTime }}</span>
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
          <div style="padding:40px;font-family:'Noto Sans SC',sans-serif">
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
      [fetchPage]="fetchPageFn"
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
  @ViewChild('publicationTimeTpl', { static: true }) publicationTimeTpl!: TemplateRef<{ $implicit: TicketRow }>;

  readonly auth = inject(AuthService);
  private readonly api = inject(TicketApiService);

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

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
      { id: 'ticketType', label: '工单类型', field: 'ticketType', width: '100px' },
      { id: 'status', label: '状态', field: 'status', width: '90px' },
      { id: 'operationType', label: '操作类别', field: 'operationType', width: '120px' },
      { id: 'operationContent', label: '操作内容', field: 'operationContent' },
      { id: 'publicationTime', label: '发布时间', field: 'publicationTime', width: '150px', template: this.publicationTimeTpl }
    ];
  }
}
