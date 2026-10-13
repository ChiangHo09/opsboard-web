import { EnvironmentInjector, Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import {
  GlobalSearchGroup,
  GlobalSearchModuleDef,
  createGlobalSearchRegistry
} from './search-registry';

export const GLOBAL_SEARCH_MIN_KEYWORD_LENGTH = 2;

@Injectable({ providedIn: 'root' })
export class GlobalSearchService {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(EnvironmentInjector);
  private readonly registry = createGlobalSearchRegistry(this.injector);

  private readonly _results = signal<GlobalSearchGroup[]>([]);
  private readonly _loading = signal(false);
  private readonly _keyword = signal('');

  private requestSeq = 0;
  private readonly cache = new Map<string, GlobalSearchGroup[]>();

  readonly results = this._results.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly keyword = this._keyword.asReadonly();

  async search(keyword: string): Promise<void> {
    const normalized = keyword.trim();
    this._keyword.set(normalized);

    if (normalized.length < GLOBAL_SEARCH_MIN_KEYWORD_LENGTH) {
      this._results.set([]);
      this._loading.set(false);
      return;
    }

    const cached = this.cache.get(normalized);
    if (cached) {
      this._results.set(cached);
      this._loading.set(false);
      return;
    }

    const seq = ++this.requestSeq;
    this._loading.set(true);

    const candidates = this.registry.filter((def) => this.auth.hasPermission(def.permission));
    const settled = await Promise.all(
      candidates.map((def) => this.fetchGroup(def, normalized))
    );

    if (seq !== this.requestSeq) {
      return;
    }

    const groups = settled.filter((g): g is GlobalSearchGroup => g !== null && g.total > 0);
    this.cache.set(normalized, groups);
    this._results.set(groups);
    this._loading.set(false);
  }

  reset(): void {
    this.requestSeq++;
    this._results.set([]);
    this._loading.set(false);
    this._keyword.set('');
  }

  private async fetchGroup(def: GlobalSearchModuleDef, keyword: string): Promise<GlobalSearchGroup | null> {
    try {
      const res = await def.fetch(keyword, this.injector);
      return {
        moduleId: def.moduleId,
        label: def.label,
        route: def.route,
        total: res.total,
        items: res.data.map((row) => def.toItem(row as never))
      };
    } catch {
      return null;
    }
  }
}
