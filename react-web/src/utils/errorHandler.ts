/**
 * @file src/utils/errorHandler.ts
 * @description 定义统一的异步错误处理工具函数 `handleAsyncError`，用于捕捉并通知非 React 声明周期的异常。
 * @modification
 * - [Next.js 适配]: 标记为 `'use client'`。
 * - [优化]: 优先展示后端返回的具体业务错误信息。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释并对齐路径。
 */
'use client';

import { type AlertColor } from '@mui/material';
import { ApiError } from '@/api';

// 记录所有发送出去的报错和它的最后发送时间 (用于节流)
const notificationThrottleMap = new Map<string, number>();
const THROTTLE_LIMIT_MS = 3000;

// 在真实应用中，这个函数会更复杂，可能会接受一个通知回调函数作为参数
// 但为了演示，我们暂时让它直接在控制台打印
// 在与NotificationContext集成后，它可以调用showNotification

export const handleAsyncError = (
    error: unknown,
    showNotification?: (message: string, severity?: AlertColor) => void
) => {
    let errorMessage = '发生了一个未知错误。';

    if (error instanceof ApiError) {
        // [优化]: 优先使用后端通过 WithDetail 附加的具体详情（存在 error.data 中）
        // 如果 data 是字符串（如"密码复杂度不足..."），直接展示，否则回退到通用 message
        if (typeof error.data === 'string' && error.data) {
            errorMessage = error.data;
        } else if (error.status === 409) {
            errorMessage = '数据已被他人或在别处修改。为防止丢失，请先刷新页面获取最新数据，再重新应用您的更改。';
        } else {
            errorMessage = error.message;
        }
    } else if (error instanceof Error) {
        errorMessage = error.message;
    } else if (typeof error === 'string') {
        errorMessage = error;
    }

    console.error("handleAsyncError 捕获到错误:", error);

    // 如果提供了通知函数，则调用它
    if (showNotification) {
        // [Robustness]: 节流逻辑。防止类似 "Token 已过期" 或 "网络错误" 在高并发请求失败时疯狂弹窗刷屏
        const now = Date.now();
        const lastShown = notificationThrottleMap.get(errorMessage);
        if (lastShown && now - lastShown < THROTTLE_LIMIT_MS) {
            console.debug(`[Throttle] 拦截重复通知: ${errorMessage}`);
            return;
        }

        notificationThrottleMap.set(errorMessage, now);

        // [优化]: 移除 "操作失败: " 前缀，直接展示后端返回的完整错误信息，避免信息重复或冗余
        showNotification(errorMessage, 'error');
    }
};
