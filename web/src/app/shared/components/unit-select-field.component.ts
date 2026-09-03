import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ClarityModule } from '@clr/angular';

export type StorageUnit = 'GB' | 'TB';

@Component({
  selector: 'app-unit-select-field',
  standalone: true,
  imports: [ClarityModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="unit-select-field" [class.readonly]="!isEditing()">
      <label class="field-label">{{ label() }}</label>
      <div class="field-input-row">
        @if (isEditing()) {
          <input
            type="number"
            class="clr-input value-input"
            [value]="value()"
            [min]="0"
            (input)="onValueInput($event)"
            placeholder="0"
          />
          <select
            class="clr-select unit-select"
            [value]="unit()"
            (change)="onUnitChange($event)"
          >
            <option value="GB">GB</option>
            <option value="TB">TB</option>
          </select>
        } @else {
          <span class="readonly-value">{{ value() }} {{ unit() }}</span>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .unit-select-field {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-1, 0.25rem);
      }
      .field-label {
        font-size: var(--clr-p4-font-size, 0.55rem);
        color: var(--clr-color-neutral-600, #666666);
      }
      .field-input-row {
        display: flex;
        gap: var(--clr-spacing-2, 0.5rem);
        align-items: center;
      }
      .value-input {
        flex: 1;
        min-width: 0;
      }
      .unit-select {
        width: 80px;
        flex-shrink: 0;
      }
      .readonly-value {
        font-size: var(--clr-p2-font-size, 0.65rem);
        color: var(--clr-color-neutral-800, #1a1a1a);
      }
      .readonly {
        opacity: 0.9;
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
