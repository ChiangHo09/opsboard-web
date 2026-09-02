/**
 * @file src/hooks/__tests__/useIdleTimeout.test.ts
 * @description useIdleTimeout 自定义钩子的单元测试。
 */

import { renderHook, act } from '@testing-library/react';
import { useIdleTimeout } from '../useIdleTimeout';

describe('useIdleTimeout', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test('should initialize with false states', () => {
        const { result } = renderHook(() => useIdleTimeout({ idleTimeoutMs: 1000, logoutTimeoutMs: 1000 }));
        expect(result.current.isIdle).toBe(false);
        expect(result.current.isLogoutTimerActive).toBe(false);
    });

    test('should set isIdle to true after idleTimeoutMs', () => {
        const { result } = renderHook(() => useIdleTimeout({ idleTimeoutMs: 1000, logoutTimeoutMs: 500 }));

        act(() => {
            jest.advanceTimersByTime(1000);
        });

        expect(result.current.isIdle).toBe(true);
        expect(result.current.isLogoutTimerActive).toBe(false);

        act(() => {
            jest.advanceTimersByTime(500);
        });

        expect(result.current.isLogoutTimerActive).toBe(true);
    });

    test('should reset timers on user activity', () => {
        const { result } = renderHook(() => useIdleTimeout({ idleTimeoutMs: 1000, logoutTimeoutMs: 500 }));

        act(() => {
            jest.advanceTimersByTime(800);
        });

        // 模拟用户活动
        act(() => {
            window.dispatchEvent(new MouseEvent('mousemove'));
        });

        act(() => {
            jest.advanceTimersByTime(300); // 如果没重置，现在应该 1100ms 了
        });

        expect(result.current.isIdle).toBe(false);

        act(() => {
            jest.advanceTimersByTime(700); // 距离上次活动过了 1000ms
        });

        expect(result.current.isIdle).toBe(true);
    });

    test('should reset timers when stayActive is called', () => {
        const { result } = renderHook(() => useIdleTimeout({ idleTimeoutMs: 1000, logoutTimeoutMs: 500 }));

        act(() => {
            jest.advanceTimersByTime(1000);
        });

        expect(result.current.isIdle).toBe(true);

        act(() => {
            result.current.stayActive();
        });

        expect(result.current.isIdle).toBe(false);
        expect(result.current.isLogoutTimerActive).toBe(false);
    });
});
