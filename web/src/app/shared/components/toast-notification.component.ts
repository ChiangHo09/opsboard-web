import { Component, inject } from '@angular/core';
import { NotificationService } from '../../core/notify/notification.service';
import { ClarityModule } from '@clr/angular';

@Component({
  selector: 'app-toast-notification',
  standalone: true,
  imports: [ClarityModule],
  template: `
    <div class="toast-container">
      @for (notification of notifications(); track notification.createdAt) {
        <clr-alert [clrAlertType]="getAlertType(notification.severity)" [clrAlertClosable]="true" (clrAlertClosedChange)="onClose(notification.createdAt)">
          <clr-alert-item>
            <span class="alert-text">{{ notification.message }}</span>
          </clr-alert-item>
        </clr-alert>
      }
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      bottom: 2rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 1050;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: 90vw;
      width: auto;
      min-width: 320px;
    }

    ::ng-deep .toast-container .alert {
      margin: 0;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15); /* Keep a subtle shadow for float effect, but no pill shape */
    }
  `]
})
export class ToastNotificationComponent {
  private readonly notificationService = inject(NotificationService);
  
  readonly notifications = this.notificationService.notifications;

  getAlertType(severity: string): string {
    switch (severity) {
      case 'error': return 'danger';
      case 'warning': return 'warning';
      case 'info': return 'info';
      case 'success': return 'success';
      default: return 'info';
    }
  }

  onClose(createdAt: number): void {
    this.notificationService.dismiss(createdAt);
  }
}
