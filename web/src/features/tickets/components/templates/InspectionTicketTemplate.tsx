/**
 * @file InspectionTicketTemplate.tsx
 * @description 巡检工单打印模板组件。负责渲染“巡检确认单”的打印视图。
 * @specification
 *   - 支持 4 到 6 列服务器动态扩展。
 *   - 服务器名称过长时字号自适应（不换行）。
 *   - 数量不足 4 台时补齐空白列。
 *   - 适配 A4 纸张多页连贯打印与分页截断，确保断截处边框闭合。
 * - [UI]: 还原服务器名称显示，并优化自适应字号逻辑。
 */

import React from 'react';
import dayjs from 'dayjs';

/**
 * 组件属性接口定义
 */
export interface InspectionTicketPrintProps {
    data: {
        projectName: string;
        customerName: string;
        regionName?: string; // [New] 第一个客户的地区
        publicationTime: string;
        maintenanceTargets?: Array<{
            targetName: string;
            targetIp: string;
        }>;
        operationContent: string;
    };
}


/**
 * 巡检工单打印组件
 */
const InspectionTicketPrint: React.FC<InspectionTicketPrintProps> = ({ data }) => {
    if (!data) return <div>数据加载中...</div>;

    const originalTargets = data.maintenanceTargets || [];
    const colCount = Math.max(4, Math.min(6, originalTargets.length));
    const displayTargets = [...originalTargets.slice(0, 6)];
    while (displayTargets.length < colCount) {
        displayTargets.push({ targetName: '', targetIp: '' });
    }
    const totalCols = colCount + 4;

    return (
        <>
            <style>{`
        /* --- 字体定义 --- */
        @font-face {
          font-family: 'Noto Sans SC';
          src: url('/fonts/noto-sans-sc-v38-latin-regular.woff2') format('woff2');
          font-weight: normal;
          font-style: normal;
        }

        /* --- 打印媒体查询 --- */
        @media print {
          html, body {
            height: auto !important;
            overflow: visible !important;
          }
          @page {
            size: A4 landscape;
            margin: 15mm 10mm;
            @bottom-right {
              content: "第 " counter(page) " 页，共 " counter(pages) " 页";
              font-size: 9pt;
              font-family: "Noto Sans SC", sans-serif;
              padding-right: 5mm;
              padding-bottom: 5mm;
            }
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            margin: 0;
            padding: 0;
          }
          .ticket-container {
            width: 100% !important;
            height: auto !important;
            min-height: auto !important;
            margin: 0 !important;
            padding: 0 !important; 
            box-shadow: none !important;
            overflow: visible !important;
            display: block !important;
          }
          
          /* 确保表格分页正常，并能展示 thead/tfoot 进行边框闭合 */
          .ticket-table {
            page-break-inside: auto;
          }
          .ticket-table tr {
            page-break-inside: auto !important;
          }
          .ticket-table thead { display: table-header-group !important; }
          .ticket-table tfoot { display: table-footer-group !important; }
          
          /* 强制在分页断裂处显示闭合边框 (通过 thead 和 tfoot 模拟) */
          .ticket-table thead tr td {
            height: 0 !important;
            border-bottom: 0.75pt solid #000 !important;
            padding: 0 !important;
            line-height: 0 !important;
            border-top: none !important;
          }
          .ticket-table tfoot tr td {
            height: 0 !important;
            border-top: 0.75pt solid #000 !important;
            padding: 0 !important;
            line-height: 0 !important;
            border-bottom: none !important;
          }
        }

        /* --- 容器样式 --- */
        .ticket-container {
          width: 297mm;
          min-height: 210mm;
          height: auto;
          background-color: white;
          padding: 10mm 15mm;
          margin: 0 auto;
          box-sizing: border-box;
          font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
          color: #000;
        }


        .main-title {
          text-align: center;
          font-size: 20pt;
          font-weight: bold;
          margin-top: 5mm;
          margin-bottom: 5mm;
          letter-spacing: 4px;
        }

        .notice-text {
          color: #ff0000;
          font-size: 9pt;
          font-weight: bold;
          margin-bottom: 2mm;
        }

        .ticket-info-header {
           display: flex;
           justify-content: flex-end; /* 恢复右对齐 */
           font-size: 9pt;
           margin-bottom: 2mm; 
           padding-right: 20pt; /* 右侧留一点边距 */
        }

        /* --- 表格样式 --- */
        .ticket-table {
          width: 100%;
          border-collapse: collapse;
          border: 1pt solid #000;
          font-size: 9pt;
          table-layout: fixed;
        }

        .ticket-table td {
          border: 0.75pt solid #000;
          padding: 4pt 3pt;
          text-align: center;
          vertical-align: middle;
        }

        .label-cell {
          background-color: #ffffff;
          width: 48pt; 
          vertical-align: middle !important; 
          line-height: 1.2 !important;
        }

        .section-header {
          background-color: #d9d9d9;
          font-weight: bold;
          font-size: 10pt;
          height: 25pt;
        }

        .sub-section-label {
           background-color: #f2f2f2;
           font-size: 9pt;
        }

        .content-left {
           text-align: left !important;
           padding-left: 8pt !important;
        }

        .desc-row-cell {
           min-height: 380pt !important; /* 基础高度 */
           vertical-align: top !important;
           text-align: left !important;
           padding: 0 !important;
           position: relative;
           page-break-inside: avoid;
        }

        /* 强制在说明框后换页，确保其占满当前页并分割不同部分 */
        .page-break-row {
            page-break-after: always;
        }

        .signature-cell {
           min-height: 80pt !important;
           vertical-align: top !important;
           text-align: left !important;
           padding: 0 !important;
           position: relative;
        }

        .bottom-date {
           position: absolute;
           bottom: 8pt;
           right: 12pt;
        }

        .base-info-row {
           height: 32pt;
        }

        /* --- 服务器列表样式 --- */
        .server-col {
           background-color: #f2f2f2;
           font-size: 8.5pt;
        }

        .adaptive-box {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            width: 100%;
            overflow: hidden;
        }

        .server-name {
            white-space: normal; /* 允许换行 */
            word-break: break-all;
            display: block;
            width: 100%;
            font-size: 9pt; /* 统一字号 */
        }

        .db-content-cell {
            text-align: left !important;
            padding-left: 8pt !important;
            white-space: nowrap !important; /* 强制不换行 */
        }

        .server-ip {
            font-size: 7.5pt;
            font-weight: normal;
            color: #444;
            margin-top: 1pt;
        }
      `}</style>

            <div className="ticket-container" style={{ position: 'relative' }}>
                <h1 className="main-title">安全巡检派工单</h1>

                <p className="notice-text">
                    注意：请客户务必在运维人员操作前，查看我司员工工作证，核实身份信息！！！
                </p>
                <div className="ticket-info-header">
                    工单编号：&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                </div>

                {/* 1. 基本信息表 */}
                <table className="ticket-table" style={{ borderBottom: 'none' }}>
                    <colgroup>
                        <col style={{ width: '48pt' }} />
                        <col style={{ width: 'auto' }} />
                        <col style={{ width: '60pt' }} />
                        <col style={{ width: 'auto' }} />
                        <col style={{ width: '80pt' }} />
                        <col style={{ width: 'auto' }} />
                    </colgroup>
                    <tbody>
                        <tr className="base-info-row">
                            <td className="label-cell">客户名称</td>
                            <td>{data.regionName || ''}</td>
                            <td className="label-cell">联系人</td>
                            <td></td>
                            <td className="label-cell" style={{ width: '60pt' }}>联系电话</td>
                            <td></td>
                        </tr>
                        <tr className="base-info-row">
                            <td className="label-cell">运维人员姓名</td>
                            <td></td>
                            <td className="label-cell">派工时间</td>
                            <td>{data.publicationTime ? dayjs(data.publicationTime).format('YYYY-MM-DD') : ''}</td>
                            <td colSpan={2} className="label-cell" style={{ textAlign: 'center' }}>派工签章（业务章）</td>
                        </tr>
                    </tbody>
                </table>

                {/* 2. 巡检主表 */}
                <table className="ticket-table">
                    <colgroup>
                        <col style={{ width: '48pt' }} />
                        <col style={{ width: '140pt' }} />
                        <col style={{ width: '60pt' }} />
                        {displayTargets.map((_, i) => (
                            <col key={i} />
                        ))}
                        <col style={{ width: '60pt' }} />
                    </colgroup>
                    {/* 空 thead 用于在分页顶部提供闭合边框 */}
                    <thead>
                        <tr><td colSpan={totalCols}></td></tr>
                    </thead>
                    {/* 空 tfoot 用于在分页底部提供闭合边框 */}
                    <tfoot>
                        <tr><td colSpan={totalCols}></td></tr>
                    </tfoot>
                    <tbody>
                        {/* 表头行 (仅显示一次) */}
                        <tr>
                            <td className="sub-section-label">项目</td>
                            <td className="sub-section-label">工作内容</td>
                            <td className="sub-section-label">参见<br />巡检手册</td>
                            {displayTargets.map((target, idx) => {
                                const isRealData = idx < originalTargets.length;
                                return (
                                    <td key={idx} className="server-col">
                                        <div className="adaptive-box">
                                            {isRealData ? (
                                                <>
                                                    <span className="server-name">
                                                        {target.targetName}
                                                    </span>
                                                    <span className="server-ip">{target.targetIp}</span>
                                                </>
                                            ) : (
                                                <div style={{ height: '24pt' }}></div>
                                            )}
                                        </div>
                                    </td>
                                );
                            })}
                            <td className="sub-section-label">签字</td>
                        </tr>

                        {/* 主机安全防护巡检板块 */}
                        <tr>
                            <td colSpan={totalCols} className="section-header">主机安全防护巡检</td>
                        </tr>
                        <tr>
                            <td className="label-cell">准备文件</td>
                            <td className="content-left">准备更新文件</td>
                            <td>[1]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>

                        {/* 异地备份 - 解除 rowSpan 避免分页时丢失侧边框 */}
                        <tr>
                            <td className="label-cell" style={{ borderBottom: 'none' }}>异地备份</td>
                            <td className="content-left">备份数据库</td>
                            <td>[2.1]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">备份文件服务器</td>
                            <td>[2.2]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none' }}></td>
                            <td className="content-left">备份应用服务器</td>
                            <td>[2.3]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>

                        {/* 检查主机安全 - 解除 rowSpan */}
                        <tr>
                            <td className="label-cell" style={{ borderBottom: 'none' }}>检查主机安全</td>
                            <td className="content-left">检查服务器账户</td>
                            <td>[3.1]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">检查数据库用户</td>
                            <td>[3.2]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">检查服务器防火墙端口设置</td>
                            <td>[3.3]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none' }}></td>
                            <td className="content-left">检查违规共享文件夹</td>
                            <td>[3.4]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>

                        {/* 查看日志 - 解除 rowSpan */}
                        <tr>
                            <td className="label-cell" style={{ borderBottom: 'none' }}>查看日志</td>
                            <td className="content-left">查看主机日志</td>
                            <td>[4.1]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">查看数据库日志</td>
                            <td>[4.2]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none' }}></td>
                            <td className="content-left">查看tomcat日志</td>
                            <td>[4.3]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>

                        {/* 检查设置项 - 解除 rowSpan */}
                        <tr>
                            <td className="label-cell" style={{ borderBottom: 'none' }}>检查设置项</td>
                            <td className="content-left">检查安全防护</td>
                            <td>[5.1]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">检查账号安全</td>
                            <td>[5.2]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">检查口令安全</td>
                            <td>[5.3]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none', borderBottom: 'none' }}></td>
                            <td className="content-left">检查安全配置</td>
                            <td>[5.4]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>
                        <tr>
                            <td className="label-cell" style={{ borderTop: 'none' }}></td>
                            <td className="content-left">硬盘容量检测</td>
                            <td>[5.5]</td>
                            {displayTargets.map((_, i) => <td key={i}></td>)}
                            <td></td>
                        </tr>

                        <tr className="page-break-row">
                            <td colSpan={totalCols} className="desc-row-cell">
                                <div style={{ minHeight: '380pt', padding: '10pt' }}>
                                    主机安全防护巡检情况说明：
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>

                {/* 3. 数据库巡检表 (独立表格以支持不同列宽) */}
                <table className="ticket-table" style={{ marginTop: '10mm' }}>
                    <colgroup>
                        <col style={{ width: 'auto' }} />
                        <col style={{ width: '80pt' }} />
                        <col style={{ width: '120pt' }} />
                        <col style={{ width: '60pt' }} />
                    </colgroup>
                    <tbody>
                        {/* 数据库巡检板块 */}
                        <tr>
                            <td colSpan={4} className="section-header">数据库巡检</td>
                        </tr>
                        <tr>
                            <td className="sub-section-label">工作内容</td>
                            <td className="sub-section-label">参见<br />巡检手册</td>
                            <td className="sub-section-label">备注</td>
                            <td className="sub-section-label">签字</td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查 sqlplus 部分乱码</td>
                            <td>[6.1]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">延迟分段创建</td>
                            <td>[6.2]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查表空间大小</td>
                            <td>[6.3]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">锁定与数据库运行维护等工作无关(除 SYS、SYSTEM、已备案的账号以外)的账号</td>
                            <td>[6.4]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">修改 SYS、SYSTEM 两个用户的密码</td>
                            <td>[6.5]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">查询游标总量</td>
                            <td>[6.6]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查数据库是否自动备份</td>
                            <td>[6.7]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查除应用服务器以外其他电脑设备是否可以访问数据库服务器</td>
                            <td>[6.8]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">限制具备数据库超级管理员（SYSDBA）权限的用户远程登录</td>
                            <td>[6.9]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">查询数据库密码期限是否为 1 年时间</td>
                            <td>[6.10]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查是否设置用户不能重复使用最近 5(含5次)内已使用的口令</td>
                            <td>[6.11]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查是否设置密码失败次数不得超过 6 次（不含 6 次）</td>
                            <td>[6.12]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">修改默认账户密码</td>
                            <td>[6.13]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">数据库连接超时设置</td>
                            <td>[6.14]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查是否打开了日志审计功能</td>
                            <td>[6.15.1]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查 Oracle 监听日志状态是否为开启状态</td>
                            <td>[6.17]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td className="db-content-cell">检查 oracle 日志文件是否超过 3G，Oracle 监听日志定期清理</td>
                            <td>[6.17.2]</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td colSpan={4} className="desc-row-cell">
                                <div style={{ minHeight: '380pt', padding: '10pt' }}>
                                    数据库巡检情况说明：
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>

                {/* 4. 签字收尾表 (独立表格以支持平分) */}
                <table className="ticket-table" style={{ borderTop: 'none' }}>
                    <colgroup>
                        <col style={{ width: '33.33%' }} />
                        <col style={{ width: '33.33%' }} />
                        <col style={{ width: '33.33%' }} />
                    </colgroup>
                    <tbody>
                        <tr style={{ pageBreakInside: 'avoid' }}>
                            <td className="signature-cell">
                                <div style={{ minHeight: '80pt', padding: '10pt' }}>
                                    <div>派工人员签字/盖章：</div>
                                    <div className="bottom-date">
                                        <span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</span>
                                    </div>
                                </div>
                            </td>
                            <td className="signature-cell">
                                <div style={{ minHeight: '80pt', padding: '10pt' }}>
                                    <div>操作人员签字：</div>
                                    <div className="bottom-date">
                                        <span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</span>
                                    </div>
                                </div>
                            </td>
                            <td className="signature-cell">
                                <div style={{ minHeight: '80pt', padding: '10pt' }}>
                                    <div>客户签字：</div>
                                    <div className="bottom-date">
                                        <span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;年&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;月&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;日</span>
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

export default InspectionTicketPrint;
