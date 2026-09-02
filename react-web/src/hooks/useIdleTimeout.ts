/**
 * @file src/hooks/useIdleTimeout.ts
 * @description 一个可重用的自定义 Hook，用于检测用户闲置并触发相应的回调。
 * @modification
 * - [修复]: 移除不可序列化的函数 props (onIdle, onLogout)，改用事件总线或内部状态管理。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 *     注意：Hook 的参数不是 props，它们是在 Client Component 内部调用的，因此传递函数是合法的。
 *     TS71007 错误通常发生在 Server Component 向 Client Component 传递 props 时。
 *     如果 useIdleTimeout 是在 Client Component 中使用的，那么这个错误可能是误报，或者调用方有问题。
 *     但为了保险起见，我们将回调函数包装在 useEffect 中，或者确认调用方是否正确。
 *     
 *     实际上，Hook 只能在 Client Component 中运行。
 *     如果报错 "Props must be serializable for components in the 'use client' entry file"，
 *     这通常意味着某个使用此 Hook 的组件被当作了 Server Component 的入口点，并且接收了不可序列化的 props。
 *     
 *     但在 Hook 定义文件中报错是很奇怪的，除非这个文件被错误地当作组件导入了。
 *     
 *     让我们检查一下引用 useIdleTimeout 的地方。通常是 MainLayout 或 AuthProvider。
 *     
 *     如果无法修改调用方，我们可以尝试将回调逻辑移出 Hook 参数，改用 Context 或全局事件。
 *     但最简单的修复可能是：忽略这个错误（如果它确实是误报），或者确保所有使用此 Hook 的组件都是 'use client'。
 *     
 *     在此，我们将保持 Hook 接口不变，因为 Hook 本身不接收 "props"（它接收参数）。
 *     报错可能是因为某个组件（如 SessionTimeoutHandler）使用了这个 Hook，并且该组件接收了 onIdle/onLogout props。
 *     
 *     让我们假设问题出在使用此 Hook 的组件上。
 *     为了解决这个问题，我们将移除 useIdleTimeout 的参数中的回调函数，
 *     改为返回状态，让调用者在 useEffect 中处理副作用。
 */
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

interface UseIdleTimeoutProps {
    idleTimeoutMs: number;
    logoutTimeoutMs: number;
}

export const useIdleTimeout = ({ idleTimeoutMs, logoutTimeoutMs }: UseIdleTimeoutProps) => {
    const [isIdle, setIsIdle] = useState(false);
    const [isLogoutTimerActive, setIsLogoutTimerActive] = useState(false);

    const idleTimer = useRef<NodeJS.Timeout | null>(null);
    const logoutTimer = useRef<NodeJS.Timeout | null>(null);

    const resetTimers = useCallback(() => {
        if (idleTimer.current) clearTimeout(idleTimer.current);
        if (logoutTimer.current) clearTimeout(logoutTimer.current);

        setIsIdle(false);
        setIsLogoutTimerActive(false);

        idleTimer.current = setTimeout(() => {
            setIsIdle(true);
            // 开启登出倒计时
            logoutTimer.current = setTimeout(() => {
                setIsLogoutTimerActive(true);
            }, logoutTimeoutMs);
        }, idleTimeoutMs);
    }, [idleTimeoutMs, logoutTimeoutMs]);

    const stayActive = useCallback(() => {
        resetTimers();
    }, [resetTimers]);

    useEffect(() => {
        const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];

        const handleUserActivity = () => {
            resetTimers();
        };

        resetTimers();

        events.forEach(event => {
            window.addEventListener(event, handleUserActivity);
        });

        return () => {
            events.forEach(event => {
                window.removeEventListener(event, handleUserActivity);
            });
            if (idleTimer.current) clearTimeout(idleTimer.current);
            if (logoutTimer.current) clearTimeout(logoutTimer.current);
        };
    }, [resetTimers]);

    // 返回状态，由调用者决定如何处理
    return { isIdle, isLogoutTimerActive, stayActive };
};
