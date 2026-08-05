/**
 * @file useCompositionInput.ts
 * @description 提供处理中文输入法（拼音输入）合成过程的通用逻辑。
 * @modification
 * - 修复 exhaustive-deps 警告，通过 setLocalValues 的回调形式获取 prev 状态以消除对 localValues 的依赖。
 */
import { useState, useCallback, useRef, useEffect, type ChangeEvent, type CompositionEvent } from 'react';

/**
 * 通用组合输入 Hook
 * @param externalValues 外部传入的受控状态
 * @param onExternalChange 外部状态变更回调
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useCompositionInput<T extends Record<string, any>>(
    externalValues: T,
    onExternalChange?: (values: T) => void
) {
    // 本地状态，用于即时响应输入
    const [localValues, setLocalValues] = useState<T>(externalValues);
    // 标记是否正在进行中文合成输入
    const isComposing = useRef(false);

    useEffect(() => {
        setLocalValues(prev => {
            const isSame = JSON.stringify(externalValues) === JSON.stringify(prev);
            return isSame ? prev : externalValues;
        });
    }, [externalValues]);

    /**
     * 处理输入变更
     */
    const handleInputChange = useCallback((name: keyof T, value: T[keyof T]) => {
        const newValues = {
            ...localValues,
            [name]: value
        };
        setLocalValues(newValues);

        // 如果不是在合成输入中，立即通知外部
        if (!isComposing.current && onExternalChange) {
            onExternalChange(newValues);
        }
    }, [localValues, onExternalChange]);

    /**
     * 合成开始
     */
    const handleCompositionStart = useCallback(() => {
        isComposing.current = true;
    }, []);

    /**
     * 合成结束
     */
    const handleCompositionEnd = useCallback((name: keyof T, value: T[keyof T]) => {
        isComposing.current = false;
        if (onExternalChange) {
            onExternalChange({
                ...localValues,
                [name]: value
            });
        }
    }, [localValues, onExternalChange]);

    /**
     * 获取特定字段的绑定属性
     * [修复]: 显式指定事件类型为 React.CompositionEvent<any> 以兼容 MUI 的类型定义
     */
    const getFieldProps = (name: keyof T) => ({
        name: name as string,
        value: (localValues[name] as unknown as string | number | readonly string[]) ?? '',
        onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            handleInputChange(name, e.target.value as unknown as T[keyof T]),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onCompositionStart: (e: CompositionEvent<any>) => {
            handleCompositionStart();
            // 某些组件可能需要透传事件，这里简单处理
            return e;
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onCompositionEnd: (e: CompositionEvent<any>) =>
            handleCompositionEnd(name, (e.target as HTMLInputElement).value as unknown as T[keyof T]),
    });

    return {
        localValues,
        setLocalValues,
        handleInputChange,
        handleCompositionStart,
        handleCompositionEnd,
        getFieldProps
    };
}
