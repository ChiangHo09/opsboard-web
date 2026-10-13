import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrIconModule } from '@clr/angular/icon';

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
  imports: [ClrInputModule, ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="region-cascader" [class.disabled]="disabled()">
      <div class="cascader-row">

        <div class="searchable-wrapper cascader-field">
          <clr-input-container #provinceContainer>
            <label>省/直辖市</label>
            <input clrInput type="text" autocomplete="off" [disabled]="disabled()" placeholder="搜索省份..." [value]="provinceSearch()" (input)="onProvinceInput($event)" (focus)="onProvinceFocus()" (blur)="onProvinceBlur()" />
          </clr-input-container>
          @if (!disabled() && selectedProvinceId()) {
            <button type="button" class="search-clear" (mousedown)="onClear($event, 'province')" title="清除省份">
              <cds-icon shape="times" size="16"></cds-icon>
            </button>
          }
          @if (provinceDropdownOpen() && filteredProvinces().length > 0) {
            <ul class="app-dropdown-menu"
              style="position: fixed; margin-top: 0;"
              [style.top.px]="provinceDropdownTop()"
              [style.left.px]="provinceDropdownLeft()"
              [style.width.px]="provinceDropdownWidth()">
              @for (p of filteredProvinces(); track p.code) {
                <li class="app-dropdown-item" (mousedown)="selectProvince(p)" [class.selected]="p.code === selectedProvinceId()">{{ p.name }}</li>
              }
            </ul>
          }
        </div>

        <div class="searchable-wrapper cascader-field">
          <clr-input-container #cityContainer>
            <label>市</label>
            <input clrInput type="text" autocomplete="off" [disabled]="disabled() || !selectedProvinceId()" placeholder="搜索城市..." [value]="citySearch()" (input)="onCityInput($event)" (focus)="onCityFocus()" (blur)="onCityBlur()" />
          </clr-input-container>
          @if (!disabled() && selectedCityId()) {
            <button type="button" class="search-clear" (mousedown)="onClear($event, 'city')" title="清除城市">
              <cds-icon shape="times" size="16"></cds-icon>
            </button>
          }
          @if (cityDropdownOpen() && filteredCities().length > 0) {
            <ul class="app-dropdown-menu"
              style="position: fixed; margin-top: 0;"
              [style.top.px]="cityDropdownTop()"
              [style.left.px]="cityDropdownLeft()"
              [style.width.px]="cityDropdownWidth()">
              @for (c of filteredCities(); track c.code) {
                <li class="app-dropdown-item" (mousedown)="selectCity(c)" [class.selected]="c.code === selectedCityId()">{{ c.name }}</li>
              }
            </ul>
          }
        </div>

        <div class="searchable-wrapper cascader-field">
          <clr-input-container #districtContainer>
            <label>区/县</label>
            <input clrInput type="text" autocomplete="off" [disabled]="disabled() || !selectedCityId()" placeholder="搜索区县..." [value]="districtSearch()" (input)="onDistrictInput($event)" (focus)="onDistrictFocus()" (blur)="onDistrictBlur()" />
          </clr-input-container>
          @if (!disabled() && selectedDistrictId()) {
            <button type="button" class="search-clear" (mousedown)="onClear($event, 'district')" title="清除区县">
              <cds-icon shape="times" size="16"></cds-icon>
            </button>
          }
          @if (districtDropdownOpen() && filteredDistricts().length > 0) {
            <ul class="app-dropdown-menu"
              style="position: fixed; margin-top: 0;"
              [style.top.px]="districtDropdownTop()"
              [style.left.px]="districtDropdownLeft()"
              [style.width.px]="districtDropdownWidth()">
              @for (d of filteredDistricts(); track d.code) {
                <li class="app-dropdown-item" (mousedown)="selectDistrict(d)" [class.selected]="d.code === selectedDistrictId()">{{ d.name }}</li>
              }
            </ul>
          }
        </div>

      </div>
    </div>
  `,
  styles: [
    `
      /* 底部预留 2px：Clarity 的 .clr-input-group 1px 下边框超出 .clr-input-wrapper（24px），
         预留后父级 overflow:hidden 折叠容器不会裁掉下边框 */
      .region-cascader { width: 100%; padding-bottom: 2px; }
      .region-cascader.disabled { pointer-events: none; }
      .cascader-row { display: flex; gap: var(--app-spacing-3, 0.75rem); flex-wrap: wrap; }
      .cascader-field { flex: 1; min-width: 160px; }

      .searchable-wrapper { position: relative; }
      ::ng-deep .searchable-wrapper .clr-input { padding-right: 28px !important; width: 100% !important; max-width: 100% !important; }
      ::ng-deep .cascader-field .clr-input-group:has(input:disabled) {
        border-bottom-color: var(--clr-forms-border-disabled-color);
      }

      /* 清除按钮与 SearchableComboboxComponent 的 .combobox-clear 保持完全一致 */
      .search-clear {
        position: absolute;
        right: 6px;
        bottom: 2px;
        background: none;
        border: none;
        cursor: pointer;
        padding: 2px;
        color: var(--cds-global-color-gray-600, #6a6a6a);
        display: flex;
        line-height: 1;
        z-index: 10;
      }
      .search-clear:hover {
        color: var(--cds-alias-status-danger, #e62700);
      }

      ::ng-deep .cascader-field clr-input-container { display: flex; flex-direction: column; align-items: stretch; width: 100%; }
      ::ng-deep .cascader-field .clr-control-container, ::ng-deep .cascader-field .clr-input-wrapper { width: 100% !important; max-width: 100% !important; }
    `,
  ],
})
export class RegionCascaderComponent {
  readonly regions = input.required<Region[]>();
  readonly provinceId = input('');
  readonly cityId = input('');
  readonly districtId = input('');
  readonly disabled = input(false);

  readonly regionChange = output<RegionSelection>();

  @ViewChild('provinceContainer', { read: ElementRef, static: false }) provinceContainerRef!: ElementRef<HTMLElement>;
  @ViewChild('cityContainer', { read: ElementRef, static: false }) cityContainerRef!: ElementRef<HTMLElement>;
  @ViewChild('districtContainer', { read: ElementRef, static: false }) districtContainerRef!: ElementRef<HTMLElement>;

  readonly selectedProvinceId = signal('');
  readonly selectedCityId = signal('');
  readonly selectedDistrictId = signal('');

  readonly provinceSearch = signal('');
  readonly citySearch = signal('');
  readonly districtSearch = signal('');

  readonly provinceDropdownOpen = signal(false);
  readonly cityDropdownOpen = signal(false);
  readonly districtDropdownOpen = signal(false);

  readonly provinceDropdownTop = signal(0);
  readonly provinceDropdownLeft = signal(0);
  readonly provinceDropdownWidth = signal(0);
  readonly cityDropdownTop = signal(0);
  readonly cityDropdownLeft = signal(0);
  readonly cityDropdownWidth = signal(0);
  readonly districtDropdownTop = signal(0);
  readonly districtDropdownLeft = signal(0);
  readonly districtDropdownWidth = signal(0);

  readonly provinces = computed(() => this.regions().filter((r) => r.regionLevel === 1));
  readonly cities = computed(() => {
    const pid = this.selectedProvinceId();
    if (!pid) return [];
    return this.regions().filter((r) => r.regionLevel === 2 && r.parentCode === pid);
  });
  readonly districts = computed(() => {
    const cid = this.selectedCityId();
    if (!cid) return [];
    return this.regions().filter((r) => r.regionLevel === 3 && r.parentCode === cid);
  });

  readonly filteredProvinces = computed(() => {
    const q = this.provinceSearch().toLowerCase();
    if (!q) return this.provinces();
    return this.provinces().filter(p => p.name.toLowerCase().includes(q));
  });

  readonly filteredCities = computed(() => {
    const q = this.citySearch().toLowerCase();
    if (!q) return this.cities();
    return this.cities().filter(c => c.name.toLowerCase().includes(q));
  });

  readonly filteredDistricts = computed(() => {
    const q = this.districtSearch().toLowerCase();
    if (!q) return this.districts();
    return this.districts().filter(d => d.name.toLowerCase().includes(q));
  });

  constructor() {
    effect(() => {
      const pid = this.provinceId();
      const provs = this.provinces();
      untracked(() => {
        const currentPid = this.selectedProvinceId();
        if (pid !== currentPid) {
          this.selectedProvinceId.set(pid);
        }
        if (pid) {
          const p = provs.find(x => x.code === pid);
          if (p && this.provinceSearch() !== p.name) this.provinceSearch.set(p.name);
        } else if (pid !== currentPid) {
          this.provinceSearch.set('');
        }
      });
    }, { allowSignalWrites: true });
    effect(() => {
      const cid = this.cityId();
      const cits = this.cities();
      untracked(() => {
        const currentCid = this.selectedCityId();
        if (cid !== currentCid) {
          this.selectedCityId.set(cid);
        }
        if (cid) {
          const c = cits.find(x => x.code === cid);
          if (c && this.citySearch() !== c.name) this.citySearch.set(c.name);
        } else if (cid !== currentCid) {
          this.citySearch.set('');
        }
      });
    }, { allowSignalWrites: true });
    effect(() => {
      const did = this.districtId();
      const dists = this.districts();
      untracked(() => {
        const currentDid = this.selectedDistrictId();
        if (did !== currentDid) {
          this.selectedDistrictId.set(did);
        }
        if (did) {
          const d = dists.find(x => x.code === did);
          if (d && this.districtSearch() !== d.name) this.districtSearch.set(d.name);
        } else if (did !== currentDid) {
          this.districtSearch.set('');
        }
      });
    }, { allowSignalWrites: true });
  }

  toVal(e: Event): string { return (e.target as HTMLInputElement).value; }

  onProvinceInput(e: Event): void {
    this.provinceSearch.set(this.toVal(e));
    this.updateDropdownPosition('province');
    this.provinceDropdownOpen.set(true);
    this.selectedProvinceId.set('');
    this.clearCity();
    this.emitChange();
  }
  onProvinceFocus(): void {
    if (!this.disabled()) {
      this.updateDropdownPosition('province');
      this.provinceDropdownOpen.set(true);
    }
  }
  onProvinceBlur(): void {
    setTimeout(() => {
      this.provinceDropdownOpen.set(false);
      const p = this.provinces().find(x => x.code === this.selectedProvinceId());
      this.provinceSearch.set(p ? p.name : '');
    }, 150);
  }
  selectProvince(p: Region): void {
    this.selectedProvinceId.set(p.code);
    this.provinceSearch.set(p.name);
    this.provinceDropdownOpen.set(false);
    this.clearCity();
    this.emitChange();
  }
  clearProvince(): void {
    this.selectedProvinceId.set('');
    this.provinceSearch.set('');
    this.clearCity();
    this.emitChange();
  }

  onCityInput(e: Event): void {
    this.citySearch.set(this.toVal(e));
    this.updateDropdownPosition('city');
    this.cityDropdownOpen.set(true);
    this.selectedCityId.set('');
    this.clearDistrict();
    this.emitChange();
  }
  onCityFocus(): void {
    if (!this.disabled() && this.selectedProvinceId()) {
      this.updateDropdownPosition('city');
      this.cityDropdownOpen.set(true);
    }
  }
  onCityBlur(): void {
    setTimeout(() => {
      this.cityDropdownOpen.set(false);
      const c = this.cities().find(x => x.code === this.selectedCityId());
      this.citySearch.set(c ? c.name : '');
    }, 150);
  }
  selectCity(c: Region): void {
    this.selectedCityId.set(c.code);
    this.citySearch.set(c.name);
    this.cityDropdownOpen.set(false);
    this.clearDistrict();
    this.emitChange();
  }
  clearCity(): void {
    this.selectedCityId.set('');
    this.citySearch.set('');
    this.clearDistrict();
    this.emitChange();
  }

  onDistrictInput(e: Event): void {
    this.districtSearch.set(this.toVal(e));
    this.updateDropdownPosition('district');
    this.districtDropdownOpen.set(true);
    this.selectedDistrictId.set('');
    this.emitChange();
  }
  onDistrictFocus(): void {
    if (!this.disabled() && this.selectedCityId()) {
      this.updateDropdownPosition('district');
      this.districtDropdownOpen.set(true);
    }
  }
  onDistrictBlur(): void {
    setTimeout(() => {
      this.districtDropdownOpen.set(false);
      const d = this.districts().find(x => x.code === this.selectedDistrictId());
      this.districtSearch.set(d ? d.name : '');
    }, 150);
  }
  selectDistrict(d: Region): void {
    this.selectedDistrictId.set(d.code);
    this.districtSearch.set(d.name);
    this.districtDropdownOpen.set(false);
    this.emitChange();
  }
  clearDistrict(): void {
    this.selectedDistrictId.set('');
    this.districtSearch.set('');
    this.emitChange();
  }

  onClear(event: MouseEvent, field: 'province' | 'city' | 'district'): void {
    event.preventDefault();
    if (field === 'province') {
      this.provinceDropdownOpen.set(false);
      this.clearProvince();
    } else if (field === 'city') {
      this.cityDropdownOpen.set(false);
      this.clearCity();
    } else {
      this.districtDropdownOpen.set(false);
      this.clearDistrict();
    }
  }

  private updateDropdownPosition(field: 'province' | 'city' | 'district'): void {
    let ref: ElementRef<HTMLElement> | undefined;
    switch (field) {
      case 'province':
        ref = this.provinceContainerRef;
        break;
      case 'city':
        ref = this.cityContainerRef;
        break;
      case 'district':
        ref = this.districtContainerRef;
        break;
    }
    if (!ref?.nativeElement) return;
    const rect = ref.nativeElement.getBoundingClientRect();
    const top = rect.bottom + 2;
    const left = rect.left;
    const width = rect.width;
    switch (field) {
      case 'province':
        this.provinceDropdownTop.set(top);
        this.provinceDropdownLeft.set(left);
        this.provinceDropdownWidth.set(width);
        break;
      case 'city':
        this.cityDropdownTop.set(top);
        this.cityDropdownLeft.set(left);
        this.cityDropdownWidth.set(width);
        break;
      case 'district':
        this.districtDropdownTop.set(top);
        this.districtDropdownLeft.set(left);
        this.districtDropdownWidth.set(width);
        break;
    }
  }

  private emitChange(): void {
    this.regionChange.emit({
      provinceId: this.selectedProvinceId(),
      cityId: this.selectedCityId(),
      districtId: this.selectedDistrictId(),
    });
  }
}
