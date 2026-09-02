import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppShellComponent } from './app-shell.component';
import { IdleTimeoutService } from '../auth/idle-timeout.service';

describe('AppShellComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(IdleTimeoutService).stop();
    TestBed.inject(HttpTestingController).verify();
  });

  it('创建时启动空闲超时监听，渲染 router-outlet', async () => {
    const idleTimeout = TestBed.inject(IdleTimeoutService);
    const startSpy = vi.spyOn(idleTimeout, 'start');

    const fixture = TestBed.createComponent(AppShellComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(startSpy).toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).not.toBeNull();
  });
});
