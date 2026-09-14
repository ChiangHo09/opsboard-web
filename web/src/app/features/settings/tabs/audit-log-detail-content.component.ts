import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { AuditLogRow } from '../audit-log-api.service';
import { getFieldLabel, formatValue } from '../../../shared/utils/audit-log-mapper';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';

interface ParsedDetails {
  body: Record<string, unknown>;
  metadata: Record<string, unknown>;
}

@Component({
  selector: 'app-audit-log-detail-content',
  standalone: true,
  imports: [GoNullTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem 0; }
      .field-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.75rem; }
      .field-readonly { display: flex; flex-direction: column; gap: 0.25rem; padding: 0.5rem 0; }
      .field-label { font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-semibold); color: var(--cds-global-color-gray-600, #565656); }
      .field-value { font-size: var(--app-p0-font-size); word-break: break-all; }
      .section-title { font-size: var(--app-p0-font-size); font-weight: var(--cds-alias-typography-font-weight-semibold); margin: 0.5rem 0 0.25rem; }
      .details-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.5rem; }
      .detail-item { display: flex; flex-direction: column; gap: 0.125rem; }
      .detail-key { font-size: var(--app-p2-font-size); color: var(--cds-global-color-gray-600, #565656); font-weight: var(--cds-alias-typography-font-weight-semibold); }
      .detail-val { font-size: var(--app-p1-font-size); word-break: break-all; white-space: pre-wrap; }
      .raw-toggle { cursor: pointer; color: var(--app-color-action-600, #0072a3); font-size: var(--app-p1-font-size); background: none; border: none; padding: 0; text-decoration: underline; }
      .raw-json { background: var(--cds-global-color-gray-50, #fafafa); border: 1px solid var(--cds-global-color-gray-200, #cccccc); border-radius: 4px; padding: 0.75rem; font-family: var(--app-font-mono); font-size: var(--app-p2-font-size); white-space: pre-wrap; word-break: break-all; max-height: 400px; overflow-y: auto; }
    `
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="field-grid">
        <div class="field-readonly">
          <span class="field-label">操作用户</span>
          <span class="field-value">{{ item().userName || item().userId || '-' }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">行为类别</span>
          <span class="field-value">{{ item().action || '-' }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">操作时间</span>
          <span class="field-value">{{ item().createdAt | goNullTime }}</span>
        </div>
      </div>

      @if (parsedBodyKeys().length > 0) {
        <div class="section-title">业务参数 (Body)</div>
        <div class="details-grid">
          @for (key of parsedBodyKeys(); track key) {
            <div class="detail-item">
              <span class="detail-key">{{ getFieldLabel(key) }}</span>
              <span class="detail-val">{{ formatValue(parsedBody()[key]) }}</span>
            </div>
          }
        </div>
      }

      @if (parsedMetadataKeys().length > 0) {
        <div class="section-title">元数据</div>
        <div class="details-grid">
          @for (key of parsedMetadataKeys(); track key) {
            <div class="detail-item">
              <span class="detail-key">{{ getFieldLabel(key) }}</span>
              <span class="detail-val">{{ formatValue(parsedMetadata()[key]) }}</span>
            </div>
          }
        </div>
      }

      @if (item().details) {
        <button type="button" class="raw-toggle" (click)="showRaw.set(!showRaw())">
          {{ showRaw() ? '收起原始报文' : '查看原始报文' }}
        </button>
        @if (showRaw()) {
          <pre class="raw-json">{{ rawJson() }}</pre>
        }
      }
    </form>
  `
})
export class AuditLogDetailContentComponent {
  readonly item = input.required<AuditLogRow>();
  readonly saved = output<void>();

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

  constructor() {
    effect(() => {
      this.item();
      this.showRaw.set(false);
    });
  }
}
