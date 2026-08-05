/**
 * @file src/hooks/__tests__/useDebounce.test.ts
 * @description useDebounce 自定义钩子的单元测试。
 */

import { renderHook, act } from '@testing-library/react';
import { useDebounce } from '../useDebounce';

describe('useDebounce', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test('should return initial value', () => {
        const { result } = renderHook(() => useDebounce('initial', 500));
        expect(result.current).toBe('initial');
    });

    test('should update value after delay', () => {
        const { result, rerender } = renderHook(
            ({ value, delay }) => useDebounce(value, delay),
            { initialProps: { value: 'initial', delay: 500 } }
        );

        // 改变输入值
        rerender({ value: 'updated', delay: 500 });

        // 立即检查，值不应改变
        expect(result.current).toBe('initial');

        // 快进时间
        act(() => {
            jest.advanceTimersByTime(500);
        });

        // 延迟后，值应更新
        expect(result.current).toBe('updated');
    });

    test('should cancel previous timer and restart with new value', () => {
        const { result, rerender } = renderHook(
            ({ value, delay }) => useDebounce(value, delay),
            { initialProps: { value: 'initial', delay: 500 } }
        );

        // 第一次改变
        rerender({ value: 'first change', delay: 500 });

        act(() => {
            jest.advanceTimersByTime(300); // 还没到 500ms
        });

        // 第二次改变
        rerender({ value: 'second change', delay: 500 });

        act(() => {
            jest.advanceTimersByTime(300); // 距离第二次改变过了 300ms，距离第一次过了 600ms
        });

        // 值仍不应是 'first change' 或 'second change'
        expect(result.current).toBe('initial');

        act(() => {
            jest.advanceTimersByTime(200); // 现在距离第二次改变过了 500ms
        });

        expect(result.current).toBe('second change');
    });
});
