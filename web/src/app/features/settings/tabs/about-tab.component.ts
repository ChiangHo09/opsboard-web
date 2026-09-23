import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ClrIcon } from '@clr/angular';

interface StackGroup {
  group: string;
  items: string[];
}

@Component({
  selector: 'app-about-tab',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    <div class="about-tab">
      <div class="brand">
        <img class="brand-logo" src="logo.svg" alt="OpsBoard Logo" />
        <h1 class="brand-name">运维信息表</h1>
        <p class="brand-slogan">你知道的，懒才是第一生产力</p>
        <span class="version-chip">{{ latestVersion() || 'Dev' }}</span>
      </div>

      <div class="card">
        <h3 class="card-title">
          <cds-icon shape="info-circle" size="18"></cds-icon>
          项目信息
        </h3>
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">项目名称</span>
            <span class="info-value">OpsBoard 运维看板</span>
          </div>
          <div class="info-item">
            <span class="info-label">开发团队</span>
            <span class="info-value">OpsBoard Dev Team</span>
          </div>
          <div class="info-item">
            <span class="info-label">核心开发者</span>
            <span class="info-value">jianghe</span>
          </div>
          <div class="info-item">
            <span class="info-label">当前版本</span>
            <span class="info-value">{{ latestVersion() || '-' }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">构建时间</span>
            <span class="info-value">{{ latestBuildDate() || '-' }}</span>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">
          <cds-icon shape="layers" size="18"></cds-icon>
          技术栈
        </h3>
        @for (group of stackGroups; track group.group) {
          <div class="stack-group">
            <span class="stack-label">{{ group.group }}</span>
            <div class="stack-items">
              @for (item of group.items; track item) {
                <span class="stack-chip">{{ item }}</span>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .about-tab {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-5, 1.25rem);
        max-width: 720px;
      }
      .brand {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: var(--app-spacing-4, 1rem) 0 var(--app-spacing-2, 0.5rem);
      }
      .brand-logo {
        width: 88px;
        height: 88px;
        margin-bottom: var(--app-spacing-4, 1rem);
      }
      .brand-name {
        margin: 0 0 var(--app-spacing-1, 0.25rem);
        font-size: var(--app-h3-font-size, 1.3rem);
        font-weight: var(--cds-alias-typography-font-weight-bold, 700);
        letter-spacing: -0.02em;
      }
      .brand-slogan {
        margin: 0 0 var(--app-spacing-4, 1rem);
        color: var(--cds-global-color-gray-600, #565656);
        font-size: var(--app-p2-font-size, 0.6rem);
        max-width: 480px;
      }
      .version-chip {
        font-size: var(--app-p3-font-size, 0.7rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        padding: 0.125rem 0.625rem;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: var(--app-color-action-500, #49afd0);
        color: #fff;
      }
      .card {
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-5, 1.25rem);
        background: var(--cds-global-color-gray-0, #ffffff);
      }
      .card-title {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        margin: 0 0 var(--app-spacing-4, 1rem);
        font-size: var(--app-h5-font-size, 1rem);
      }
      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: var(--app-spacing-4, 1rem);
      }
      .info-item {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
      }
      .info-label {
        font-size: var(--app-p4-font-size, 0.6rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        color: var(--cds-global-color-gray-600, #565656);
        text-transform: uppercase;
      }
      .info-value {
        font-size: var(--app-p3-font-size, 0.8rem);
      }
      .stack-group {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-2, 0.5rem);
        margin-bottom: var(--app-spacing-4, 1rem);
      }
      .stack-group:last-child {
        margin-bottom: 0;
      }
      .stack-label {
        font-size: var(--app-p4-font-size, 0.6rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        color: var(--cds-global-color-gray-600, #565656);
        text-transform: uppercase;
      }
      .stack-items {
        display: flex;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .stack-chip {
        font-size: var(--app-p3-font-size, 0.7rem);
        padding: 0.125rem 0.625rem;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        border: 1px solid var(--app-color-action-500, #49afd0);
        color: var(--app-color-action-700, #004f74);
        background: var(--app-color-action-50, #e1f1f6);
      }
    `,
  ],
})
export class AboutTabComponent {
  readonly latestVersion = input('');
  readonly latestBuildDate = input('');

  readonly stackGroups: StackGroup[] = [
    { group: '前端', items: ['Angular 21', 'Clarity Design v18', 'TypeScript 5.9', 'Signals / OnPush', 'TipTap 3'] },
    { group: '后端', items: ['GoFrame v2', 'Go 1.25+', 'MySQL 8'] },
    { group: '工程化', items: ['Angular CLI', 'RxJS', 'Vitest', 'ESLint / Prettier'] },
  ];
}
