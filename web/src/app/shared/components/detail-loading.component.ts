import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ClrSpinnerModule } from '@clr/angular';

/**
 * 详情加载组件
 * 显示加载中的旋转器和提示文字
 */
@Component({
  selector: 'app-detail-loading',
  standalone: true,
  imports: [ClrSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="loading-container">
      <clr-spinner clrSmall></clr-spinner>
      <p class="loading-text">正在加载数据...</p>
    </div>
  `,
  styles: [
    `
      .loading-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: var(--clr-spacing-9, 4rem);
        min-height: 200px;
      }
      .loading-text {
        margin-top: var(--clr-spacing-4, 1rem);
        color: var(--clr-color-neutral-700, #313131);
        font-size: var(--clr-p1-font-size, 0.75rem);
      }
    `
  ]
})
export class DetailLoadingComponent {}