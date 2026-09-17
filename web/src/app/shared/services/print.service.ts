import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class PrintService {
  /**
   * 将指定的 DOM 元素内容提取到独立的无痕 iframe 中触发系统打印。
   * 彻底隔离主页面布局与样式干扰，只输出目标单据。
   *
   * @param element 需要打印的根 DOM 元素
   * @param documentTitle 打印时的文档标题（同时决定另存为 PDF 时的默认文件名）
   */
  printElement(element: HTMLElement, documentTitle = '工单'): Promise<void> {
    return new Promise((resolve) => {
      // 1. 创建隐式 iframe
      const iframe = document.createElement('iframe');
      iframe.setAttribute(
        'style',
        'position:fixed;right:100%;bottom:100%;width:0;height:0;border:none;visibility:hidden;'
      );
      document.body.appendChild(iframe);

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) {
        document.body.removeChild(iframe);
        resolve();
        return;
      }

      // 2. 拷贝主页面的外部样式表和内嵌样式
      let stylesHtml = '';
      const styleElements = document.querySelectorAll('link[rel="stylesheet"], style');
      styleElements.forEach((node) => {
        stylesHtml += node.outerHTML;
      });

      // 3. 构建打印专用文档结构，注入标准 A4 与字体基线定义
      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>${documentTitle}</title>
            ${stylesHtml}
            <style>
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
            </style>
          </head>
          <body>
            ${element.innerHTML}
          </body>
        </html>
      `);
      doc.close();

      const win = iframe.contentWindow;
      if (!win) {
        document.body.removeChild(iframe);
        resolve();
        return;
      }

      // 4. 等待资源加载完成后执行打印并在关闭后自动清理
      const executePrint = () => {
        setTimeout(() => {
          win.focus();
          win.print();
          // 在打印弹窗关闭后回收 iframe
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
            resolve();
          }, 500);
        }, 250);
      };

      if (doc.readyState === 'complete') {
        executePrint();
      } else {
        iframe.onload = executePrint;
      }
    });
  }
}
