/**
 * @file src/hooks/useDebounce.ts
 * @description 提供一个 useDebounce 自定义钩子，用于延迟处理快速变化的值（如用户输入）。
 * @modification
 * - [Next.js 适配]: 标记为 `'use client'`。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import { useState, useEffect } from 'react';

/**
 * 一个自定义钩子，用于对一个快速变化的值进行防抖处理。
 * @template T 值的类型。
 * @param {T} value 需要进行防抖处理的值，例如搜索框的输入。
 * @param {number} delay 防抖延迟时间，单位为毫秒。
 * @returns {T} 返回经过防抖处理的值。该值仅在输入停止变化超过 `delay` 时间后才会更新。
 */
export function useDebounce<T>(value: T, delay: number): T {
    // 状态：存储经过防抖处理的值
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        // 设置一个定时器，在指定的延迟后更新防抖值
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        // 清理函数：在下一次 effect 运行前或组件卸载时清除上一个定时器。
        // 这是实现防抖的关键：如果在 delay 期间 value 发生变化，旧的定时器会被清除，新的定时器会重新开始计时。
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]); // 仅当 value 或 delay 变化时，才重新运行 effect

    return debouncedValue;
}
