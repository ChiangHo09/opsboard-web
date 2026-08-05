/**
 * @file src/hooks/useDelayedNavigate.ts
 * @description 提供一个自定义的 useDelayedNavigate Hook，用于封装带有延迟的导航逻辑。
 * @modification
 * - [Next.js 适配]: 替换 `useNavigate` 为 `useRouter`。
 * - [Next.js 适配]: 标记为 `'use client'`。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface NavigateOptions {
    replace?: boolean;
    scroll?: boolean;
}

/**
 * 一个自定义Hook，返回一个带有延迟的导航函数。
 * @param {number} [delay=200] - 导航前的延迟时间（毫秒）。
 * @returns {(to: string, options?: NavigateOptions) => void} - 一个函数，其签名与 `react-router-dom` 的 `navigate` 函数兼容。
 */
export function useDelayedNavigate(delay: number = 200): (to: string, options?: NavigateOptions) => void {
    // 获取原始的 navigate 函数
    const router = useRouter();

    // 使用 useCallback 记忆化返回的函数，确保其引用在重渲染之间保持稳定。
    const delayedNavigate = useCallback((to: string, options?: NavigateOptions) => {
        // 使用 setTimeout 来延迟导航操作
        setTimeout(() => {
            if (options?.replace) {
                router.replace(to, { scroll: options.scroll });
            } else {
                router.push(to, { scroll: options?.scroll });
            }
        }, delay);
    }, [router, delay]); // 依赖项：只有当 navigate 函数或 delay 值变化时才重新创建

    return delayedNavigate;
}
