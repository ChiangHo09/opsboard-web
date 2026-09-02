/**
 * @file src/components/SideNav.tsx
 * @description 应用程序的侧边导航栏组件，支持展开/收起切换、权限过滤、响应式适配及用户信息展示。
 * @modification
 * - [UI更新]: 在“客户”下增加“项目”导航项。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
    Drawer, Box, List, ListItem, ButtonBase, Typography,
    Tooltip, Avatar,
    Menu,
    MenuItem,
    IconButton,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
    ViewStreamRounded as ViewStreamRoundedIcon,
    Dashboard as DashboardIcon,
    Dns as DnsIcon,
    RestorePage as RestorePageIcon,
    PlaylistAddCheckCircle as PlaylistAddCheckCircleIcon,
    Assignment as AssignmentIcon,
    PollRounded as PollRoundedIcon,
    ScienceRounded as ScienceRoundedIcon,
    Settings as SettingsIcon,
    AccountCircle as AccountIcon,
    Logout as LogoutIcon,
    PeopleAlt as PeopleAltIcon,
    AutoAwesome as AutoAwesomeIcon,
} from '@mui/icons-material';
import { motion, AnimatePresence } from 'framer-motion';
import type { ReactElement, MouseEvent, JSX } from 'react';
import { useLayout, useLayoutDispatch, useUnsavedChangesWarning } from '@/contexts/LayoutContext';
import { useAuth } from '@/hooks/useAuth';
import { PERMISSIONS, SETTINGS_RELATED_PERMISSIONS } from '@/constants/permissions';
import logoSrc from '@/assets/logo.svg';
import UserDetailContent from '@/features/settings/components/UserDetailContent';

const W_COLLAPSED = 64;
const W_EXPANDED = 220;
const BTN_SIZE = 40;
const GAP = 8;
const ICON_SIZE = 22;
const TRANS_DUR = 0.28;
const MOTION_EASING = [0.4, 0, 0.2, 1] as const;
const HORIZONTAL_PADDING = (W_COLLAPSED - BTN_SIZE) / 2;
const W_EXPANDED_CONTENT = W_EXPANDED - 2 * HORIZONTAL_PADDING;
const MOBILE_TOP_BAR_HEIGHT = 56;
const MotionDrawer = motion(Drawer);
const MotionButtonBase = motion(ButtonBase);

interface NavItem {
    label: string;
    path: string;
    icon: ReactElement;
    isMobileTopBarItem?: boolean;
    permission?: string; // [New]
}

const mainNavItems: NavItem[] = [
    { label: '概览', path: '/app/dashboard', icon: <DashboardIcon />, permission: PERMISSIONS.MENU_DASHBOARD },
    { label: '更新日志', path: '/app/changelog', icon: <RestorePageIcon />, permission: PERMISSIONS.MENU_CHANGELOG },
    { label: '维护任务', path: '/app/maintenance', icon: <PlaylistAddCheckCircleIcon />, permission: PERMISSIONS.MENU_MAINTENANCE },
    { label: '工单', path: '/app/tickets', icon: <AssignmentIcon />, permission: PERMISSIONS.MENU_TICKETS },
    { label: '客户', path: '/app/customers', icon: <PeopleAltIcon />, permission: PERMISSIONS.MENU_CUSTOMERS },
    { label: '项目', path: '/app/projects', icon: <AutoAwesomeIcon />, permission: PERMISSIONS.MENU_PROJECTS },
    { label: '服务器', path: '/app/servers', icon: <DnsIcon />, permission: PERMISSIONS.MENU_SERVERS },
    { label: '统计信息', path: '/app/stats', icon: <PollRoundedIcon />, permission: PERMISSIONS.MENU_STATS },
    { label: '实验性功能', path: '/app/labs', icon: <ScienceRoundedIcon />, permission: PERMISSIONS.MENU_LABS },
];
const bottomNavItems: NavItem[] = [
    { label: '设置', path: '/app/settings', icon: <SettingsIcon />, isMobileTopBarItem: true, permission: PERMISSIONS.MENU_SETTINGS },
];

interface SideNavProps {
    open: boolean;
    onToggle: () => void;
    onLogout: () => void;
}

const SideNav = ({ open, onToggle, onLogout }: SideNavProps): JSX.Element => {
    const pathname = usePathname();
    const router = useRouter();
    const theme = useTheme();
    const { isMobile } = useLayout();
    const { user, hasPermission } = useAuth(); // [New] hasPermission
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const navItemIconSx = { fontSize: ICON_SIZE, color: 'neutral.main', position: 'relative', top: '3px' };
    const controlIconSx = { fontSize: ICON_SIZE, color: 'neutral.main', position: 'relative', top: '1px' };

    const { setIsModalOpen, setModalConfig } = useLayoutDispatch();
    const warnUnsavedChanges = useUnsavedChangesWarning();

    const handleOpenProfile = () => {
        setAnchorEl(null);
        setIsModalOpen(true);
        setModalConfig({
            content: <UserDetailContent userId="me" onClose={() => setIsModalOpen(false)} />,
            onClose: () => setIsModalOpen(false)
        });
    };

    // [New] 过滤菜单项
    const filterNavItems = (items: NavItem[]) => {
        return items.filter(item => {
            if (!item.permission) return true;

            // 特殊处理设置页：如果用户拥有任一设置相关权限，则显示图标
            if (item.path === '/app/settings') {
                return SETTINGS_RELATED_PERMISSIONS.some(p => hasPermission(p));
            }

            return hasPermission(item.permission);
        });
    };

    const visibleMainItems = filterNavItems(mainNavItems);
    const visibleBottomItems = filterNavItems(bottomNavItems);

    const renderNavButton = (item: NavItem, onClickCallback?: () => void): JSX.Element => {
        const selected = pathname ? pathname.startsWith(item.path) : false;
        return (
            <ListItem key={item.path} disablePadding sx={{ position: 'relative', height: BTN_SIZE }}>
                <MotionButtonBase
                    onClick={async (e) => {
                        e.stopPropagation();
                        // [Robustness]: 如果路径不变（或者属于子路由），可以不管。如果要离开当前父级功能模块，则拦截
                        if (pathname && !pathname.startsWith(item.path)) {
                            const confirmed = await warnUnsavedChanges();
                            if (!confirmed) return;
                        }
                        router.push(item.path);
                        if (onClickCallback) onClickCallback();
                    }}
                    animate={{ width: isMobile ? W_EXPANDED_CONTENT : (open ? W_EXPANDED_CONTENT : BTN_SIZE) }}
                    transition={{ duration: TRANS_DUR, ease: MOTION_EASING }}
                    sx={{
                        position: 'absolute', height: BTN_SIZE, borderRadius: 9999, left: HORIZONTAL_PADDING,
                        display: 'flex', alignItems: 'center', justifyContent: 'flex-start', p: 0, overflow: 'hidden',
                        bgcolor: selected ? 'rgba(0,0,0,0.12)' : 'transparent',
                        '@media (hover: hover)': { '&:hover': { bgcolor: selected ? 'rgba(0,0,0,0.16)' : theme.palette.action.hover } }
                    }}
                >
                    <Tooltip
                        title={!open && !isMobile ? item.label : ''}
                        placement="right"
                    >
                        <Box sx={{
                            width: BTN_SIZE,
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            <Box component="span" sx={navItemIconSx}>{item.icon}</Box>
                        </Box>
                    </Tooltip>
                    <Box sx={{ pl: 0.5 }}>
                        <AnimatePresence>
                            {(open || isMobile) && (
                                <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
                                    <Typography sx={{ fontSize: 14, whiteSpace: 'nowrap' }}>{item.label}</Typography>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </Box>
                </MotionButtonBase>
            </ListItem>
        );
    };

    const accountMenu = (
        <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
            slotProps={{ paper: { sx: { ml: 1, p: 1, width: 220 } } }}
        >
            <MenuItem
                disabled
                sx={{
                    opacity: '1 !important',
                    py: 1,
                    px: 2,
                }}
            >
                <Box>
                    <Typography fontWeight="bold">{user?.nickname || '未知用户'}</Typography>
                    <Typography variant="caption" color="text.secondary">{user?.username}</Typography>
                </Box>
            </MenuItem>
            <MenuItem
                onClick={handleOpenProfile}
                sx={{ borderRadius: 1.5, mx: 1, mt: 1 }}
            >
                <>
                    <SettingsIcon fontSize="small" sx={{ mr: 1.5, color: 'text.secondary' }} />
                    个人设置
                </>
            </MenuItem>
            <MenuItem
                onClick={() => {
                    setAnchorEl(null);
                    onLogout();
                }}
                sx={{ color: 'error.main', borderRadius: 1.5, mx: 1, mt: 1 }}
            >
                <>
                    <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />
                    退出登录
                </>
            </MenuItem>
        </Menu>
    );

    if (isMobile) {
        return (
            <React.Fragment>
                <Box sx={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: MOBILE_TOP_BAR_HEIGHT,
                    bgcolor: 'app.background',
                    zIndex: theme.zIndex.appBar + 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 2,
                    boxShadow: 'none'
                }}>
                    <IconButton onClick={() => setMobileDrawerOpen(true)} aria-label="open drawer">
                        <ViewStreamRoundedIcon sx={controlIconSx} />
                    </IconButton>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {visibleBottomItems.filter(item => item.isMobileTopBarItem).map(item => (
                            <IconButton key={item.path} onClick={async () => {
                                if (pathname && !pathname.startsWith(item.path)) {
                                    const confirmed = await warnUnsavedChanges();
                                    if (!confirmed) return;
                                }
                                router.push(item.path);
                            }} aria-label={item.label}>
                                <Tooltip
                                    title={item.label}
                                    placement="bottom"
                                >
                                    <Box component="span" sx={controlIconSx}>{item.icon}</Box>
                                </Tooltip>
                            </IconButton>
                        ))}
                        <IconButton onClick={(e: MouseEvent<HTMLButtonElement>) => {
                            e.stopPropagation();
                            setAnchorEl(e.currentTarget);
                        }} aria-label="account">
                            <Avatar src={user?.avatar} sx={{ width: 32, height: 32, bgcolor: 'rgba(0,0,0,.05)' }}>
                                <AccountIcon sx={controlIconSx} />
                            </Avatar>
                        </IconButton>
                    </Box>
                </Box>
                <MotionDrawer
                    variant="temporary"
                    open={mobileDrawerOpen}
                    onClose={() => setMobileDrawerOpen(false)}
                    ModalProps={{ keepMounted: true }}
                    animate={{ width: mobileDrawerOpen ? W_EXPANDED : 0 }}
                    transition={{ duration: TRANS_DUR, ease: MOTION_EASING }}
                    sx={{
                        flexShrink: 0,
                        '& .MuiDrawer-paper': {
                            width: W_EXPANDED,
                            bgcolor: 'app.background',
                            border: 'none',
                            boxSizing: 'border-box',
                            overflow: 'hidden'
                        }
                    }}
                >
                    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <Box sx={{
                            display: 'flex',
                            alignItems: 'center',
                            height: MOBILE_TOP_BAR_HEIGHT,
                            boxSizing: 'border-box',
                            p: 2
                        }}>
                            <Box component="img" src={logoSrc.src} alt="logo"
                                sx={{ height: 28, width: 'auto', mr: 1.5 }} />
                            <Typography variant="h6" sx={{
                                fontSize: '1rem',
                                fontWeight: 600,
                                color: 'neutral.main'
                            }}>运维信息表</Typography>
                        </Box>
                        <Box sx={{ flexGrow: 1, overflowY: 'auto', overflowX: 'hidden', pt: `${GAP}px`, pb: `${GAP}px` }}>
                            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                                {visibleMainItems.map(item => renderNavButton(item, () => setMobileDrawerOpen(false)))}
                            </List>
                        </Box>
                        <Box sx={{ py: `${GAP}px` }}>
                            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                                {visibleBottomItems.filter(item => !item.isMobileTopBarItem).map(item => renderNavButton(item, () => setMobileDrawerOpen(false)))}
                            </List>
                        </Box>
                    </Box>
                </MotionDrawer>
                {accountMenu}
            </React.Fragment>
        );
    } else {
        return (
            <React.Fragment>
                <MotionDrawer
                    variant="permanent"
                    animate={{ width: open ? W_EXPANDED : W_COLLAPSED }}
                    transition={{ duration: TRANS_DUR, ease: MOTION_EASING }}
                    sx={{
                        flexShrink: 0,
                        '& .MuiDrawer-paper': {
                            width: 'inherit',
                            bgcolor: 'app.background',
                            border: 'none',
                            display: 'flex',
                            flexDirection: 'column',
                            boxSizing: 'border-box',
                            overflow: 'hidden',
                            '@media (hover: hover)': { cursor: 'pointer' }
                        }
                    }}
                >
                    <Box onClick={onToggle} role="button" tabIndex={0} aria-label={open ? '收起侧边栏' : '展开侧边栏'} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <Box sx={{ py: `${GAP}px` }}>
                            <ListItem disablePadding sx={{ position: 'relative', height: BTN_SIZE }}>
                                <MotionButtonBase
                                    onClick={(e: MouseEvent) => {
                                        e.stopPropagation();
                                        onToggle();
                                    }}
                                    animate={{ width: open ? W_EXPANDED_CONTENT : BTN_SIZE }}
                                    transition={{ duration: TRANS_DUR, ease: MOTION_EASING }}
                                    sx={{
                                        position: 'absolute',
                                        height: BTN_SIZE,
                                        borderRadius: 9999,
                                        left: HORIZONTAL_PADDING,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'flex-start',
                                        p: 0,
                                        overflow: 'hidden',
                                        '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } }
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                        <Tooltip title={open ? '' : '展开'} placement="right">
                                            <Box sx={{
                                                width: BTN_SIZE,
                                                height: '100%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0
                                            }}>
                                                <motion.div animate={{ rotate: open ? 90 : 0 }}
                                                    transition={{ duration: TRANS_DUR }}>
                                                    <ViewStreamRoundedIcon sx={controlIconSx} />
                                                </motion.div>
                                            </Box>
                                        </Tooltip>
                                        <Box sx={{ pl: 0.5 }}>
                                            <AnimatePresence>
                                                {open && (
                                                    <motion.div
                                                        initial={{ opacity: 0, x: -8 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        exit={{ opacity: 0, x: -8 }}
                                                        transition={{ duration: 0.2, ease: 'easeOut' }}
                                                    >
                                                        <Typography
                                                            sx={{ fontSize: 14, whiteSpace: 'nowrap' }}>收起</Typography>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </Box>
                                    </Box>
                                </MotionButtonBase>
                            </ListItem>
                        </Box>
                        <Box sx={{ flexGrow: 1, overflowY: 'auto', overflowX: 'hidden' }}>
                            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                                {visibleMainItems.map(item => renderNavButton(item))}
                            </List>
                        </Box>
                        <Box sx={{ py: `${GAP}px` }}>
                            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                                {visibleBottomItems.map(item => renderNavButton(item))}
                                <ListItem disablePadding sx={{ position: 'relative', height: BTN_SIZE }}>
                                    <MotionButtonBase
                                        onClick={(e: MouseEvent<HTMLButtonElement>) => {
                                            e.stopPropagation();
                                            setAnchorEl(e.currentTarget);
                                        }}
                                        animate={{ width: open ? W_EXPANDED_CONTENT : BTN_SIZE }}
                                        transition={{ duration: TRANS_DUR, ease: MOTION_EASING }}
                                        sx={{
                                            position: 'absolute',
                                            height: BTN_SIZE,
                                            borderRadius: 9999,
                                            left: HORIZONTAL_PADDING,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'flex-start',
                                            p: 0,
                                            overflow: 'hidden',
                                            '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } }
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            <Tooltip title={!open ? user?.nickname || '' : ''} placement="right">
                                                <Box sx={{
                                                    width: BTN_SIZE,
                                                    height: '100%',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0
                                                }}>
                                                    <Avatar src={user?.avatar} sx={{ width: 32, height: 32, bgcolor: 'rgba(0,0,0,.05)' }}>
                                                        <AccountIcon sx={controlIconSx} />
                                                    </Avatar>
                                                </Box>
                                            </Tooltip>
                                            <Box sx={{ pl: 0.5 }}>
                                                <AnimatePresence>
                                                    {open && (
                                                        <motion.div
                                                            initial={{ opacity: 0, x: -8 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            exit={{ opacity: 0, x: -8 }}
                                                            transition={{ duration: 0.2, ease: 'easeOut' }}
                                                        >
                                                            <Typography sx={{
                                                                fontSize: 14,
                                                                whiteSpace: 'nowrap'
                                                            }}>{user?.nickname}</Typography>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </Box>
                                        </Box>
                                    </MotionButtonBase>
                                </ListItem>
                            </List>
                        </Box>
                    </Box>
                </MotionDrawer>
                {accountMenu}
            </React.Fragment>
        );
    }
};

export default SideNav;
