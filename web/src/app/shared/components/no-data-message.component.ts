import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ClrIconModule } from '@clr/angular';

/**
 * 无数据消息组件
 * 显示空状态提示信息
 */
@Component({
  selector: 'app-no-data-message',
  standalone: true,
  imports: [ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="no-data-container">
      <div class="icon-wrapper">
        <cds-icon shape="info-circle" size="24"></cds-icon>
      </div>
      <p class="message">{{ message() }}</p>
    </div>
  `,
  styles: [
    `
      .no-data-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: var(--clr-spacing-9, 4rem);
        color: var(--clr-color-neutral-600, #565656);
      }
      .icon-wrapper {
        margin-bottom: var(--clr-spacing-4, 1rem);
        color: var(--clr-color-neutral-500, #6a6a6a);
      }
      .message {
        font-size: var(--clr-p1-font-size, 0.75rem);
        text-align: center;
        max-width: 300px;
      }
    `
  ]
})
export class NoDataMessageComponent {
  readonly message = input('暂无可用数据');
}