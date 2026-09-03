import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ClrIconModule } from '@clr/angular';

interface StackGroup {
  group: string;
  items: string[];
}

@Component({
  selector: 'app-about-tab',
  standalone: true,
  imports: [ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="about-tab">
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
            <span class="info-label">当前版本</span>
            <span class="info-value">{{ latestVersion() || '-' }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">构建日期</span>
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
        gap: var(--clr-spacing-5, 1.25rem);
        max-width: 720px;
      }
      .card {
        border: 1px solid var(--clr-color-neutral-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--clr-spacing-5, 1.25rem);
        background: var(--clr-color-neutral-0, #ffffff);
      }
      .card-title {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-2, 0.5rem);
        margin: 0 0 var(--clr-spacing-4, 1rem);
        font-size: var(--clr-h5-font-size, 1rem);
      }
      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: var(--clr-spacing-4, 1rem);
      }
      .info-item {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-1, 0.25rem);
      }
      .info-label {
        font-size: var(--clr-p6-font-size, 0.6rem);
        font-weight: 600;
        color: var(--clr-color-neutral-600, #565656);
        text-transform: uppercase;
      }
      .info-value {
        font-size: var(--clr-p3-font-size, 0.8rem);
      }
      .stack-group {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-2, 0.5rem);
        margin-bottom: var(--clr-spacing-4, 1rem);
      }
      .stack-group:last-child {
        margin-bottom: 0;
      }
      .stack-label {
        font-size: var(--clr-p6-font-size, 0.6rem);
        font-weight: 600;
        color: var(--clr-color-neutral-600, #565656);
        text-transform: uppercase;
      }
      .stack-items {
        display: flex;
        flex-wrap: wrap;
        gap: var(--clr-spacing-2, 0.5rem);
      }
      .stack-chip {
        font-size: var(--clr-p5-font-size, 0.7rem);
        padding: 0.125rem 0.625rem;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        border: 1px solid var(--clr-color-action-200, #49afd0);
        color: var(--clr-color-action-700, #004f74);
        background: var(--clr-color-action-50, #e1f1f6);
      }
    `,
  ],
})
export class AboutTabComponent {
  readonly latestVersion = input('');
  readonly latestBuildDate = input('');

  readonly stackGroups: StackGroup[] = [
    { group: '前端', items: ['Angular 21', 'Clarity Design v18', 'TypeScript 5.9', 'Signals / OnPush'] },
    { group: '后端', items: ['GoFrame v2', 'Go 1.25+', 'MySQL 8'] },
    { group: '工程化', items: ['Angular CLI', 'Vitest', 'ESLint / Prettier'] },
  ];
}
