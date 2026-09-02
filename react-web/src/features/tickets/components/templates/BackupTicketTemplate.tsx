/**
 * @file BackupTicketTemplate.tsx
 * @description 备份工单打印模板组件。负责渲染“备份确认单”的打印视图。
 */

import React from 'react';
import dayjs from 'dayjs';

/**
 * 组件属性接口定义
 */
export interface BackupTicketPrintProps {
  data: {
    customerName: string;
    projectName: string;
    backupStartDate?: string;
    backupEndDate?: string;
    backupPath?: string;
    publicationTime?: string;
  };
}

/**
 * 备份工单打印组件
 */
const BackupTicketPrint: React.FC<BackupTicketPrintProps> = ({ data }) => {
  if (!data) {
    return <div>数据加载中...</div>;
  }



  const startDateText = data.backupStartDate ? dayjs(data.backupStartDate).format('YYYY年MM月DD日') : '[备份内容起始日期]';
  const endDateText = data.backupEndDate ? dayjs(data.backupEndDate).format('YYYY年MM月DD日') : '[备份内容截止日期]';
  const backupPathText = data.backupPath || '[备份目录]';

  return (
    <>
      <style>{`
                @font-face {
                    font-family: 'Noto Sans SC';
                    src: url('/fonts/noto-sans-sc-v38-latin-regular.woff2') format('woff2');
                    font-weight: normal;
                    font-style: normal;
                }
                @font-face {
                    font-family: 'Noto Sans SC';
                    src: url('/fonts/noto-sans-sc-v38-latin-700.woff2') format('woff2');
                    font-weight: bold;
                    font-style: normal;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 0;
                    }
                    body {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                        margin: 0;
                        padding: 0;
                    }
                    .backup-ticket-container {
                        width: 210mm !important;
                        height: 297mm !important;
                        margin: 0 !important;
                        padding: 15mm 20mm !important;
                        box-shadow: none !important;
                        overflow: hidden;
                    }
                }

                .backup-ticket-container {
                    width: 210mm;
                    min-height: 297mm;
                    background-color: white;
                    padding: 15mm 20mm;
                    margin: 0 auto;
                    box-sizing: border-box;
                    font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
                    color: #000;
                    display: flex;
                    flex-direction: column;
                }

                .main-title {
                    text-align: center;
                    font-size: 18pt;
                    font-weight: bold;
                    margin-bottom: 20pt;
                    margin-top: 10pt;
                }

                .backup-table {
                    width: 100%;
                    border-collapse: collapse;
                    border: 1pt solid #000;
                    font-size: 11pt;
                    table-layout: fixed;
                }

                .backup-table td {
                    border: 1pt solid #000;
                    padding: 8pt 10pt;
                    vertical-align: middle;
                    line-height: 1.5;
                }

                .label-cell {
                    width: 80pt;
                    text-align: center;
                    font-weight: normal;
                }

                .vertical-label {
                    width: 35pt;
                    text-align: center;
                    vertical-align: middle !important;
                    font-weight: normal;
                    writing-mode: vertical-rl;
                    text-orientation: upright;
                    letter-spacing: 0.3em;
                }

                .content-cell {
                    padding: 24pt 20pt !important;
                    vertical-align: top !important;
                    height: 360pt; /* 微调高度，防止撑过头 */
                }

                .signature-cell {
                    padding: 0 !important;
                    vertical-align: top !important;
                }

                .inner-row {
                    padding: 10pt 15pt;
                    border-bottom: 1pt solid #000;
                }

                .inner-row:last-child {
                    border-bottom: none;
                }

                .signature-area {
                    min-height: 110pt;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    padding: 12pt 20pt;
                }

                .date-line {
                    text-align: right;
                    margin-top: 25pt;
                    margin-right: 40pt;
                }

                .list-item {
                    margin-bottom: 15pt;
                }
                
                .sub-list {
                    padding-left: 20pt;
                }
                
                .sub-list-item {
                    margin-bottom: 10pt;
                }
            `}</style>

      <div className="backup-ticket-container">
        <h1 className="main-title">{data.customerName}备份确认单</h1>

        <table className="backup-table">
          <tbody>
            {/* 单位名称 */}
            <tr>
              <td className="label-cell">单位名称</td>
              <td>{data.customerName}</td>
            </tr>
            {/* 项目名称 */}
            <tr>
              <td className="label-cell">项目名称</td>
              <td>{data.projectName}</td>
            </tr>
            {/* 备份内容 */}
            <tr>
              <td className="vertical-label">备份内容</td>
              <td className="content-cell">
                <div className="list-item">备份磁盘：</div>
                <div className="list-item">备份文件夹存放位置：</div>
                <div className="list-item">备份内容清单：</div>
                <div className="sub-list">
                  <div className="sub-list-item">
                    1. 工资系统数据库备份：<br />
                    自{startDateText}至{endDateText}期间的数据库备份文件；
                  </div>
                  <div className="sub-list-item">
                    2. 工资系统程序备份：<br />
                    当前版本程序目录下所有文件;
                  </div>
                  <div className="sub-list-item">
                    3. 电子档案备份：<br />
                    自{startDateText}至{endDateText}，{backupPathText}中经线上办理业务留存的电子档案文件;
                  </div>
                </div>
              </td>
            </tr>
            {/* 结论意见 */}
            <tr>
              <td className="vertical-label">结论意见</td>
              <td className="signature-cell">
                <div className="inner-row">
                  备份时间：&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日
                </div>
                <div className="inner-row signature-area">
                  <div>备份人：</div>
                  <div className="date-line">
                    年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日
                  </div>
                </div>
                <div className="inner-row signature-area">
                  <div>客户确认：</div>
                  <div className="date-line">
                    年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
};

export default BackupTicketPrint;
