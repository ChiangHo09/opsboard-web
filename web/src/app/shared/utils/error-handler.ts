import { ApiError } from '../../core/http/api-error';
import { NotificationService } from '../../core/notify/notification.service';

export type Severity = 'error' | 'warning' | 'info' | 'success';

const notificationThrottleMap = new Map<string, number>();
const THROTTLE_LIMIT_MS = 3000;

export const handleAsyncError = (
  error: unknown,
  notification: NotificationService,
  overrideMessage?: string
): void => {
  let errorMessage = '发生了一个未知错误。';

  if (error instanceof ApiError) {
    if (typeof error.data === 'string' && error.data) {
      errorMessage = error.data;
    } else if (error.status === 409) {
      errorMessage =
        '数据已被他人或在别处修改。为防止丢失，请先刷新页面获取最新数据，再重新应用您的更改。';
    } else {
      errorMessage = error.message;
    }
  } else if (typeof error === 'string') {
    errorMessage = error;
  } else if (error instanceof Error) {
    errorMessage = error.message;
  }

  if (overrideMessage) {
    errorMessage = overrideMessage;
  }

  const now = Date.now();
  const lastShown = notificationThrottleMap.get(errorMessage);
  if (lastShown && now - lastShown < THROTTLE_LIMIT_MS) {
    return;
  }
  notificationThrottleMap.set(errorMessage, now);

  notification.error(errorMessage);
};
