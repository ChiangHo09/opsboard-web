import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { ClrIcon, ClrSpinnerModule } from '@clr/angular';
import {
  GLOBAL_SEARCH_MIN_KEYWORD_LENGTH,
  GlobalSearchService
} from './global-search.service';
import { GLOBAL_SEARCH_PAGE_SIZE, GlobalSearchItem } from './search-registry';

interface FlatEntry {
  route: string;
  viewAll: boolean;
  item?: GlobalSearchItem;
}

@Component({
  selector: 'app-global-search-panel',
  standalone: true,
  imports: [ClrIcon, ClrSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="search-overlay" (click)="onOverlayClick()">
        <div class="search-panel" (click)="$event.stopPropagation()">
          <div class="search-input-row">
            <cds-icon shape="search" size="18" class="search-icon"></cds-icon>
            <input
              #searchInput
              type="text"
              class="search-input"
              placeholder="全局搜索（请输入至少 2 个字符）"
              [value]="keyword()"
              (input)="onInput($event)"
              (keydown)="onInputKeydown($event)"
            />
            @if (loading()) {
              <clr-spinner clrSmall class="search-spinner"></clr-spinner>
            }
            <button
              type="button"
              class="btn btn-sm btn-primary search-btn"
              (click)="submitSearch()"
            >
              搜索
            </button>
          </div>

          <div class="search-body">
            @if (searched() && groups().length === 0 && !loading() && !keywordTooShort()) {
              <div class="state-hint">未找到相关结果</div>
            } @else if (groups().length > 0) {
              @for (group of groups(); track group.moduleId) {
                <div class="result-group">
                  <div class="group-header">
                    <span class="group-label">{{ group.label }}</span>
                    <span class="group-total">{{ group.total }}</span>
                  </div>
                  @for (item of group.items; track item.id; let i = $index) {
                    <button
                      type="button"
                      class="result-item"
                      [class.active]="entryIndex(group.moduleId, i) === activeIndex()"
                      (click)="onEntryClick(entryIndex(group.moduleId, i))"
                      (mouseenter)="activeIndex.set(entryIndex(group.moduleId, i))"
                    >
                      <span class="item-title">{{ item.title }}</span>
                      @if (item.subtitle) {
                        <span class="item-subtitle">{{ item.subtitle }}</span>
                      }
                    </button>
                  }
                  @if (group.total > group.items.length) {
                    <button
                      type="button"
                      class="view-all-item"
                      [class.active]="entryIndex(group.moduleId, group.items.length) === activeIndex()"
                      (click)="onEntryClick(entryIndex(group.moduleId, group.items.length))"
                      (mouseenter)="activeIndex.set(entryIndex(group.moduleId, group.items.length))"
                    >
                      查看全部 {{ group.total }} 条
                    </button>
                  }
                </div>
              }
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .search-overlay {
        position: fixed;
        inset: 0;
        z-index: 9990;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        padding-top: var(--app-spacing-10, 5rem);
        background: var(--cds-global-color-gray-1000-alpha-40, rgba(0, 0, 0, 0.4));
      }
      .search-panel {
        width: 100%;
        max-width: 640px;
        max-height: 70vh;
        display: flex;
        flex-direction: column;
        margin: 0 var(--app-spacing-4, 1rem);
        background: var(--cds-global-color-gray-0, #ffffff);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.16), 0 2px 8px rgba(0, 0, 0, 0.08);
        overflow: hidden;
      }
      .search-input-row {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .search-icon {
        color: var(--cds-global-color-gray-500, #666666);
        flex-shrink: 0;
      }
      .search-input {
        flex: 1;
        min-width: 0;
        border: none;
        outline: none;
        font-size: var(--app-p0-font-size, 0.875rem);
        color: var(--cds-global-color-gray-700, #313131);
        background: transparent;
      }
      .search-spinner {
        flex-shrink: 0;
      }
      .search-btn {
        flex-shrink: 0;
        margin: 0;
      }
      .search-body {
        overflow-y: auto;
        min-height: 0;
      }
      .state-hint {
        padding: var(--app-spacing-6, 1.5rem) var(--app-spacing-4, 1rem);
        text-align: center;
        font-size: var(--app-p1-font-size, 0.8125rem);
        color: var(--cds-global-color-gray-500, #666666);
      }
      .result-group {
        padding: var(--app-spacing-2, 0.5rem) 0;
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .result-group:last-child {
        border-bottom: none;
      }
      .group-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-4, 1rem);
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-500, #666666);
      }
      .group-label {
        font-weight: var(--cds-alias-typography-font-weight-bold, 600);
      }
      .result-item,
      .view-all-item {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
        width: 100%;
        text-align: left;
        border: none;
        background: transparent;
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-4, 1rem);
        cursor: pointer;
        font-size: var(--app-p0-font-size, 0.875rem);
        color: var(--cds-global-color-gray-700, #313131);
      }
      .view-all-item {
        font-size: var(--app-p2-font-size, 0.75rem);
        color: var(--app-color-action-700, #005983);
      }
      .result-item.active,
      .view-all-item.active {
        background: var(--app-color-action-100, #0072a314);
      }
      .item-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .item-subtitle {
        font-size: var(--app-p3-font-size, 0.6875rem);
        color: var(--cds-global-color-gray-500, #666666);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `
  ]
})
export class GlobalSearchPanelComponent {
  private readonly globalSearch = inject(GlobalSearchService);

  readonly open = input<boolean>(false);
  readonly closed = output<void>();
  readonly navigate = output<{ route: string; keyword: string }>();

  protected readonly keyword = signal('');
  protected readonly searched = signal(false);
  protected readonly activeIndex = signal(-1);

  protected readonly groups = this.globalSearch.results;
  protected readonly loading = this.globalSearch.loading;

  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly keywordTooShort = computed(
    () => this.keyword().trim().length < GLOBAL_SEARCH_MIN_KEYWORD_LENGTH
  );

  protected readonly flatEntries = computed<FlatEntry[]>(() => {
    const entries: FlatEntry[] = [];
    for (const group of this.groups()) {
      const limit = Math.min(group.items.length, GLOBAL_SEARCH_PAGE_SIZE);
      for (let i = 0; i < limit; i++) {
        entries.push({ route: group.route, viewAll: false, item: group.items[i] });
      }
      if (group.total > group.items.length) {
        entries.push({ route: group.route, viewAll: true });
      }
    }
    return entries;
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        queueMicrotask(() => this.inputRef()?.nativeElement?.focus());
      }
    });
  }

  protected onInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    if (next === this.keyword()) {
      return;
    }
    this.keyword.set(next);
    this.activeIndex.set(-1);
    this.searched.set(false);
    this.globalSearch.reset();
  }

  protected onInputKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.searched() && this.activeIndex() >= 0) {
        this.emitNavigate(this.activeIndex());
      } else {
        this.submitSearch();
      }
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (!this.open()) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  protected submitSearch(): void {
    const normalized = this.keyword().trim();
    if (normalized.length < GLOBAL_SEARCH_MIN_KEYWORD_LENGTH) {
      return;
    }
    this.searched.set(true);
    this.activeIndex.set(-1);
    void this.globalSearch.search(normalized);
  }

  protected entryIndex(moduleId: string, itemIndex: number): number {
    let idx = 0;
    for (const group of this.groups()) {
      const count =
        group.items.length + (group.total > group.items.length ? 1 : 0);
      if (group.moduleId === moduleId) {
        return idx + itemIndex;
      }
      idx += count;
    }
    return -1;
  }

  protected onEntryClick(index: number): void {
    this.emitNavigate(index);
  }

  protected onOverlayClick(): void {
    this.close();
  }

  private moveActive(delta: number): void {
    const total = this.flatEntries().length;
    if (total === 0) {
      return;
    }
    const current = this.activeIndex();
    const next =
      current < 0
        ? delta > 0
          ? 0
          : total - 1
        : (current + delta + total) % total;
    this.activeIndex.set(next);
  }

  private emitNavigate(index: number): void {
    const entry = this.flatEntries()[index];
    if (!entry) {
      return;
    }
    this.navigate.emit({ route: entry.route, keyword: this.keyword().trim() });
    this.close();
  }

  private close(): void {
    this.keyword.set('');
    this.searched.set(false);
    this.activeIndex.set(-1);
    this.globalSearch.reset();
    this.closed.emit();
  }
}
