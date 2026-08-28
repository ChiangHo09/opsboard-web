import React, { type ReactNode } from 'react';
import { Card, CardContent, Box, Skeleton, Stack, Typography, ButtonBase } from '@mui/material';
import DnsIcon from '@mui/icons-material/Dns';
import UpdateIcon from '@mui/icons-material/Update';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import { type DashboardStats } from '@/api/dashboardApi';

interface StatCardProps {
    icon: ReactNode;
    title: string;
    value: string;
    loading?: boolean;
    onClick?: () => void;
}

const StatCard = React.memo(({ icon, title, value, loading, onClick }: StatCardProps) => {

    return (
        <Card
            component={onClick && !loading ? ButtonBase : 'div'}
            onClick={loading ? undefined : onClick}
            elevation={0}
            sx={{
                flex: 1,
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                textAlign: 'initial',
                borderRadius: '24px',
                '&:hover': {
                    bgcolor: onClick && !loading ? 'app.button.hover' : 'transparent',
                },
                bgcolor: onClick && !loading ? 'app.button.background' : 'transparent',
                color: onClick && !loading ? 'neutral.main' : 'inherit'
            }}
        >
            {loading ? (
                <Skeleton
                    variant="rounded"
                    width="100%"
                    height="100%"
                    sx={{
                        borderRadius: '24px',
                        bgcolor: 'grey.200',
                        transform: 'none',
                        flexGrow: 1
                    }}
                />
            ) : (
                <CardContent sx={{ width: '100%', p: '12px !important', height: '100%', display: 'flex' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%' }}>
                        {icon}
                        <Box sx={{ flexGrow: 1 }}>
                            <Stack spacing={0.5}>
                                <Typography variant="h6" component="div" sx={{ display: 'flex', alignItems: 'center', height: 32 }}>{value}</Typography>
                                <Typography color="text.secondary" sx={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', height: 20 }}>{title}</Typography>
                            </Stack>
                        </Box>
                    </Box>
                </CardContent>
            )}
        </Card>
    );
});

StatCard.displayName = 'StatCard';

interface StatsOverviewProps {
    stats: DashboardStats | null;
    loading: boolean;
    onNavigate: (path: string) => void;
}

/**
 * Dashboard 统计信息概览组件
 */
const StatsOverview = React.memo(({ stats, loading, onNavigate }: StatsOverviewProps) => {
    const statCards = [
        {
            key: 'servers',
            onClick: () => onNavigate('/app/servers'),
            icon: <DnsIcon color="primary" sx={{ fontSize: 40 }} />,
            title: "服务器总数",
            value: stats?.serverCount.toString() || "0"
        },
        {
            key: 'changelog',
            onClick: () => onNavigate('/app/changelog'),
            icon: <UpdateIcon color="secondary" sx={{ fontSize: 40 }} />,
            title: "本周更新",
            value: `${stats?.weeklyUpdates || 0}次`
        },
        {
            key: 'tickets',
            onClick: () => onNavigate('/app/tickets'),
            icon: <AssignmentTurnedInIcon color="error" sx={{ fontSize: 40 }} />,
            title: "待处理工单",
            value: `${stats?.pendingTickets || 0}个`
        },
    ];

    return (
        <Box sx={{ height: '100%' }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, height: '100%' }}>
                {statCards.map(card => (
                    <Box key={card.key} sx={{ flex: '1 1 160px', display: 'flex' }}>
                        <StatCard
                            onClick={card.onClick}
                            icon={card.icon}
                            title={card.title}
                            value={card.value}
                            loading={loading}
                        />
                    </Box>
                ))}
            </Box>
        </Box>
    );
});

StatsOverview.displayName = 'StatsOverview';

export default StatsOverview;
