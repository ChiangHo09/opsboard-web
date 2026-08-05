/**
 * @file src/hooks/useEnterSubmit.ts
 * @description 一个通用的自定义 Hook，用于处理“按下回车键提交”的交互逻辑。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
import { useCallback, type KeyboardEvent } from 'react';

/**
 * 返回一个键盘事件处理器，当用户按下 Enter 键时触发指定的回调。
 * @param onEnter - 按下回车键时执行的回调函数。
 * @returns React 键盘事件处理器。
 */
export const useEnterSubmit = (onEnter: () => void) => {
    return useCallback((e: KeyboardEvent) => {
        if (e.key === 'Enter') {
            // 阻止默认行为（如表单提交刷新页面）
            e.preventDefault();
            onEnter();
        }
    }, [onEnter]);
};
