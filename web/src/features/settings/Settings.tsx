/**
 * @file Settings.tsx
 * @description 设置页面主组件，负责标签页的布局和切换。
 * @modification
 * - 移除未使用的 VersionLog 类型导入以通过 ESLint 检查。
 */
'use client';

import { useState, type SyntheticEvent, type JSX } from 'react';
import { Box, Tabs, Tab } from '@mui/material';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import PageLayout from '@/layouts/PageLayout';
import PageHeader from '@/layouts/PageHeader';
import { versionLogApi } from '@/api/versionLogApi';
import { SettingsProvider, useSettingsContext } from './SettingsContext';
import { useAuth } from '@/hooks/useAuth';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { PERMISSIONS } from '@/constants/permissions';
import { pageVariants, pageTransition } from '@/utils/animations';

// 导入拆分后的 Tab 组件
import VersionLogTab from './components/VersionLogTab';
import UserManagementTab from './components/UserManagementTab';
import PermissionManagementTab from './components/PermissionManagementTab';
import SysCodeManagementTab from './components/SysCodeManagementTab';
import AuditLogTab from './components/AuditLogTab';
import AboutTab from './components/AboutTab';
import DeveloperOptionsTab from './components/DeveloperOptionsTab';

interface TabPanelProps {
    children?: React.ReactNode;
    index: number;
    value: number;
    disableScroll?: boolean;
}

const CustomTabPanel = (props: TabPanelProps) => {
    const { children, value, index, disableScroll, ...other } = props;

    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            id={`settings-tabpanel-${index}`}
            aria-labelledby={`settings-tab-${index}`}
            style={{
                height: '100%',
                overflow: 'hidden', // 防止外层滚动，由内部 Box 处理滚动
                display: value === index ? 'flex' : 'none',
                flexDirection: 'column'
            }}
            {...other}
        >
            {value === index && (
                // 内容区域容器：负责滚动。强制常驻滚动条以防止部分页面内容高度变化时出现的宽度微小偏移
                <Box sx={{
                    flex: 1,
                    overflowY: disableScroll ? 'hidden' : 'scroll',
                    p: disableScroll ? 0 : 3,
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0
                }}>
                    {disableScroll ? (
                        // 权限管理等特殊页面自行管理布局和滚动，不套用统一的 motion 动画
                        children
                    ) : (
                        <motion.div
                            key={index}
                            variants={pageVariants}
                            initial="initial"
                            animate="animate"
                            transition={pageTransition}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                flex: 1,
                                minHeight: 0,
                            }}
                        >
                            {children}
                        </motion.div>
                    )}
                </Box>
            )}
        </div>
    );
}

const a11yProps = (index: number) => {
    return {
        id: `settings-tab-${index}`,
        'aria-controls': `settings-tabpanel-${index}`,
    };
}



const SettingsContent = ({ latestVersion, latestBuildDate, value, handleChange }: { latestVersion?: string, latestBuildDate?: string, value: number, handleChange: (_: SyntheticEvent, newValue: number) => void }) => {
    const { actions } = useSettingsContext();
    const { hasPermission } = useAuth();
    const { closePanel } = useLayoutDispatch();
    // 记录已访问过的标签页索引，用于实现按需挂载（懒加载效果）
    const [visitedTabs, setVisitedTabs] = useState<Set<number>>(new Set([value]));

    // 监听切换，记录新访问的标签页
    if (!visitedTabs.has(value)) {
        const newVisited = new Set(visitedTabs);
        newVisited.add(value);
        setVisitedTabs(newVisited);
    }

    const allTabs = [
        { label: '用户管理', permission: PERMISSIONS.SETTINGS_USER, Component: UserManagementTab, hasSearch: true },
        { label: '权限管理', permission: PERMISSIONS.SETTINGS_RBAC, Component: PermissionManagementTab, hasSearch: false },
        { label: '代码表维护', permission: PERMISSIONS.SETTINGS_SYSCODE, Component: SysCodeManagementTab, hasSearch: true },
        { label: '日志', permission: PERMISSIONS.SETTINGS_LOGS, Component: AuditLogTab, hasSearch: true },
        { label: '开发人员选项', permission: PERMISSIONS.SETTINGS_DEV, Component: DeveloperOptionsTab, hasSearch: false },
        { label: '版本变更', permission: PERMISSIONS.SETTINGS_VERSION, Component: VersionLogTab, hasSearch: true },
        { label: '关于', permission: PERMISSIONS.SETTINGS_ABOUT, Component: AboutTab, hasSearch: false },
    ];

    const visibleTabs = allTabs.filter(tab => !tab.permission || hasPermission(tab.permission));

    return (
        // PageLayout 设置为 flex column 且高度 100%，移除默认 padding 以便精确控制
        <PageLayout sx={{ display: 'flex', flexDirection: 'column', height: '100%', p: 0, overflow: 'hidden' }}>
            {/* 头部区域：固定不滚动 */}
            <Box sx={{ flexShrink: 0 }}>
                <PageHeader title="设置" actions={actions} sx={{ p: 3, pb: 0 }} />
                <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 3 }}>
                    <Tabs
                        value={value}
                        onChange={(_e, newValue) => {
                            if (!visibleTabs[newValue]?.hasSearch) {
                                closePanel();
                            }
                            handleChange(_e, newValue);
                        }}
                        aria-label="设置页面标签页"
                        sx={{
                            '& .MuiTab-root': {
                                minWidth: 'auto',
                                px: 3, // 调整 Tab 间距
                                mr: 2,
                            }
                        }}
                    >
                        {visibleTabs.map((tab, index) => (
                            <Tab key={tab.label} label={tab.label} {...a11yProps(index)} />
                        ))}
                    </Tabs>
                </Box>
            </Box>

            {/* 内容区域：占据剩余空间，内部滚动 */}
            <Box sx={{ flexGrow: 1, overflow: 'hidden', minHeight: 0 }}>
                {visibleTabs.map((tab, index) => {
                    const isVisited = visitedTabs.has(index);
                    const TabComponent = tab.Component;

                    return (
                        <CustomTabPanel
                            key={tab.label}
                            value={value}
                            index={index}
                            disableScroll={tab.label === '权限管理'}
                        >
                            {/* 只有访问过该标签页，才挂载组件（实现懒加载数据请求） */}
                            {isVisited ? (
                                <TabComponent latestVersion={tab.label === '关于' ? latestVersion : undefined} latestBuildDate={tab.label === '关于' ? latestBuildDate : undefined} />
                            ) : null}
                        </CustomTabPanel>
                    );
                })}
            </Box>
        </PageLayout>
    );
};

const Settings = (): JSX.Element => {
    const [value, setValue] = useState(0);
    const { data: versionLogs } = useQuery({
        queryKey: ['versionLogs', 'latest'],
        queryFn: () => versionLogApi.fetchPaginated({ page: 1, pageSize: 1 }),
        staleTime: Infinity,
    });

    const handleChange = (_: SyntheticEvent, newValue: number) => {
        setValue(newValue);
    };

    const latestVersion = versionLogs?.data?.[0]?.version;
    const latestBuildDate = versionLogs?.data?.[0]?.buildDate;

    return (
        <SettingsProvider>
            <SettingsContent latestVersion={latestVersion} latestBuildDate={latestBuildDate} value={value} handleChange={handleChange} />
        </SettingsProvider>
    );
};

export default Settings;
