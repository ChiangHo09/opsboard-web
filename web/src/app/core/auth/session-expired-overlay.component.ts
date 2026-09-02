import { inject } from '@angular/core';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * 会话过期锁屏覆盖层（对位 react-web SessionExpiredOverlay）
 * 契约：锁定时卸载整棵应用树，仅渲染本组件（根组件控制），避免 DevTools 删除 DOM 后底层 UI 仍可交互
 * t04 完善 reauth（POST /auth/reauth 密码续接会话）交互；t01 先提供退出重新登录通道
 */
@Component({
  selector: 'app-session-expired-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay">
      <div class="panel">
        <h2>会话已锁定</h2>
        <p>您已长时间未操作，会话已安全锁定。</p>
        <button type="button" (click)="relogin()">重新登录</button>
      </div>
    </div>
  `,
  styles: [
    `
      .overlay {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--clr-color-neutral-700, #313131);
      }
      .panel {
        background: var(--clr-color-neutral-0, #ffffff);
        padding: var(--clr-spacing-7, 2rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        text-align: center;
      }
    `
  ]
})
export class SessionExpiredOverlayComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  relogin(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
