import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
} from '@angular/core';
import { ClrAccordionModule } from '@clr/angular/accordion';
import { DetailInputComponent } from '../../../shared/components/detail-input.component';
import { DetailFooterButton } from '../../../shared/components/base-list-page.component';
import { DETAIL_FORM_STYLES } from '../../../shared/styles/detail-form-styles';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';
import { ErrorLogRow } from '../error-log-api.service';

@Component({
  selector: 'app-error-log-detail-content',
  standalone: true,
  imports: [ClrAccordionModule, DetailInputComponent, GoNullTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      .raw-json {
        background: var(--cds-global-color-gray-50, #fafafa);
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: 4px;
        padding: 0.75rem;
        font-family: var(--app-font-mono);
        font-size: var(--app-p2-font-size);
        white-space: pre-wrap;
        word-break: break-all;
        max-height: 400px;
        overflow-y: auto;
      }

      .form-grid {
        flex: 0 0 auto;
      }

      clr-accordion {
        flex: 0 0 auto;
      }
    `,
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid">
        <app-detail-input
          label="来源"
          [value]="sourceLabel()"
          [disabled]="true"
        />

        <app-detail-input
          label="级别"
          [value]="levelLabel()"
          [disabled]="true"
        />

        <app-detail-input
          label="发生时间"
          [value]="item().createdAt | goNullTime : '-' : true"
          [disabled]="true"
        />

        <app-detail-input
          label="用户"
          [value]="item().userName || item().userId || '-'"
          [disabled]="true"
        />

        <app-detail-input
          label="IP 地址"
          [value]="item().ipAddress || '-'"
          [disabled]="true"
        />

        <app-detail-input
          label="页面/接口"
          [value]="item().apiPath || item().url || '-'"
          [disabled]="true"
        />

        <app-detail-input
          class="full-width"
          label="User-Agent"
          [value]="item().userAgent || '-'"
          [disabled]="true"
        />
      </div>

      @if (hasRaw()) {
        <clr-accordion [clrAccordionMultiPanel]="true">
          @if (item().message) {
            <clr-accordion-panel
              [clrAccordionPanelOpen]="showMessage()"
              (clrAccordionPanelOpenChange)="showMessage.set($event)"
            >
              <clr-accordion-title>错误消息</clr-accordion-title>
              <clr-accordion-content>
                <pre class="raw-json">{{ item().message }}</pre>
              </clr-accordion-content>
            </clr-accordion-panel>
          }
          @if (item().stack) {
            <clr-accordion-panel
              [clrAccordionPanelOpen]="showStack()"
              (clrAccordionPanelOpenChange)="showStack.set($event)"
            >
              <clr-accordion-title>堆栈信息</clr-accordion-title>
              <clr-accordion-content>
                <pre class="raw-json">{{ item().stack }}</pre>
              </clr-accordion-content>
            </clr-accordion-panel>
          }
          @if (item().context) {
            <clr-accordion-panel
              [clrAccordionPanelOpen]="showContext()"
              (clrAccordionPanelOpenChange)="showContext.set($event)"
            >
              <clr-accordion-title>上下文 (Context)</clr-accordion-title>
              <clr-accordion-content>
                <pre class="raw-json">{{ contextJson() }}</pre>
              </clr-accordion-content>
            </clr-accordion-panel>
          }
        </clr-accordion>
      }
    </form>
  `,
})
export class ErrorLogDetailContentComponent {
  readonly item = input.required<ErrorLogRow>();

  readonly showMessage = signal(false);
  readonly showStack = signal(false);
  readonly showContext = signal(false);

  readonly sourceLabel = computed(() => {
    const source = this.item().source;
    return source === 'frontend' ? '前端' : source === 'backend' ? '后端' : source || '-';
  });

  readonly levelLabel = computed(() => {
    const level = this.item().level;
    return level === 'error' ? '错误' : level === 'warning' ? '警告' : level || '-';
  });

  readonly hasRaw = computed(
    () => !!(this.item().message || this.item().stack || this.item().context)
  );

  readonly anyRawOpen = computed(
    () => this.showMessage() || this.showStack() || this.showContext()
  );

  readonly contextJson = computed(() => {
    const context = this.item().context || '';
    try {
      return JSON.stringify(JSON.parse(context), null, 2);
    } catch {
      return context;
    }
  });

  readonly secondaryButtons = computed<DetailFooterButton[]>(() => [
    {
      label: this.anyRawOpen() ? '收起原始报文' : '查看原始报文',
      style: 'outline',
      visible: () => this.hasRaw(),
      onClick: () => this.toggleRaw(),
    },
  ]);

  constructor() {
    effect(() => {
      this.item();
      this.showMessage.set(false);
      this.showStack.set(false);
      this.showContext.set(false);
    });
  }

  toggleRaw(): void {
    const open = !this.anyRawOpen();
    this.showMessage.set(open);
    this.showStack.set(open);
    this.showContext.set(open);
  }
}
