import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { SEARCH_FORM_STYLES } from '../../../shared/styles/search-form-styles';

export interface VersionLogSearchParams {
  version: string;
  startTime: string;
  endTime: string;
  logContent: string;
}

@Component({
  selector: 'app-version-log-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>版本号</label>
        <input clrInput type="text" [ngModel]="values().version" (ngModelChange)="updateField('version', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>构建日期起始</label>
        <input clrInput type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>构建日期截止</label>
        <input clrInput type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>日志内容</label>
        <input clrInput type="text" [ngModel]="values().logContent" (ngModelChange)="updateField('logContent', $event)" />
      </clr-input-container>
    </div>
  `,
  styles: [SEARCH_FORM_STYLES],
})
export class VersionLogSearchFormComponent {
  readonly values = input.required<VersionLogSearchParams>();
  readonly onChange = input.required<(v: VersionLogSearchParams) => void>();

  updateField(field: keyof VersionLogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
