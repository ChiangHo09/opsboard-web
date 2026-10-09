import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TicketApiService, TicketDetail } from '../ticket-api.service';
import { PrintService } from '../../../shared/services/print.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { UpdateTicketPrintComponent } from './update-ticket-print.component';
import { BackupTicketPrintComponent } from './backup-ticket-print.component';
import { InspectionTicketPrintComponent } from './inspection-ticket-print.component';
import { PRINT_PLACEHOLDER_STYLES } from '../../../shared/styles/print-placeholder.styles';

/**
 * 工单打印宿主：按工单 ID 拉取工单详情，选择对应模板渲染到隐式出口并触发打印。
 * 供详情页「打印工单」按钮复用，避免各处重复维护打印出口与模板分发逻辑。
 */
@Component({
  selector: 'app-ticket-print-host',
  standalone: true,
  imports: [UpdateTicketPrintComponent, BackupTicketPrintComponent, InspectionTicketPrintComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="print-outlet" #printOutlet>
      @if (printDetail()) {
        @if (printDetail()!.ticketType.trim() === '更新') {
          <app-update-ticket-print [data]="printDetail()!" />
        } @else if (printDetail()!.ticketType.trim() === '备份') {
          <app-backup-ticket-print [data]="printDetail()!" />
        } @else if (printDetail()!.ticketType.trim() === '巡检') {
          <app-inspection-ticket-print [data]="printDetail()!" />
        } @else {
          <div class="print-placeholder">
            <h2>工单详情 (未匹配模板)</h2>
            <p>工单ID: {{ printDetail()!.id }}</p>
            <p>任务类型: {{ printDetail()!.ticketType }}</p>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .print-outlet {
        position: absolute;
        top: -9999px;
        left: -9999px;
        z-index: -1;
        opacity: 0;
        pointer-events: none;
        width: 100%;
        overflow: visible;
      }
    `,
    PRINT_PLACEHOLDER_STYLES,
  ],
})
export class TicketPrintHostComponent {
  private readonly ticketApi = inject(TicketApiService);
  private readonly printService = inject(PrintService);
  private readonly notification = inject(NotificationService);

  readonly printDetail = signal<TicketDetail | null>(null);
  private readonly printOutlet = viewChild<ElementRef<HTMLElement>>('printOutlet');

  /** 按工单 ID（如 C12 / M34）打印对应工单 */
  async print(ticketId: string): Promise<void> {
    try {
      const detail = await this.ticketApi.fetchById(ticketId);
      this.printDetail.set(detail);
      await new Promise((resolve) => setTimeout(resolve, 100));
      const element = this.printOutlet()?.nativeElement;
      if (element) {
        await this.printService.printElement(element, `工单_${ticketId}`);
      }
    } catch (error) {
      handleAsyncError(error, this.notification, '工单打印失败');
    } finally {
      this.printDetail.set(null);
    }
  }
}
