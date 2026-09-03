import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { ClarityModule } from '@clr/angular';

export interface Region {
  code: string;
  name: string;
  parentCode: string;
  regionLevel: 1 | 2 | 3;
}

export interface RegionSelection {
  provinceId: string;
  cityId: string;
  districtId: string;
}

@Component({
  selector: 'app-region-cascader',
  standalone: true,
  imports: [ClarityModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="region-cascader" [class.disabled]="disabled()">
      <div class="cascader-row">
        <div class="cascader-field">
          <label class="cascader-label">省/直辖市</label>
          <select
            class="clr-select cascader-select"
            [value]="selectedProvinceId()"
            (change)="onProvinceChange($event)"
            [disabled]="disabled()"
          >
            <option value="">请选择省份</option>
            @for (p of provinces(); track p.code) {
              <option [value]="p.code">{{ p.name }}</option>
            }
          </select>
        </div>

        <div class="cascader-field">
          <label class="cascader-label">市</label>
          <select
            class="clr-select cascader-select"
            [value]="selectedCityId()"
            (change)="onCityChange($event)"
            [disabled]="disabled() || !selectedProvinceId()"
          >
            <option value="">请选择城市</option>
            @for (c of cities(); track c.code) {
              <option [value]="c.code">{{ c.name }}</option>
            }
          </select>
        </div>

        <div class="cascader-field">
          <label class="cascader-label">区/县</label>
          <select
            class="clr-select cascader-select"
            [value]="selectedDistrictId()"
            (change)="onDistrictChange($event)"
            [disabled]="disabled() || !selectedCityId()"
          >
            <option value="">请选择区县</option>
            @for (d of districts(); track d.code) {
              <option [value]="d.code">{{ d.name }}</option>
            }
          </select>
        </div>
      </div>

      @if (error()) {
        <div class="cascader-error">
          <cds-icon shape="exclamation-circle" size="16"></cds-icon>
          {{ error() }}
        </div>
      }
    </div>
  `,
  styles: [
    `
      .region-cascader {
        width: 100%;
      }
      .region-cascader.disabled {
        opacity: 0.6;
        pointer-events: none;
      }
      .cascader-row {
        display: flex;
        gap: var(--clr-spacing-3, 0.75rem);
        flex-wrap: wrap;
      }
      .cascader-field {
        flex: 1;
        min-width: 160px;
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-1, 0.25rem);
      }
      .cascader-label {
        font-size: var(--clr-p4-font-size, 0.55rem);
        color: var(--clr-color-neutral-600, #666666);
      }
      .cascader-select {
        width: 100%;
      }
      .cascader-error {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-1, 0.25rem);
        margin-top: var(--clr-spacing-2, 0.5rem);
        color: var(--clr-color-danger-600, #e62700);
        font-size: var(--clr-p4-font-size, 0.55rem);
      }
    `,
  ],
})
export class RegionCascaderComponent {
  readonly regions = input.required<Region[]>();
  readonly provinceId = input('');
  readonly cityId = input('');
  readonly districtId = input('');
  readonly error = input('');
  readonly disabled = input(false);

  readonly regionChange = output<RegionSelection>();

  readonly selectedProvinceId = signal('');
  readonly selectedCityId = signal('');
  readonly selectedDistrictId = signal('');

  readonly provinces = computed(() =>
    this.regions().filter((r) => r.regionLevel === 1)
  );

  readonly cities = computed(() => {
    const pid = this.selectedProvinceId();
    if (!pid) return [];
    return this.regions().filter(
      (r) => r.regionLevel === 2 && r.parentCode === pid
    );
  });

  readonly districts = computed(() => {
    const cid = this.selectedCityId();
    if (!cid) return [];
    return this.regions().filter(
      (r) => r.regionLevel === 3 && r.parentCode === cid
    );
  });

  constructor() {
    effect(() => {
      this.selectedProvinceId.set(this.provinceId());
    });
    effect(() => {
      this.selectedCityId.set(this.cityId());
    });
    effect(() => {
      this.selectedDistrictId.set(this.districtId());
    });
  }

  onProvinceChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedProvinceId.set(value);
    this.selectedCityId.set('');
    this.selectedDistrictId.set('');
    this.emitChange();
  }

  onCityChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedCityId.set(value);
    this.selectedDistrictId.set('');
    this.emitChange();
  }

  onDistrictChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedDistrictId.set(value);
    this.emitChange();
  }

  private emitChange(): void {
    this.regionChange.emit({
      provinceId: this.selectedProvinceId(),
      cityId: this.selectedCityId(),
      districtId: this.selectedDistrictId(),
    });
  }
}
