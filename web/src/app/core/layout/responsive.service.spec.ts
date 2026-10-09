import { TestBed } from '@angular/core/testing';
import { ResponsiveService } from './responsive.service';

describe('ResponsiveService', () => {
  let originalMatchMedia: typeof window.matchMedia;

  beforeEach(() => {
    originalMatchMedia = window.matchMedia;
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('should initialize isMobile based on matchMedia query', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const service = TestBed.inject(ResponsiveService);
    expect(service.isMobile()).toBe(true);
  });

  it('should update isMobile on media query change', () => {
    let changeHandler: ((event: MediaQueryListEvent) => void) | undefined;

    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((event: string, handler: (e: MediaQueryListEvent) => void) => {
        if (event === 'change') {
          changeHandler = handler;
        }
      }),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const service = TestBed.inject(ResponsiveService);
    expect(service.isMobile()).toBe(false);

    if (changeHandler) {
      changeHandler({ matches: true } as MediaQueryListEvent);
      expect(service.isMobile()).toBe(true);
    }
  });
});
