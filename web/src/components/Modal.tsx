/**
 * @file src/components/Modal.tsx
 * @description 应用程序全局通用的模态框（弹窗）组件，完全同步 Material Design 3 (MD3) 设计风格。
 * @modification
 * - [Style]: 恢复色调层级背景 (Tonal Elevation) 并优化阴影圆角细节。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释并对齐路径。
 */
'use client';

import { useEffect, type JSX, type ReactNode } from 'react';
import { Box, IconButton, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import { motion, type Variants } from 'framer-motion';
import { useLayout } from '@/contexts/LayoutContext';

const backdropVariants: Variants = { visible: { opacity: 1 }, hidden: { opacity: 0 } };
const modalContentVariants: Variants = {
    hidden: { opacity: 0, scale: 0.95 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: 'easeOut' } },
    exit: { opacity: 0, scale: 0.95, transition: { duration: 0.15, ease: 'easeIn' } }
};

interface ModalProps {
    onClose: () => void;
    children: ReactNode;
}

const Modal = ({ onClose, children }: ModalProps): JSX.Element => {
    const { isMobile, modalMaxWidth, modalMaxHeight } = useLayout();
    const theme = useTheme();

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    useEffect(() => {
        const focusableSelector = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
        const modalBox = document.querySelector('[role="dialog"]') as HTMLElement | null;
        if (!modalBox) return;
        const focusable = Array.from(modalBox.querySelectorAll<HTMLElement>(focusableSelector)).filter(el => !el.closest('[aria-hidden="true"]') && el.offsetParent !== null);
        if (focusable.length > 0) focusable[0].focus();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Tab' || focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        };
        modalBox.addEventListener('keydown', handleKeyDown);
        return () => modalBox.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
        <Box sx={{ position: 'absolute', inset: 0, zIndex: 1200 }}>
            <motion.div
                key="backdrop"
                variants={backdropVariants}
                initial="hidden"
                animate="visible"
                exit="hidden"
                onClick={onClose}
                style={{
                    position: 'absolute',
                    inset: 0,
                    // [MD3]: 同步彩蛋页面的遮罩层风格
                    backgroundColor: isMobile ? theme.palette.background.paper : alpha(theme.palette.background.default, 0.4),
                    backdropFilter: isMobile ? 'none' : 'blur(4px)',
                }}
            />
            <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <motion.div
                    key="modal"
                    variants={modalContentVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    style={{
                        position: 'relative',
                        width: isMobile ? '100%' : '100%',
                        height: isMobile ? '100%' : '100%',
                        maxWidth: isMobile ? '100%' : (modalMaxWidth || 'min(1200px, 90vw)'),
                        maxHeight: isMobile ? '100%' : (modalMaxHeight || '80vh'),
                        // 移除已不需要的 minWidth/minHeight hack
                    }}
                >
                    <Box
                        role="dialog"
                        aria-modal="true"
                        sx={{
                        width: '100%',
                        height: '100%',
                        // [MD3]: 使用纯白底色
                        bgcolor: 'background.paper',
                        // [MD3]: 保持 28px 圆角
                        borderRadius: isMobile ? 0 : '28px',
                        // [MD3]: 使用 MD3 标准阴影
                        boxShadow: theme.shadows[3],
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        position: 'relative'
                    }}
                    >
                        <IconButton
                            onClick={onClose}
                            sx={{
                                position: 'absolute',
                                top: 16,
                                right: 16,
                                zIndex: 10,
                                color: theme.palette.text.secondary,
                                '&:hover': {
                                    bgcolor: alpha(theme.palette.primary.main, 0.08),
                                }
                            }}
                            aria-label="关闭"
                        >
                            <CloseIcon />
                        </IconButton>
                        {children}
                    </Box>
                </motion.div>
            </Box>
        </Box>
    );
};

export default Modal;
