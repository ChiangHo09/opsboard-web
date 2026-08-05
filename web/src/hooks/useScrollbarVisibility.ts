/**
 * @file src/hooks/useScrollbarVisibility.ts
 * @description 一个自定义 React 钩子，用于检测指定元素上垂直滚动条的可见性。
 * @modification
 *   - [Next.js 适配]: 标记为 `'use client'`。
 */
'use client';

import { useState, useEffect, type RefObject } from 'react';

export const useScrollbarVisibility = (ref: RefObject<HTMLElement>): boolean => {
    const [isScrollbarVisible, setIsScrollbarVisible] = useState(false);

    useEffect(() => {
        const element = ref.current;
        if (!element) return;

        // ResizeObserver 可以在元素尺寸变化时触发回调，比监听 window.resize 更高效
        const observer = new ResizeObserver(() => {
            // 当元素的内容高度大于其可见高度时，滚动条出现
            setIsScrollbarVisible(element.scrollHeight > element.clientHeight);
        });

        observer.observe(element);

        // 组件卸载时停止观察
        return () => observer.disconnect();
    }, [ref]);

    return isScrollbarVisible;
};
