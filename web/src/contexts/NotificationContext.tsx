/**
 * @file src/contexts/NotificationContext.tsx
 * @description 定义了全局通知上下文，用于在应用各处触发和显示“胶囊型” Snackbar 通知。
 * @modification
 * - [Style]: 重构为符合 Material Design 3 审美的胶囊样式。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import React, { createContext, useState, useContext, useMemo, type ReactNode, type JSX } from 'react';
import { Snackbar, Alert, type AlertColor } from '@mui/material';

interface NotificationState {
    open: boolean;
    message: string;
    severity: AlertColor;
    duration: number | null;
}

type ShowNotification = (message: string, severity?: AlertColor, duration?: number | null) => void;

const NotificationContext = createContext<ShowNotification | undefined>(undefined);

interface NotificationProviderProps {
    children: ReactNode;
}

export const NotificationProvider = ({ children }: NotificationProviderProps): JSX.Element => {
    const [notification, setNotification] = useState<NotificationState>({
        open: false,
        message: '',
        severity: 'info',
        duration: 4000,
    });

    const showNotification = (
        message: string,
        severity: AlertColor = 'error',
        duration: number | null = 4000
    ) => {
        setNotification({ open: true, message, severity, duration });
    };

    const handleClose = (_event?: React.SyntheticEvent | Event, reason?: string) => {
        if (reason === 'clickaway') {
            return;
        }
        setNotification(prev => ({ ...prev, open: false }));
    };

    const contextValue = useMemo(() => showNotification, []);

    return (
        <NotificationContext.Provider value={contextValue}>
            {children}
            <Snackbar
                open={notification.open}
                autoHideDuration={notification.duration}
                onClose={handleClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                sx={{
                    mb: 4, // 略微调高底部间距，使胶囊悬浮感更强
                    maxWidth: '90vw'
                }}
            >
                <Alert
                    onClose={handleClose}
                    severity={notification.severity}
                    variant="filled"
                    elevation={12}
                    sx={{
                        width: 'auto', // 宽度自适应内容
                        minWidth: 280,
                        // [核心修改]: 胶囊型样式 (Pill-shaped)
                        borderRadius: '50px',
                        px: 3, // 增加左右内边距
                        py: 0.5, // 调整上下内边距
                        display: 'flex',
                        alignItems: 'center',
                        fontWeight: 500,
                        letterSpacing: '0.02em',
                        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                        // 优化内部图标和文字的间距
                        '& .MuiAlert-icon': {
                            fontSize: '1.4rem',
                            mr: 1.5,
                            opacity: 0.9
                        },
                        '& .MuiAlert-message': {
                            fontSize: '0.95rem',
                            padding: '9px 0 7px 0', // 取 8px 和 10px 的中间值，微微下移 1px
                        },
                        '& .MuiAlert-action': {
                            padding: '0 0 0 8px',
                            marginRight: -0.5
                        }
                    }}
                >
                    {notification.message}
                </Alert>
            </Snackbar>
        </NotificationContext.Provider>
    );
};

export const useNotification = (): ShowNotification => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotification 必须在 NotificationProvider 内部使用');
    }
    return context;
};
