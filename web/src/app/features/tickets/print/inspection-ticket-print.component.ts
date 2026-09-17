import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TicketDetail } from '../ticket-api.service';

@Component({
  selector: 'app-inspection-ticket-print',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host { display: block; }
      .ticket-container {
        width: 297mm; min-height: 210mm; height: auto; background: #fff; padding: 10mm 15mm; margin: 0 auto;
        box-sizing: border-box; font-family: "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif; color: #000;
        position: relative;
      }
      .main-title { text-align: center; font-size: 20pt; font-weight: bold; margin: 5mm 0; letter-spacing: 4px; }
      .notice-text { color: #ff0000; font-size: 9pt; font-weight: bold; margin-bottom: 2mm; }
      .ticket-info-header { display: flex; justify-content: flex-end; font-size: 9pt; margin-bottom: 2mm; padding-right: 20pt; }
      .ticket-table { width: 100%; border-collapse: collapse; border: 1pt solid #000; font-size: 9pt; table-layout: fixed; }
      .ticket-table td { border: 0.75pt solid #000; padding: 4pt 3pt; text-align: center; vertical-align: middle; }
      .label-cell { background: #fff; width: 48pt; vertical-align: middle !important; line-height: 1.2 !important; }
      .section-header { background: #d9d9d9; font-weight: bold; font-size: 10pt; height: 25pt; }
      .sub-section-label { background: #f2f2f2; font-size: 9pt; }
      .content-left { text-align: left !important; padding-left: 8pt !important; }
      .desc-row-cell { min-height: 380pt !important; vertical-align: top !important; text-align: left !important; padding: 0 !important; position: relative; page-break-inside: avoid; }
      .page-break-row { page-break-after: always; }
      .signature-cell { min-height: 80pt !important; vertical-align: top !important; text-align: left !important; padding: 0 !important; position: relative; }
      .bottom-date { position: absolute; bottom: 8pt; right: 12pt; }
      .base-info-row { height: 32pt; }
      .server-col { background: #f2f2f2; font-size: 8.5pt; }
      .adaptive-box { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; overflow: hidden; }
      .server-name { white-space: normal; word-break: break-all; display: block; width: 100%; font-size: 9pt; }
      .db-content-cell { text-align: left !important; padding-left: 8pt !important; white-space: nowrap !important; }
      .server-ip { font-size: 7.5pt; font-weight: normal; color: #444; margin-top: 1pt; }
      @media print {
        html, body { height: auto !important; overflow: visible !important; }
        @page {
          size: A4 landscape; margin: 15mm 10mm;
          @bottom-right {
            content: "第 " counter(page) " 页，共 " counter(pages) " 页";
            font-size: 9pt;
            font-family: "Noto Sans SC", sans-serif;
            padding-right: 5mm;
            padding-bottom: 5mm;
          }
        }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; padding: 0; }
        .ticket-container { width: 100% !important; height: auto !important; min-height: auto !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; overflow: visible !important; display: block !important; }
        .ticket-table { page-break-inside: auto; }
        .ticket-table tr { page-break-inside: auto !important; }
        .ticket-table thead { display: table-header-group !important; }
        .ticket-table tfoot { display: table-footer-group !important; }
        .ticket-table thead tr td { height: 0 !important; border-bottom: 0.75pt solid #000 !important; padding: 0 !important; line-height: 0 !important; border-top: none !important; }
        .ticket-table tfoot tr td { height: 0 !important; border-top: 0.75pt solid #000 !important; padding: 0 !important; line-height: 0 !important; border-bottom: none !important; }
      }
    `
  ],
  template: `
    <div class="ticket-container">
      <h1 class="main-title">安全巡检派工单</h1>
      <p class="notice-text">注意：请客户务必在运维人员操作前，查看我司员工工作证，核实身份信息！！！</p>
      <div class="ticket-info-header">工单编号：&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>

      <table class="ticket-table" style="border-bottom:none">
        <colgroup>
          <col style="width:48pt" />
          <col style="width:auto" />
          <col style="width:60pt" />
          <col style="width:auto" />
          <col style="width:80pt" />
          <col style="width:auto" />
        </colgroup>
        <tbody>
          <tr class="base-info-row">
            <td class="label-cell">客户名称</td>
            <td>{{ data().regionName || '' }}</td>
            <td class="label-cell">联系人</td>
            <td></td>
            <td class="label-cell" style="width:60pt">联系电话</td>
            <td></td>
          </tr>
          <tr class="base-info-row">
            <td class="label-cell">运维人员姓名</td>
            <td></td>
            <td class="label-cell">派工时间</td>
            <td>{{ publicationTimeText() }}</td>
            <td colspan="2" class="label-cell" style="text-align:center">派工签章（业务章）</td>
          </tr>
        </tbody>
      </table>

      <table class="ticket-table">
        <colgroup>
          <col style="width:48pt" />
          <col style="width:140pt" />
          <col style="width:60pt" />
          @for (col of displayTargets(); track $index) { <col style="width:auto" /> }
          <col style="width:60pt" />
        </colgroup>
        <thead><tr><td [attr.colspan]="totalCols()"></td></tr></thead>
        <tfoot><tr><td [attr.colspan]="totalCols()"></td></tr></tfoot>
        <tbody>
          <tr>
            <td class="sub-section-label">项目</td>
            <td class="sub-section-label">工作内容</td>
            <td class="sub-section-label">参见<br />巡检手册</td>
            @for (target of displayTargets(); track $index) {
              <td class="server-col">
                <div class="adaptive-box">
                  @if ($index < (data().maintenanceTargets || []).length) {
                    <span class="server-name">{{ target.targetName }}</span>
                    <span class="server-ip">{{ target.targetIp }}</span>
                  } @else {
                    <div style="height:24pt"></div>
                  }
                </div>
              </td>
            }
            <td class="sub-section-label">签字</td>
          </tr>

          <tr><td [attr.colspan]="totalCols()" class="section-header">主机安全防护巡检</td></tr>
          <tr>
            <td class="label-cell">准备文件</td>
            <td class="content-left">准备更新文件</td>
            <td>[1]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>

          <tr>
            <td class="label-cell" style="border-bottom:none">异地备份</td>
            <td class="content-left">备份数据库</td>
            <td>[2.1]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">备份文件服务器</td>
            <td>[2.2]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none"></td>
            <td class="content-left">备份应用服务器</td>
            <td>[2.3]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>

          <tr>
            <td class="label-cell" style="border-bottom:none">检查主机安全</td>
            <td class="content-left">检查服务器账户</td>
            <td>[3.1]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">检查数据库用户</td>
            <td>[3.2]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">检查服务器防火墙端口设置</td>
            <td>[3.3]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none"></td>
            <td class="content-left">检查违规共享文件夹</td>
            <td>[3.4]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>

          <tr>
            <td class="label-cell" style="border-bottom:none">查看日志</td>
            <td class="content-left">查看主机日志</td>
            <td>[4.1]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">查看数据库日志</td>
            <td>[4.2]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none"></td>
            <td class="content-left">查看tomcat日志</td>
            <td>[4.3]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>

          <tr>
            <td class="label-cell" style="border-bottom:none">检查设置项</td>
            <td class="content-left">检查安全防护</td>
            <td>[5.1]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">检查账号安全</td>
            <td>[5.2]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">检查口令安全</td>
            <td>[5.3]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none;border-bottom:none"></td>
            <td class="content-left">检查安全配置</td>
            <td>[5.4]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>
          <tr>
            <td class="label-cell" style="border-top:none"></td>
            <td class="content-left">硬盘容量检测</td>
            <td>[5.5]</td>
            @for (col of displayTargets(); track $index) { <td></td> }
            <td></td>
          </tr>

          <tr class="page-break-row">
            <td [attr.colspan]="totalCols()" class="desc-row-cell">
              <div style="min-height:380pt;padding:10pt">主机安全防护巡检情况说明：</div>
            </td>
          </tr>
        </tbody>
      </table>

      <table class="ticket-table" style="margin-top:10mm">
        <colgroup>
          <col style="width:auto" />
          <col style="width:80pt" />
          <col style="width:120pt" />
          <col style="width:60pt" />
        </colgroup>
        <tbody>
          <tr><td colspan="4" class="section-header">数据库巡检</td></tr>
          <tr>
            <td class="sub-section-label">工作内容</td>
            <td class="sub-section-label">参见<br />巡检手册</td>
            <td class="sub-section-label">备注</td>
            <td class="sub-section-label">签字</td>
          </tr>
          <tr><td class="db-content-cell">检查 sqlplus 部分乱码</td><td>[6.1]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">延迟分段创建</td><td>[6.2]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查表空间大小</td><td>[6.3]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">锁定与数据库运行维护等工作无关(除 SYS、SYSTEM、已备案的账号以外)的账号</td><td>[6.4]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">修改 SYS、SYSTEM 两个用户的密码</td><td>[6.5]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">查询游标总量</td><td>[6.6]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查数据库是否自动备份</td><td>[6.7]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查除应用服务器以外其他电脑设备是否可以访问数据库服务器</td><td>[6.8]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">限制具备数据库超级管理员（SYSDBA）权限的用户远程登录</td><td>[6.9]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">查询数据库密码期限是否为 1 年时间</td><td>[6.10]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查是否设置用户不能重复使用最近 5(含5次)内已使用的口令</td><td>[6.11]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查是否设置密码失败次数不得超过 6 次（不含 6 次）</td><td>[6.12]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">修改默认账户密码</td><td>[6.13]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">数据库连接超时设置</td><td>[6.14]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查是否打开了日志审计功能</td><td>[6.15.1]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查 Oracle 监听日志状态是否为开启状态</td><td>[6.17]</td><td></td><td></td></tr>
          <tr><td class="db-content-cell">检查 oracle 日志文件是否超过 3G，Oracle 监听日志定期清理</td><td>[6.17.2]</td><td></td><td></td></tr>
          <tr>
            <td colspan="4" class="desc-row-cell">
              <div style="min-height:380pt;padding:10pt">数据库巡检情况说明：</div>
            </td>
          </tr>
        </tbody>
      </table>

      <table class="ticket-table" style="border-top:none">
        <colgroup>
          <col style="width:33.33%" />
          <col style="width:33.33%" />
          <col style="width:33.33%" />
        </colgroup>
        <tbody>
          <tr style="page-break-inside:avoid">
            <td class="signature-cell">
              <div style="min-height:80pt;padding:10pt">
                <div>派工人员签字/盖章：</div>
                <div class="bottom-date"><span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</span></div>
              </div>
            </td>
            <td class="signature-cell">
              <div style="min-height:80pt;padding:10pt">
                <div>操作人员签字：</div>
                <div class="bottom-date"><span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</span></div>
              </div>
            </td>
            <td class="signature-cell">
              <div style="min-height:80pt;padding:10pt">
                <div>客户签字：</div>
                <div class="bottom-date"><span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</span></div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class InspectionTicketPrintComponent {
  readonly data = input.required<TicketDetail>();

  readonly displayTargets = computed(() => {
    const original = this.data().maintenanceTargets ?? [];
    const count = Math.max(4, Math.min(6, original.length));
    const list = [...original.slice(0, 6)];
    while (list.length < count) {
      list.push({ targetName: '', targetIp: '' });
    }
    return list;
  });

  readonly totalCols = computed(() => this.displayTargets().length + 4);

  readonly publicationTimeText = computed(() => {
    const v = this.data().publicationTime;
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
}
