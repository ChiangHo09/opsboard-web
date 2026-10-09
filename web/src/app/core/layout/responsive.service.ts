import { Injectable, signal, DestroyRef, inject } from '@angular/core';

export const MOBILE_BREAKPOINT = '(max-width: 768px)';

@Injectable({ providedIn: 'root' })
export class ResponsiveService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly _isMobile = signal<boolean>(false);

  readonly isMobile = this._isMobile.asReadonly();

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT);
      this._isMobile.set(mediaQuery.matches);

      const listener = (event: MediaQueryListEvent) => {
        this._isMobile.set(event.matches);
      };

      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', listener);
        this.destroyRef.onDestroy(() => {
          mediaQuery.removeEventListener('change', listener);
        });
      } else {
        // Fallback for older browsers
        mediaQuery.addListener(listener);
        this.destroyRef.onDestroy(() => {
          mediaQuery.removeListener(listener);
        });
      }
    }
  }
}
