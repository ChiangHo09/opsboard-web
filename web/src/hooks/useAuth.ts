/**
 * @file src/hooks/useAuth.ts
 * @description 一个自定义钩子，用于简化对 AuthContext 的访问。
 * @modification
 *   - [Next.js 适配]: 标记为 `'use client'`。
 */
'use client';

import { useContext } from 'react';
import { AuthContext } from '@/contexts/AuthContext';

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth 必须在 AuthProvider 内部使用');
    }
    return context;
};
