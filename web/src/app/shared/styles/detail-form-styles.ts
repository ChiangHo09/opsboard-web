/**
 * 详情页表单共享样式常量。
 * 各详情页组件在 styles 数组中引用：`styles: [DETAIL_FORM_STYLES, '...组件私有样式...']`
 * 断点统一走 styles/_responsive.scss mixin（V6 约束：全工程 @media 只在该文件）。
 */
export const DETAIL_FORM_STYLES = `
  @use 'styles/responsive' as r;

  :host {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }

  .detail-content {
    display: flex;
    flex-direction: column;
    gap: var(--app-form-section-gap, 1rem);
    padding: var(--app-form-section-gap, 1rem);
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  .form-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--app-form-grid-gap, 0.75rem);
    align-content: start;
    min-height: 0;
  }

  @include r.form-single-col {
    .form-grid {
      grid-template-columns: 1fr;
    }
  }

  .full-width {
    grid-column: 1 / -1;
  }

  .three-col-row {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: var(--app-form-grid-gap, 0.75rem);
    grid-column: 1 / -1;
  }

  @include r.form-single-col {
    .three-col-row {
      grid-template-columns: 1fr;
    }
  }

  .custom-field {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }

  .rtf-container {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .rtf-container .clr-control-container {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    margin-top: 0.25rem;
  }

  .required {
    color: var(--cds-alias-status-danger, #e62700);
    margin-left: 2px;
  }

  .section-title {
    font-size: var(--app-p0-font-size);
    font-weight: var(--cds-alias-typography-font-weight-semibold);
    color: var(--clr-p6-color, #565656);
    padding: 8px 0 0;
    margin-top: 4px;
  }

  .section-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 24px;
    color: var(--cds-global-color-gray-500, #999);
    background: var(--cds-global-color-gray-50, #f5f5f5);
    border-radius: 6px;
    margin-top: 8px;
  }

  /* Clarity 表单控件网格内垂直外边距清零与宽度覆盖 */
  ::ng-deep .form-grid clr-input-container,
  ::ng-deep .form-grid clr-select-container,
  ::ng-deep .form-grid clr-textarea-container,
  ::ng-deep .form-grid .clr-form-control,
  .custom-field {
    margin-top: var(--app-form-control-margin-top, 0px) !important;
    width: 100%;
  }

  ::ng-deep .form-grid .clr-control-container,
  ::ng-deep .form-grid .clr-input-wrapper,
  ::ng-deep .form-grid .clr-input-group,
  ::ng-deep .form-grid .clr-select-wrapper {
    width: 100% !important;
    max-width: 100% !important;
  }

  ::ng-deep .form-grid .clr-input,
  ::ng-deep .form-grid .clr-select {
    width: 100% !important;
    max-width: 100% !important;
  }

  /* 日期选择器样式 */
  ::ng-deep input[type="date"] {
    position: relative;
  }

  ::ng-deep input[type="date"]::-webkit-calendar-picker-indicator {
    position: absolute;
    right: 0;
    cursor: pointer;
  }
`;
