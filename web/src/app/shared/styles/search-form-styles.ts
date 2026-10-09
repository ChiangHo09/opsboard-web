/**
 * 搜索面板表单共享样式常量（审计 DIM-B-03 / DIM-L-01 修复产物）。
 * 收敛 12 个 search-form 内部高度同构的 ::ng-deep 表单容器与日期控件样式，
 * 避免各业务搜索组件重复维护，单点收口。
 */
export const SEARCH_FORM_STYLES = `
  .search-form {
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--app-spacing-2, 0.5rem);
  }
  ::ng-deep .search-form clr-input-container,
  ::ng-deep .search-form clr-select-container,
  ::ng-deep .search-form .clr-form-control {
    margin-top: 0 !important;
    width: 100%;
    max-width: 100%;
  }
  ::ng-deep .search-form .clr-control-container,
  ::ng-deep .search-form .clr-input-wrapper,
  ::ng-deep .search-form .clr-input-group,
  ::ng-deep .search-form .clr-select-wrapper {
    width: 100% !important;
    max-width: 100% !important;
  }
  ::ng-deep .search-form .clr-input,
  ::ng-deep .search-form .clr-select {
    width: 100% !important;
    max-width: 100% !important;
  }
  ::ng-deep .search-form clr-input-container,
  ::ng-deep .search-form clr-select-container {
    display: flex;
    flex-direction: column;
  }
  ::ng-deep .search-form .clr-input,
  ::ng-deep .search-form .clr-select,
  ::ng-deep .search-form input[type='date'] {
    display: flex;
  }
  ::ng-deep .search-form input[type="date"] {
    position: relative;
  }
  ::ng-deep .search-form input[type="date"]::-webkit-calendar-picker-indicator {
    position: absolute;
    right: 0;
    cursor: pointer;
  }
`;
