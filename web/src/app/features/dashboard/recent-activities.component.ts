import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { DashboardActivity } from './dashboard-api.service';
import { AppTimelineComponent, TimelineItem } from '../../shared/components/timeline/timeline.component';
import { NoDataMessageComponent } from '../../shared/components/no-data-message.component';
import { formatDate } from '../../shared/utils/formatters';

@Component({
  selector: 'app-recent-activities',
  standalone: true,
  imports: [AppTimelineComponent, NoDataMessageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        flex: 1;
        min-height: 0;
        overflow-x: hidden;
      }
      .activities-container {
        height: 100%;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow-x: hidden;
      }
    `
  ],
  template: `
    <div class="activities-container">
      @if (activities().length === 0) {
        <app-no-data-message message="暂无最近活动" />
      } @else {
        <app-timeline [items]="timelineItems()" colorMode="accent" [enablePagination]="true" (itemSelect)="onTimelineItemSelect($event)" />
      }
    </div>
  `
})
export class RecentActivitiesComponent {
  readonly activities = input.required<DashboardActivity[]>();

  /** 全量活动映射为时间线条目；分页切片与分组由时间线组件内置处理（client 模式） */
  readonly timelineItems = computed<TimelineItem[]>(() =>
    this.activities().map((activity) => ({
      group: formatDate(activity.updateTime, '-'),
      title: activity.customerName,
      description: activity.updateContent,
      meta: this.metaFor(activity.status),
      data: activity
    }))
  );

  private readonly router = inject(Router);

  /** 状态标签：完成不展示；挂起用主题色；其余保持中性灰 */
  metaFor(status: string): { text: string; class: string } | undefined {
    if (status === '完成') return undefined;
    if (status === '挂起') return { text: status, class: 'chip-brand' };
    return { text: status, class: 'chip-default' };
  }

  onTimelineItemSelect(item: TimelineItem): void {
    const activity = item.data as DashboardActivity | undefined;
    if (activity) {
      this.onActivityClick(activity);
    }
  }

  onActivityClick(activity: DashboardActivity): void {
    const id = activity.id;
    if (id.startsWith('M')) {
      void this.router.navigate(['/app/maintenance'], {
        queryParams: { jumpId: id.substring(1) }
      });
    } else if (id.startsWith('C')) {
      void this.router.navigate(['/app/changelog'], {
        queryParams: { jumpId: id.substring(1) }
      });
    } else {
      void this.router.navigate(['/app/changelog'], {
        queryParams: { jumpId: id }
      });
    }
  }
}
