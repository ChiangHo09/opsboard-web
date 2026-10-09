/**
 * 工单打印占位（未匹配模板）共享样式常量。
 * 各工单组件在 styles 数组中引用：`styles: [PRINT_PLACEHOLDER_STYLES, '...组件私有样式...']`
 * 原三处内联裸值（padding/background/border/color/字号）统一收敛到设计令牌。
 */
export const PRINT_PLACEHOLDER_STYLES = `
  .print-placeholder {
    padding: var(--app-spacing-9, 3.75rem);
    text-align: center;
    background: var(--cds-global-color-gray-50, #f9f9f9);
    border: 1px solid var(--cds-global-color-gray-200, #dddddd);
  }
  .print-placeholder h2 {
    color: var(--cds-global-color-gray-600, #555555);
  }
  .print-placeholder p {
    color: var(--cds-global-color-gray-500, #777777);
  }
  .print-placeholder .print-placeholder-hint {
    margin-top: var(--app-spacing-5, 1.25rem);
    color: var(--cds-global-color-gray-400, #999999);
    font-size: var(--app-p1-font-size, 0.8125rem);
  }
`;
