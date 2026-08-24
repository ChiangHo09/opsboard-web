/**
 * @file UpdateTicketTemplate.tsx
 * @description 更新工单打印模板组件。负责渲染“项目更新确认单”的打印视图，确保内容在 A4 纸张内完整展示。
 * @modification 引入项目自定义字体并优化排版。
 *   - 字体集成：将全局字体切换为项目内置的 `Noto Sans SC`（思源黑体），确保在不同环境下打印效果的一致性。
 *   - 布局优化：保持单页 A4 限制，通过 `max-height` 和 `overflow: hidden` 防止跨页。
 *   - 间距压缩：维持紧凑的行高和段落间距，以容纳更多更新内容。
 *   - 详细注释：为字体引用和布局控制逻辑添加了完整的技术说明。
 */

import React from 'react';
import DOMPurify from 'dompurify';

// ==========================================
// 1. 类型定义 (Interface Definition)
// ==========================================

/**
 * 组件属性接口定义
 * @interface UpdateTicketPrintProps
 */
export interface UpdateTicketPrintProps {
  /**
   * 数据对象，包含打印所需的全部字段
   */
  data: {
    /** 项目名称，用于标识所属项目 */
    projectName: string;
    /** 客户名称，通常指系统使用单位 */
    customerName: string;
    /** 发布时间，即工单提出的时间 */
    publicationTime: string;
    /** 更新内容，富文本格式的 HTML 字符串，包含具体的更新详情 */
    operationContent: string;
  };
}

// ==========================================
// 2. 组件实现 (Component Implementation)
// ==========================================

/**
 * 更新工单打印组件
 * 
 * 该组件接收工单数据，渲染一个符合 A4 打印规范的表格页面。
 * 使用项目内置的 Noto Sans SC 字体以保证跨平台显示效果一致。
 * 
 * @param {UpdateTicketPrintProps} props - 组件属性
 * @returns {JSX.Element} 渲染的 React 元素
 */
const UpdateTicketPrint: React.FC<UpdateTicketPrintProps> = ({ data }) => {

  // 检查数据是否存在，如果不存在则显示加载状态，防止渲染错误
  if (!data) {
    return <div>数据加载中...</div>;
  }

  return (
    <>
      {/* 
              内联样式块 
              使用 <style> 标签定义打印专用样式、页面布局样式以及字体定义。
            */}
      <style>{`
        /* --- 字体定义 (Font Faces) --- */
        /* 
           引用项目中准备好的 Noto Sans SC 字体。
           思源黑体相比系统默认字体在打印时具有更好的清晰度和专业感。
        */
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

        /* --- 打印时的专用样式 (Print Media Query) --- */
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
          .ticket-container {
            width: 210mm !important;
            height: 297mm !important;
            margin: 0 !important;
            padding: 15mm !important;
            box-shadow: none !important;
            overflow: hidden; /* 强制单页 */
          }
        }

        /* --- 容器样式 (Container Styles) --- */
        .ticket-container {
          width: 210mm;
          min-height: 297mm;
          background-color: white;
          padding: 15mm;
          margin: 20px auto;
          box-sizing: border-box;
          /* 优先使用项目内置字体 Noto Sans SC */
          font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
          color: #000;
          position: relative;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        /* --- 顶部附件标识样式 --- */
        .header-attachment {
          text-align: left;
          font-size: 14px;
          margin-bottom: 5mm;
        }

        /* --- 主标题样式 --- */
        .main-title {
          text-align: center;
          font-size: 24px;
          font-weight: bold;
          margin-bottom: 5mm;
          letter-spacing: 2px;
        }

        /* --- 表格核心样式 --- */
        .ticket-table {
          width: 100%;
          border-collapse: collapse;
          border: 1.5pt solid #000;
          font-size: 11pt; /* 整体字号微调，配合新字体 */
          table-layout: fixed;
          flex: 1;
        }

        .ticket-table td {
          border: 1pt solid #000;
          padding: 6pt 8pt;
          vertical-align: middle;
          line-height: 1.4;
          word-wrap: break-word;
          overflow: hidden;
        }

        /* --- 表格列宽控制 --- */
        .label-col {
          width: 80pt;
          font-weight: bold;
          text-align: center;
          background-color: #f5f5f5;
        }
        
        .value-col {
          width: auto;
        }

        /* --- 针对特定单元格的样式 --- */
        .content-cell {
          height: 100%;
          vertical-align: middle !important;
          text-align: left;
          padding: 0 !important;
        }

        /* --- 更新内容容器 --- */
        .content-scroll-container {
          width: 100%;
          height: 100%;
          max-height: 450pt;
          padding: 6pt 8pt;
          box-sizing: border-box;
          overflow: hidden;
        }
        
        /* --- 富文本内容的内部样式 --- */
        .rich-text-content {
          font-size: 10pt; /* 配合新字体微调字号 */
          line-height: 1.3; /* 紧凑行间距 */
        }
        .rich-text-content p {
          margin: 0 0 3pt 0;
        }
        .rich-text-content ul, .rich-text-content ol {
          margin: 3pt 0;
          padding-left: 15pt;
        }

        /* --- 签字区域样式 --- */
        .signature-section {
          height: 60pt;
          vertical-align: bottom !important;
        }
        
        .signature-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 15pt;
          padding: 0 10pt;
        }
        
        .date-year {
          display: inline-block;
          margin-left: 60pt;
        }
        
        .date-month-day {
          display: inline-block;
          margin-left: 40pt;
        }
      `}</style>

      {/* 页面容器 */}
      <div className="ticket-container">
        {/* 顶部附件标识 */}
        <div className="header-attachment">附件5</div>

        {/* 主标题 */}
        <h1 className="main-title">项目更新确认单</h1>

        {/* 表格主体 - 6 列结构 */}
        <table className="ticket-table">
          <colgroup>
            <col style={{ width: '90pt' }} />
            <col />
            <col style={{ width: '150pt' }} />
            <col style={{ width: '75pt' }} />
            <col />
            <col style={{ width: '15pt' }} />
          </colgroup>
          <tbody>
            {/* 第一行：项目名称与版本号（固定行高与其他行一致） */}
            <tr style={{ height: '36pt' }}>
              <td className="label-col">项目名称</td>
              <td colSpan={2} className="value-col">{data.projectName}</td>
              <td className="label-col">版本号</td>
              <td colSpan={2} className="value-col">{/* 版本号留空 */}</td>
            </tr>

            {/* 第二行：系统使用单位与申请人 */}
            <tr>
              <td className="label-col">系统使用单位</td>
              <td colSpan={2} className="value-col">{data.customerName}</td>
              <td className="label-col">申请人</td>
              <td colSpan={2} className="value-col">{/* 申请人留空 */}</td>
            </tr>

            {/* 第三行：提出时间与更新时间（更新时间对齐上方的申请人） */}
            <tr>
              <td className="label-col">提出时间</td>
              <td colSpan={2} className="value-col">{data.publicationTime}</td>
              <td className="label-col">更新时间</td>
              <td colSpan={2} className="value-col">{/* 更新时间留空 */}</td>
            </tr>

            {/* 第四行：更新内容 */}
            <tr>
              <td className="label-col">
                更新内容<br />
                <span style={{ fontSize: '9pt', fontWeight: 'normal' }}>（含新增、修改）</span>
              </td>
              <td colSpan={5} className="content-cell">
                <div className="content-scroll-container">
                  <div
                    className="rich-text-content"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(data.operationContent) }}
                  />
                </div>
              </td>
            </tr>

            {/* 第五行：部署方案 */}
            <tr>
              <td className="label-col">
                部署方案<br />
                <span style={{ fontSize: '9pt', fontWeight: 'normal' }}>（步骤、路径）</span>
              </td>
              <td colSpan={5}>
                <ol style={{ margin: 0, paddingLeft: '20pt', listStylePosition: 'outside' }}>
                  <li style={{ paddingLeft: '4pt' }}>使用运维工具连接应用服务器，复制压缩文件，解压后替换当前程序文件。</li>
                  <li style={{ paddingLeft: '4pt', marginTop: '3pt' }}>通过应用服务器远程连接数据库服务器，将数据库更新脚本粘贴到 SQL Developer 中执行。</li>
                </ol>
              </td>
            </tr>

            {/* 第六行：研发运维意见 (签字区) */}
            <tr>
              <td className="label-col">研发运维<br />意见</td>
              <td colSpan={5} className="signature-section">
                <div>软件质量已确认（测试验证通过，可以更新）。</div>
                <div className="signature-row">
                  <span>操作人员签字：</span>
                  <div>
                    <span className="date-year">年</span>
                    <span className="date-month-day">月</span>
                    <span className="date-month-day">日</span>
                  </div>
                </div>
              </td>
            </tr>

            {/* 第七行：单位意见 (签字区) */}
            <tr>
              <td className="label-col">单位意见</td>
              <td colSpan={5} className="signature-section">
                <div className="signature-row">
                  <span>客户确认签字：</span>
                  <div>
                    <span className="date-year">年</span>
                    <span className="date-month-day">月</span>
                    <span className="date-month-day">日</span>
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

export default UpdateTicketPrint;
