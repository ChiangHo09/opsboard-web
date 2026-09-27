import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIconModule, ClrModalModule } from '@clr/angular';
import { ClrFormsModule } from '@clr/angular/forms';
import { DETAIL_FORM_STYLES } from '../styles/detail-form-styles';

const STACK_TRACE = `panic: fatal error: KFC-CrazyThursday-Whoever-V-Me-50

1.  insufficient funds: balance insufficient, please recharge or find a sponsor
    1). github.com/me/life/internal/wallet.(*Wallet).Pay
        /home/me/project/life/internal/wallet/wallet.go:39

2.  sql: no rows in result set (error 404: savings not found)
    1). github.com/me/life/internal/dao.(*BankDatabase).QueryBalance
        /home/me/project/life/internal/dao/bank_database.go:233

3.  context deadline exceeded: waiting for sponsor response... (timeout after 999999ms)
    1). github.com/me/life/internal/service/social.(*sSocialCircle).RequestV50
        /home/me/project/life/internal/service/social/social.go:50

goroutine 1 [running]:
github.com/me/life/internal/service/kfc.(*sKfc).OrderCrazyThursday(...)
    /home/me/project/life/internal/service/kfc/kfc.go:88
main.main()
    /home/me/project/life/main.go:1 +0x42
exit status 2`;

@Component({
  selector: 'app-crazy-thursday-egg',
  standalone: true,
  imports: [ClrIconModule, ClrModalModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-modal
      [clrModalOpen]="open()"
      [clrModalSize]="'lg'"
      [clrModalClosable]="true"
      (clrModalOpenChange)="openChange.emit($event)"
    >
      <h3 class="modal-title egg-title">
        <span class="egg-icon"><cds-icon shape="error-standard" size="24"></cds-icon></span>
        <span class="egg-title-text">
          <span class="egg-title-main">Runtime Exception Detected</span>
          <span class="egg-title-sub">A critical system error has occurred. Stack trace dump follows:</span>
        </span>
      </h3>
      <div class="modal-body detail-modal-body">
        <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
          <pre class="egg-stack">{{ stackTrace }}</pre>
        </form>
      </div>
      <div class="modal-footer egg-footer">
        <span class="egg-brand">Crazy Thursday</span>
        <span class="egg-actions">
          <button type="button" class="btn btn-outline" (click)="openChange.emit(false)">下次一定</button>
          <button type="button" class="btn btn-primary" (click)="openChange.emit(false)">下班就去</button>
        </span>
      </div>
    </clr-modal>
  `,
  styles: [
    DETAIL_FORM_STYLES,
    `
      :host {
        display: block;
        flex: 0 0 auto;
        height: 0;
        min-height: 0;
        overflow: visible;
      }
      .egg-title {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-3, 0.75rem);
        margin: 0;
      }
      .egg-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 48px;
        height: 48px;
        flex-shrink: 0;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: var(--cds-alias-status-danger-tint, #fde7e7);
        color: var(--cds-alias-status-danger, #c92100);
      }
      .egg-title-text {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
        min-width: 0;
      }
      .egg-title-main {
        font-size: var(--app-h5-font-size, 1rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-800, #1a1a1a);
        line-height: 1.2;
      }
      .egg-title-sub {
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .egg-stack {
        margin: 0;
        padding: 0.75rem;
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: 4px;
        background: var(--cds-global-color-gray-50, #fafafa);
        font-family: var(--app-font-mono);
        font-size: var(--app-p2-font-size, 0.75rem);
        line-height: 1.6;
        color: var(--cds-global-color-gray-700, #313131);
        white-space: pre-wrap;
        word-break: break-all;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
      }
      .egg-footer {
        justify-content: space-between;
        align-items: center;
        padding-top: 0;
      }
      .egg-brand {
        font-size: var(--app-p3-font-size, 0.6875rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .egg-actions {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
      }
    `,
  ],
})
export class CrazyThursdayEggComponent {
  readonly open = input(false);
  readonly openChange = output<boolean>();
  readonly stackTrace = STACK_TRACE;
}
