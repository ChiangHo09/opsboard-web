/**
 * @file src/components/CrazyThursdayEgg.tsx
 * @description 疯狂星期四彩蛋组件。
 * @modification
 *   - [Style]: 进一步优化垂直间距的视觉对称性。
 *   - [Style]: 增加 `DialogTitle` 的底部内边距（pb: 4），并同步调整 `DialogActions` 的顶部内边距（pt: 4），确保内容区域上下方的“呼吸感”在视觉上完全一致。
 */
'use client';

import { useState, useEffect, type JSX } from 'react';
import {
    Box,
    Typography,
    Button,
    Stack,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    useTheme,
    alpha
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { useLayout } from '@/contexts/LayoutContext';

interface CrazyThursdayEggProps {
    open: boolean;
    onClose: () => void;
}

const CrazyThursdayEgg = ({ open, onClose }: CrazyThursdayEggProps): JSX.Element | null => {
    const [mounted, setMounted] = useState(false);
    const theme = useTheme();
    const { isMobile } = useLayout();

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return null;

    const stackTrace = `panic: fatal error: KFC-CrazyThursday-Whoever-V-Me-50

1.  insufficient funds: balance insufficient, please recharge or find a sponsor
    1). github.com/me/life/internal/wallet.(*Wallet).Pay
        /home/me/project/life/internal/wallet/wallet.go:39

2.  sql: no rows in result set (error 404: savings not found)
    1). github.com/me/life/internal/dao.(*BankDatabase).QueryBalance
        /home/me/project/life/internal/dao/bank_database.go:233

3.  context deadline exceeded: waiting for sponsor response... (timeout after 999999ms)
    1). github.com/me/life/internal/service/social.(*sSocialCircle).RequestV50
        /home/me/project/life/internal/service/social/social.go:50

goroutine 1 [running]:
github.com/me/life/internal/service/kfc.(*sKfc).OrderCrazyThursday(...)
    /home/me/project/life/internal/service/kfc/kfc.go:88
main.main()
    /home/me/project/life/main.go:1 +0x42
exit status 2`;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="md"
            scroll="paper"
            PaperProps={{
                sx: {
                    borderRadius: isMobile ? 0 : '28px',
                    bgcolor: 'background.paper',
                    backgroundImage: `linear-gradient(${alpha(theme.palette.primary.main, 0.05)}, ${alpha(theme.palette.primary.main, 0.05)})`,
                    boxShadow: theme.shadows[3],
                    width: isMobile ? '100%' : '1100px',
                    maxWidth: isMobile ? '100%' : '1100px',
                    height: isMobile ? '100%' : 'auto',
                    maxHeight: isMobile ? '100%' : '90vh',
                    m: isMobile ? 0 : 2,
                    position: 'relative',
                    overflow: 'hidden',
                }
            }}
            slotProps={{
                backdrop: {
                    sx: {
                        backdropFilter: 'blur(4px)',
                        backgroundColor: alpha(theme.palette.background.default, 0.4),
                    }
                }
            }}
        >
            {/* 顶部标题栏 */}
            {/* [修改]: 增加 pb: 4 (32px) 以补偿文字行高带来的视觉偏差 */}
            <DialogTitle sx={{ px: 4, pt: 4, pb: 4 }}>
                <Stack direction="row" alignItems="center" spacing={2}>
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 48,
                            height: 48,
                            borderRadius: '12px',
                            bgcolor: alpha(theme.palette.error.main, 0.1),
                            color: 'error.main'
                        }}
                    >
                        <ErrorOutlineIcon fontSize="medium" />
                    </Box>
                    <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="h5" sx={{ fontWeight: 500, color: 'text.primary', lineHeight: 1.2 }}>
                            Runtime Exception Detected
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                            A critical system error has occurred. Stack trace dump follows:
                        </Typography>
                    </Box>
                    <IconButton
                        aria-label="close"
                        onClick={onClose}
                        sx={{
                            color: theme.palette.grey[500],
                            '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08) }
                        }}
                    >
                        <CloseIcon />
                    </IconButton>
                </Stack>
            </DialogTitle>

            {/* 中间内容区：终端模拟 */}
            <DialogContent sx={{ px: 4, py: 0 }}>
                <Box
                    sx={{
                        my: 0,
                        p: 4,
                        borderRadius: '16px',
                        bgcolor: alpha(theme.palette.common.black, 0.03),
                        border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                        fontFamily: 'var(--font-roboto-mono), ui-monospace, monospace',
                        fontSize: '0.9rem',
                        lineHeight: 1.6,
                        color: theme.palette.text.primary,
                        whiteSpace: 'pre',
                        overflow: 'hidden',
                        maxHeight: 'none',
                    }}
                >
                    {stackTrace}
                </Box>
            </DialogContent>

            {/* 底部操作栏 */}
            {/* [修改]: 统一使用 px: 4, pb: 4, pt: 4 确保与顶部间距绝对对称 */}
            <DialogActions sx={{ px: 4, pb: 4, pt: 4, justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography
                    variant="subtitle2"
                    sx={{
                        fontWeight: 600,
                        color: theme.palette.text.disabled,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        ml: 1
                    }}
                >
                    Crazy Thursday
                </Typography>

                <Stack direction="row" spacing={1.5}>
                    <Button
                        onClick={onClose}
                        variant="text"
                        sx={{
                            borderRadius: '100px',
                            px: 3,
                            height: 40,
                            fontWeight: 500,
                            color: theme.palette.primary.main
                        }}
                    >
                        下次一定
                    </Button>
                    <Button
                        onClick={onClose}
                        variant="contained"
                        disableElevation
                        sx={{
                            borderRadius: '100px',
                            px: 4,
                            height: 40,
                            fontWeight: 500,
                            bgcolor: theme.palette.primary.main,
                            '&:hover': {
                                bgcolor: theme.palette.primary.dark,
                            }
                        }}
                    >
                        下班就去
                    </Button>
                </Stack>
            </DialogActions>
        </Dialog>
    );
};

export default CrazyThursdayEgg;
