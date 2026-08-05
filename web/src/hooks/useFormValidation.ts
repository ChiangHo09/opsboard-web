/**
 * @file src/hooks/useFormValidation.ts
 * @description 提供通用的表单校验逻辑，支持错误状态管理与抖动动画触发。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
import { useState, useCallback } from 'react';

export function useFormValidation<T extends Record<string, boolean>>(initialErrors: T) {
    const [errors, setErrors] = useState<T>(initialErrors);
    const [shakeKey, setShakeKey] = useState<number>(0);

    const validate = useCallback((newErrors: Partial<T>): boolean => {
        // 如果有任何一项新传入的错误是被判定为 true (即未填)，则触发动画
        const hasError = Object.values(newErrors).some((err) => err);

        if (hasError) {
            setErrors(prev => ({ ...prev, ...newErrors }));
            // 生成全新的以强制触发动画重新执行
            setShakeKey(Date.now());
            return false;
        }

        // 重置错误状态
        setErrors(initialErrors);
        return true;
    }, [initialErrors]);

    const clearError = useCallback((fieldName: keyof T) => {
        setErrors((prev) => {
            if (prev[fieldName]) {
                return { ...prev, [fieldName]: false };
            }
            return prev;
        });
    }, []);

    const resetErrors = useCallback(() => {
        setErrors(initialErrors);
    }, [initialErrors]);

    return {
        errors,
        shakeKey,
        validate,
        clearError,
        resetErrors,
    };
}
