import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { STORAGE_KEYS } from './shared/constants/storage-keys';
import { AuthService } from './core/auth/auth.service';
import { SessionExpiredOverlayComponent } from './core/auth/session-expired-overlay.component';

describe('App（根组件锁屏契约）', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.clear();
  });

  it('未锁定时渲染 router-outlet', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-session-expired-overlay')).toBeNull();
  });

  it('锁定时卸载应用树，仅渲染锁屏覆盖层', async () => {
    sessionStorage.setItem(STORAGE_KEYS.sessionLocked, '1');
    const auth = TestBed.inject(AuthService);
    (auth as unknown as { _isSessionLocked: { set: (v: boolean) => void } })._isSessionLocked.set(
      true
    );

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-session-expired-overlay')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('router-outlet')).toBeNull();
  });
});

describe('SessionExpiredOverlayComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionExpiredOverlayComponent],
      providers: [provideRouter([])]
    }).compileComponents();
  });

  it('渲染锁定提示与重新登录按钮', () => {
    const fixture = TestBed.createComponent(SessionExpiredOverlayComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('会话已锁定');
    expect(el.querySelector('button')).not.toBeNull();
  });
});
