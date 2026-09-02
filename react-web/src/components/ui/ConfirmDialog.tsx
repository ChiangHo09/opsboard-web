/**
 * @file src/components/ui/ConfirmDialog.tsx
 * @description 一个可重用的确认对话框组件，用于危险操作前的用户确认。
 * @modification
 *   - [Next.js 适配]: 标记为 `'use client'`。
 */
'use client';

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, alpha, useTheme, useMediaQuery, Box, Typography } from '@mui/material';
import WarningRoundedIcon from '@mui/icons-material/WarningRounded';
import InfoRoundedIcon from '@mui/icons-material/InfoRounded';
import CancelIcon from '@mui/icons-material/Cancel';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import type { ReactNode, JSX } from 'react';

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    content: ReactNode;
    cancelText?: string;
    confirmText?: string;
    severity?: 'error' | 'warning' | 'info';
    confirmColor?: 'error' | 'warning' | 'primary' | 'secondary' | 'info' | 'success';
    maxWidth?: string | number;
    onConfirm: () => void;
    onCancel: () => void;
}

const ConfirmDialog = ({
    open,
    title,
    content,
    cancelText = '取消',
    confirmText = '确认',
    severity = 'error',
    confirmColor = 'error',
    maxWidth = '400px',
    onConfirm,
    onCancel,
}: ConfirmDialogProps): JSX.Element => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    return (
        <Dialog
            open={open}
            onClose={onCancel}
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-content"
            fullScreen={isMobile}
            PaperProps={{
                elevation: 0,
                sx: {
                    borderRadius: isMobile ? 0 : '28px',
                    boxShadow: isMobile ? 'none' : theme.shadows[3],
                    p: 4, // 统一外框边距，实现内部区域解耦
                    maxWidth: maxWidth,
                    width: '100%',     // 强制拉伸，避免按文字短自适应收缩
                    bgcolor: 'background.paper',
                    backgroundImage: 'none',
                }
            }}
            slotProps={{
                backdrop: {
                    sx: {
                        backgroundColor: isMobile ? theme.palette.background.paper : alpha(theme.palette.background.default, 0.4),
                        backdropFilter: isMobile ? 'none' : 'blur(4px)',
                    }
                }
            }}
        >
            <DialogTitle id="confirm-dialog-title" sx={{ p: 0, mb: 6, display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{
                    width: 36, // 缩小图标尺寸
                    height: 36,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    bgcolor: severity === 'error' ? alpha(theme.palette.error.main, 0.1) :
                        severity === 'warning' ? alpha(theme.palette.warning.main, 0.1) :
                            alpha(theme.palette.info.main, 0.1),
                    color: severity === 'error' ? 'error.main' :
                        severity === 'warning' ? 'warning.main' :
                            'info.main'
                }}>
                    {severity === 'info' ? (
                        <InfoRoundedIcon sx={{ fontSize: 22, mb: '2px' }} />
                    ) : (
                        <WarningRoundedIcon sx={{ fontSize: 22, mb: '2px' }} />
                    )}
                </Box>
                <Typography variant="h6" component="span" sx={{ fontWeight: 600 }}>
                    {title}
                </Typography>
            </DialogTitle>
            <DialogContent sx={{ p: 0, mb: 6, overflow: 'visible' }}>
                <DialogContentText id="confirm-dialog-content" sx={{ color: 'text.secondary', lineHeight: 1.8, fontSize: '1.05rem', textAlign: 'center' }}>
                    {content}
                </DialogContentText>
            </DialogContent>
            <DialogActions sx={{ p: 0, gap: 2, '& > :not(:first-of-type)': { ml: 0 } }}>
                <Button
                    onClick={onCancel}
                    variant="text"
                    color="inherit"
                    startIcon={<CancelIcon />}
                    sx={{
                        borderRadius: '100px',
                        px: 3,
                        height: 40,
                        pt: '7px',
                        pb: '5px',
                        fontWeight: 500,
                        color: 'text.secondary',
                        '& .MuiButton-startIcon': { mt: '-3px' },
                        '& .MuiButton-startIcon > svg': { fontSize: '20px' }
                    }}
                >
                    {cancelText}
                </Button>
                <Button
                    onClick={onConfirm}
                    variant="contained"
                    color={confirmColor}
                    disableElevation
                    startIcon={
                        confirmColor === 'error' ? <DeleteRoundedIcon /> :
                            <CheckRoundedIcon />
                    }
                    sx={{
                        borderRadius: '100px',
                        px: 4,
                        height: 40,
                        pt: '7px',
                        pb: '5px',
                        fontWeight: 500,
                        '& .MuiButton-startIcon': { mt: '-3px' },
                        '& .MuiButton-startIcon > svg': { fontSize: '20px' }
                    }}
                    autoFocus
                >
                    {confirmText}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConfirmDialog;
