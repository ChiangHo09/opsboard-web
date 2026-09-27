import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { NotFoundComponent } from './not-found.component';

describe('NotFoundComponent', () => {
  let fixture: ComponentFixture<NotFoundComponent>;
  let routerNavigateSpy: ReturnType<typeof vi.fn>;
  let isAuthenticatedSignal: ReturnType<typeof signal<boolean>>;

  beforeEach(async () => {
    routerNavigateSpy = vi.fn().mockResolvedValue(true);
    isAuthenticatedSignal = signal(false);

    const mockRouter = {
      navigateByUrl: routerNavigateSpy
    };

    const mockAuthService = {
      isAuthenticated: isAuthenticatedSignal
    };

    await TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    fixture.detectChanges();
  });

  it('按 Clarity 空状态规范渲染图标、404 代码、页面未找到标题、说明文案和返回首页按钮', () => {
    const el = fixture.nativeElement as HTMLElement;

    const iconEl = el.querySelector('cds-icon.not-found-icon');
    expect(iconEl).not.toBeNull();
    expect(iconEl?.getAttribute('shape')).toBe('error-standard');

    const titleEl = el.querySelector('.not-found-title');
    expect(titleEl).not.toBeNull();
    expect(titleEl?.textContent?.trim()).toBe('页面未找到');

    const descEl = el.querySelector('.not-found-desc');
    expect(descEl).not.toBeNull();
    expect(descEl?.textContent?.trim()).toBe('抱歉，您访问的页面不存在或已被移动。');

    const buttonEl = el.querySelector('button.btn.btn-primary');
    expect(buttonEl).not.toBeNull();
    expect(buttonEl?.textContent?.trim()).toBe('返回首页');
  });

  it('未登录状态下点击返回首页按钮跳转到 /login', () => {
    isAuthenticatedSignal.set(false);
    fixture.detectChanges();

    const buttonEl = fixture.nativeElement.querySelector('button.btn.btn-primary') as HTMLButtonElement;
    buttonEl.click();

    expect(routerNavigateSpy).toHaveBeenCalledTimes(1);
    expect(routerNavigateSpy).toHaveBeenCalledWith('/login');
  });

  it('已登录状态下点击返回首页按钮跳转到 /app/dashboard', () => {
    isAuthenticatedSignal.set(true);
    fixture.detectChanges();

    const buttonEl = fixture.nativeElement.querySelector('button.btn.btn-primary') as HTMLButtonElement;
    buttonEl.click();

    expect(routerNavigateSpy).toHaveBeenCalledTimes(1);
    expect(routerNavigateSpy).toHaveBeenCalledWith('/app/dashboard');
  });
});
