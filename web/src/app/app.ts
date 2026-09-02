import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { SessionExpiredOverlayComponent } from './core/auth/session-expired-overlay.component';

/**
 * 根组件：锁定时卸载整棵应用树，仅渲染锁屏覆盖层（安全契约）
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SessionExpiredOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isSessionLocked()) {
      <app-session-expired-overlay />
    } @else {
      <router-outlet />
    }
  `
})
export class App {
  protected readonly auth = inject(AuthService);
}
