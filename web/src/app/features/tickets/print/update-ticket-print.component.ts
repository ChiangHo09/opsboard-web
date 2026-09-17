import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SanitizeHtmlPipe } from '../../../shared/pipes/sanitize-html.pipe';
import { TicketDetail } from '../ticket-api.service';

@Component({
  selector: 'app-update-ticket-print',
  standalone: true,
  imports: [CommonModule, SanitizeHtmlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host { display: block; }
      .ticket-container {
        width: 210mm; min-height: 297mm; background: #fff; padding: 15mm; margin: 20px auto;
        box-sizing: border-box; font-family: "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif; color: #000;
        position: relative; display: flex; flex-direction: column; overflow: hidden;
      }
      .header-attachment { text-align: left; font-size: 14px; margin-bottom: 5mm; }
      .main-title { text-align: center; font-size: 24px; font-weight: bold; margin-bottom: 5mm; letter-spacing: 2px; }
      .ticket-table { width: 100%; border-collapse: collapse; border: 1.5pt solid #000; font-size: 11pt; table-layout: fixed; flex: 1; }
      .ticket-table td { border: 1pt solid #000; padding: 6pt 8pt; vertical-align: middle; line-height: 1.4; word-wrap: break-word; overflow: hidden; }
      .label-col { width: 80pt; font-weight: bold; text-align: center; background: #f5f5f5; }
      .content-cell { height: 100%; vertical-align: middle !important; text-align: left; padding: 0 !important; }
      .content-scroll-container { width: 100%; height: 100%; max-height: 450pt; padding: 6pt 8pt; box-sizing: border-box; overflow: hidden; }
      .rich-text-content { font-size: 10pt; line-height: 1.3; }
      .rich-text-content p { margin: 0 0 3pt 0; }
      .rich-text-content ul, .rich-text-content ol { margin: 3pt 0; padding-left: 15pt; }
      .signature-section { height: 60pt; vertical-align: bottom !important; }
      .signature-row { display: flex; justify-content: space-between; align-items: center; margin-top: 15pt; padding: 0 10pt; }
      .date-year { display: inline-block; margin-left: 60pt; }
      .date-month-day { display: inline-block; margin-left: 40pt; }
      @media print {
        @page { size: A4 portrait; margin: 0; }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; padding: 0; }
        .ticket-container { width: 210mm !important; height: 297mm !important; margin: 0 !important; padding: 15mm !important; box-shadow: none !important; overflow: hidden; }
      }
    `
  ],
  template: `
    <div class="ticket-container">
      <div class="header-attachment">附件5</div>
      <h1 class="main-title">项目更新确认单</h1>

      <table class="ticket-table">
        <colgroup>
          <col style="width:90pt" />
          <col />
          <col style="width:150pt" />
          <col style="width:75pt" />
          <col />
          <col style="width:15pt" />
        </colgroup>
        <tbody>
          <tr style="height:36pt">
            <td class="label-col">项目名称</td>
            <td colspan="2">{{ data().projectName }}</td>
            <td class="label-col">版本号</td>
            <td colspan="2"></td>
          </tr>
          <tr>
            <td class="label-col">系统使用单位</td>
            <td colspan="2">{{ data().customerName }}</td>
            <td class="label-col">申请人</td>
            <td colspan="2"></td>
          </tr>
          <tr>
            <td class="label-col">提出时间</td>
            <td colspan="2">{{ publicationTimeText() }}</td>
            <td class="label-col">更新时间</td>
            <td colspan="2"></td>
          </tr>
          <tr>
            <td class="label-col">更新内容<br /><span style="font-size:9pt;font-weight:normal">（含新增、修改）</span></td>
            <td colspan="5" class="content-cell">
              <div class="content-scroll-container">
                <div class="rich-text-content" [innerHTML]="data().operationContent | sanitizeHtml"></div>
              </div>
            </td>
          </tr>
          <tr>
            <td class="label-col">部署方案<br /><span style="font-size:9pt;font-weight:normal">（步骤、路径）</span></td>
            <td colspan="5">
              <ol style="margin:0;padding-left:20pt;list-style-position:outside">
                <li style="padding-left:4pt">使用运维工具连接应用服务器，复制压缩文件，解压后替换当前程序文件。</li>
                <li style="padding-left:4pt;margin-top:3pt">通过应用服务器远程连接数据库服务器，将数据库更新脚本粘贴到 SQL Developer 中执行。</li>
              </ol>
            </td>
          </tr>
          <tr>
            <td class="label-col">研发运维<br />意见</td>
            <td colspan="5" class="signature-section">
              <div>软件质量已确认（测试验证通过，可以更新）。</div>
              <div class="signature-row">
                <span>操作人员签字：</span>
                <div><span class="date-year">年</span><span class="date-month-day">月</span><span class="date-month-day">日</span></div>
              </div>
            </td>
          </tr>
          <tr>
            <td class="label-col">单位意见</td>
            <td colspan="5" class="signature-section">
              <div class="signature-row">
                <span>客户确认签字：</span>
                <div><span class="date-year">年</span><span class="date-month-day">月</span><span class="date-month-day">日</span></div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class UpdateTicketPrintComponent {
  readonly data = input.required<TicketDetail>();

  readonly publicationTimeText = computed(() => {
    const v = this.data().publicationTime;
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString();
  });
}
