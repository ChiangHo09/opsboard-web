/**
 * @file src/features/settings/SettingsContext.tsx
 * @description 设置页上下文，用于在 Settings 和子标签页之间共享状态（如操作按钮）。
 * @modification
 *   - [New]: 创建 Context 实现 Action Hoisting (将子页面的操作按钮提升到父级 Header)。
 */
'use client';

import { createContext, useContext, useState, type ReactNode, type JSX } from 'react';

interface SettingsContextType {
    actions: ReactNode | null;
    setActions: (actions: ReactNode | null) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const useSettingsContext = (): SettingsContextType => {
    const context = useContext(SettingsContext);
    if (!context) {
        throw new Error('useSettingsContext must be used within a SettingsProvider');
    }
    return context;
};

export const SettingsProvider = ({ children }: { children: ReactNode }): JSX.Element => {
    const [actions, setActions] = useState<ReactNode | null>(null);

    return (
        <SettingsContext.Provider value={{ actions, setActions }}>
            {children}
        </SettingsContext.Provider>
    );
};
