import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TicketDetail } from '../ticket-api.service';

const formatCnDate = (input: string | null | undefined): string => {
  if (!input) return '';
  const d = new Date(input);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}年${m}月${day}日`;
};

@Component({
  selector: 'app-backup-ticket-print',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host { display: block; }
      .backup-ticket-container {
        width: 210mm; min-height: 297mm; background: #fff; padding: 15mm 20mm; margin: 0 auto;
        box-sizing: border-box; font-family: "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif; color: #000;
        display: flex; flex-direction: column;
      }
      .main-title { text-align: center; font-size: 18pt; font-weight: bold; margin: 10pt 0 20pt; }
      .backup-table { width: 100%; border-collapse: collapse; border: 1pt solid #000; font-size: 11pt; table-layout: fixed; }
      .backup-table td { border: 1pt solid #000; padding: 8pt 10pt; vertical-align: middle; line-height: 1.5; }
      .label-cell { width: 80pt; text-align: center; font-weight: normal; }
      .vertical-label { width: 35pt; text-align: center; vertical-align: middle !important; font-weight: normal; writing-mode: vertical-rl; text-orientation: upright; letter-spacing: 0.3em; }
      .content-cell { padding: 24pt 20pt !important; vertical-align: top !important; height: 360pt; }
      .signature-cell { padding: 0 !important; vertical-align: top !important; }
      .inner-row { padding: 10pt 15pt; border-bottom: 1pt solid #000; }
      .inner-row:last-child { border-bottom: none; }
      .signature-area { min-height: 110pt; display: flex; flex-direction: column; justify-content: space-between; padding: 12pt 20pt; }
      .date-line { text-align: right; margin-top: 25pt; margin-right: 40pt; }
      .list-item { margin-bottom: 15pt; }
      .sub-list { padding-left: 20pt; }
      .sub-list-item { margin-bottom: 10pt; }
      @media print {
        @page { size: A4 portrait; margin: 0; }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; padding: 0; }
        .backup-ticket-container { width: 210mm !important; height: 297mm !important; margin: 0 !important; padding: 15mm 20mm !important; box-shadow: none !important; overflow: hidden; }
      }
    `
  ],
  template: `
    <div class="backup-ticket-container">
      <h1 class="main-title">{{ data().customerName }}备份确认单</h1>
      <table class="backup-table">
        <tbody>
          <tr>
            <td class="label-cell">单位名称</td>
            <td>{{ data().customerName }}</td>
          </tr>
          <tr>
            <td class="label-cell">项目名称</td>
            <td>{{ data().projectName }}</td>
          </tr>
          <tr>
            <td class="vertical-label">备份内容</td>
            <td class="content-cell">
              <div class="list-item">备份磁盘：</div>
              <div class="list-item">备份文件夹存放位置：</div>
              <div class="list-item">备份内容清单：</div>
              <div class="sub-list">
                <div class="sub-list-item">1. 工资系统数据库备份：<br />自{{ startDateText() }}至{{ endDateText() }}期间的数据库备份文件；</div>
                <div class="sub-list-item">2. 工资系统程序备份：<br />当前版本程序目录下所有文件;</div>
                <div class="sub-list-item">3. 电子档案备份：<br />自{{ startDateText() }}至{{ endDateText() }}，{{ backupPathText() }}中经线上办理业务留存的电子档案文件;</div>
              </div>
            </td>
          </tr>
          <tr>
            <td class="vertical-label">结论意见</td>
            <td class="signature-cell">
              <div class="inner-row">备份时间：&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</div>
              <div class="inner-row signature-area">
                <div>备份人：</div>
                <div class="date-line">年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</div>
              </div>
              <div class="inner-row signature-area">
                <div>客户确认：</div>
                <div class="date-line">年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class BackupTicketPrintComponent {
  readonly data = input.required<TicketDetail>();

  readonly startDateText = computed(() => {
    const v = this.data().backupStartDate;
    return v ? formatCnDate(v) : '[备份内容起始日期]';
  });

  readonly endDateText = computed(() => {
    const v = this.data().backupEndDate;
    return v ? formatCnDate(v) : '[备份内容截止日期]';
  });

  readonly backupPathText = computed(() => this.data().backupPath || '[备份目录]');
}
