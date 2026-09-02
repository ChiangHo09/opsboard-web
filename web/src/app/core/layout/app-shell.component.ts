import { inject } from '@angular/core';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { IdleTimeoutService } from '../auth/idle-timeout.service';

/**
 * App Shell 布局（/app 路由壳；V6 移动端可行性锚点：core/layout 目录）
 * 侧栏导航 / 通知容器在 t03/t04 按react-web MainLayout 平移；t01 提供最小可导航壳
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell">
      <main class="content">
        <router-outlet />
      </main>
    </div>
  `
})
export class AppShellComponent {
  private readonly idleTimeout = inject(IdleTimeoutService);

  constructor() {
    this.idleTimeout.start();
  }
}
