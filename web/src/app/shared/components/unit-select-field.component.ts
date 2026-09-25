import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';

export type StorageUnit = 'GB' | 'TB';

@Component({
  selector: 'app-unit-select-field',
  standalone: true,
  imports: [ClrInputModule, ClrSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isEditing()) {
      <div class="field-input-row">
        <clr-input-container class="value-container">
          <label>{{ label() }}</label>
          <input
            clrInput
            type="number"
            [min]="0"
            [value]="value()"
            (input)="onValueInput($event)"
            placeholder="0"
          />
        </clr-input-container>
        <clr-select-container class="unit-container">
          <label>单位</label>
          <select clrSelect [value]="unit()" (change)="onUnitChange($event)">
            <option value="GB">GB</option>
            <option value="TB">TB</option>
          </select>
        </clr-select-container>
      </div>
    } @else {
      <div class="unit-select-field readonly-value-row">
        <label class="field-label">{{ label() }}</label>
        <div class="readonly-input-display">
          <span class="readonly-value">{{ value() }} {{ unit() }}</span>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .unit-select-field {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
      }
      .field-label {
        font-size: var(--app-p4-font-size);
        color: var(--cds-global-color-gray-500, #666666);
      }
      .field-input-row {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
        align-items: flex-end;
      }
      clr-input-container.value-container {
        flex: 1;
        min-width: 0;
      }
      clr-select-container.unit-container {
        width: 110px;
        flex-shrink: 0;
      }
      .readonly-value-row {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
      }
      .readonly-input-display {
        border-bottom: 1px solid var(--cds-global-color-gray-500, #666666);
        padding-bottom: var(--app-spacing-1, 0.25rem);
        min-height: 1.5rem;
      }
      .readonly-value {
        font-size: var(--app-p2-font-size);
        color: var(--clr-forms-text-disabled-color, #6a7a81);
      }
    `,
  ],
})
export class UnitSelectFieldComponent {
  readonly value = input(0);
  readonly unit = input<StorageUnit>('GB');
  readonly label = input('');
  readonly isEditing = input(false);

  readonly valueChange = output<number>();
  readonly unitChange = output<StorageUnit>();

  onValueInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const num = parseFloat(target.value);
    if (!isNaN(num) && num >= 0) {
      this.valueChange.emit(num);
    }
  }

  onUnitChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.unitChange.emit(target.value as StorageUnit);
  }
}
