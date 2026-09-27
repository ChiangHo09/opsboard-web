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
import { getFieldLabel, formatValue } from '../../../shared/utils/audit-log-mapper';
import { AuditLogRow } from '../audit-log-api.service';

interface ParsedDetails {
  body: Record<string, unknown>;
  metadata: Record<string, unknown>;
}

@Component({
  selector: 'app-audit-log-detail-content',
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
          label="操作用户"
          [value]="item().userName || item().userId || '-'"
          [disabled]="true"
        />

        <app-detail-input
          label="行为类别"
          [value]="item().action || '-'"
          [disabled]="true"
        />

        <app-detail-input
          label="操作时间"
          [value]="item().createdAt | goNullTime : '-' : true"
          [disabled]="true"
        />

        @if (parsedBodyKeys().length > 0) {
          <div class="section-title full-width">业务参数 (Body)</div>
          @for (key of parsedBodyKeys(); track key) {
            <app-detail-input
              [label]="getFieldLabel(key)"
              [value]="formatValue(parsedBody()[key])"
              [disabled]="true"
            />
          }
        }

        @if (parsedMetadataKeys().length > 0) {
          <div class="section-title full-width">元数据</div>
          @for (key of parsedMetadataKeys(); track key) {
            <app-detail-input
              [label]="getFieldLabel(key)"
              [value]="formatValue(parsedMetadata()[key])"
              [disabled]="true"
            />
          }
        }
      </div>

      @if (item().details) {
        <clr-accordion>
          <clr-accordion-panel
            [clrAccordionPanelOpen]="showRaw()"
            (clrAccordionPanelOpenChange)="showRaw.set($event)"
          >
            <clr-accordion-title>原始报文</clr-accordion-title>
            <clr-accordion-content>
              <pre class="raw-json">{{ rawJson() }}</pre>
            </clr-accordion-content>
          </clr-accordion-panel>
        </clr-accordion>
      }
    </form>
  `,
})
export class AuditLogDetailContentComponent {
  readonly item = input.required<AuditLogRow>();

  readonly showRaw = signal(false);

  readonly getFieldLabel = getFieldLabel;
  readonly formatValue = formatValue;

  readonly parsedDetails = computed<ParsedDetails>(() => {
    const details = this.item().details;
    if (!details) return { body: {}, metadata: {} };
    try {
      const parsed = JSON.parse(details) as Record<string, unknown>;
      const { body, ...rest } = parsed;
      return {
        body: (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>,
        metadata: rest,
      };
    } catch {
      return { body: {}, metadata: {} };
    }
  });

  readonly parsedBody = computed(() => this.parsedDetails().body);
  readonly parsedMetadata = computed(() => this.parsedDetails().metadata);
  readonly parsedBodyKeys = computed(() => Object.keys(this.parsedBody()));
  readonly parsedMetadataKeys = computed(() => Object.keys(this.parsedMetadata()));

  readonly rawJson = computed(() => {
    try {
      return JSON.stringify(JSON.parse(this.item().details || '{}'), null, 2);
    } catch {
      return this.item().details || '';
    }
  });

  readonly secondaryButtons = computed<DetailFooterButton[]>(() => [
    {
      label: this.showRaw() ? '收起原始报文' : '查看原始报文',
      style: 'outline',
      visible: () => !!this.item().details,
      onClick: () => this.showRaw.update((open) => !open),
    },
  ]);

  constructor() {
    effect(() => {
      this.item();
      this.showRaw.set(false);
    });
  }
}
