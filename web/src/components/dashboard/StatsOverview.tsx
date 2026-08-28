import React, { type ReactNode, useRef, useEffect, useState, useCallback } from 'react';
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
    const cardRef = useRef<HTMLDivElement>(null);
    const [fontSize, setFontSize] = useState(16);

    const updateFontSize = useCallback(() => {
        if (!cardRef.current) return;
        const width = cardRef.current.offsetWidth;
        const size = Math.min(22, Math.max(12, Math.round(width * 0.1)));
        setFontSize(size);
    }, []);

    useEffect(() => {
        if (!cardRef.current) return;
        const observer = new ResizeObserver(updateFontSize);
        observer.observe(cardRef.current);
        updateFontSize();
        return () => observer.disconnect();
    }, [updateFontSize]);

    return (
        <Card
            ref={cardRef}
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
                fontSize: `${fontSize}px`,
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
                <CardContent sx={{ width: '100%', p: '1em !important', height: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', overflow: 'hidden', gap: '1em' }}>
                    <Stack spacing="0.15em" sx={{ minWidth: 0 }}>
                        <Typography color="text.secondary" sx={{ whiteSpace: 'nowrap', fontSize: '0.85em' }}>{title}</Typography>
                        <Typography component="div" sx={{ fontSize: '2em', fontWeight: 600, lineHeight: 1.1 }}>{value}</Typography>
                    </Stack>
                    <Box sx={{ fontSize: '2.5em', flexShrink: 0, lineHeight: 1, display: 'flex', alignItems: 'center' }}>{icon}</Box>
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
            icon: <DnsIcon color="primary" sx={{ fontSize: '1em' }} />,
            title: "服务器总数",
            value: stats?.serverCount.toString() || "0"
        },
        {
            key: 'changelog',
            onClick: () => onNavigate('/app/changelog'),
            icon: <UpdateIcon color="secondary" sx={{ fontSize: '1em' }} />,
            title: "本周更新",
            value: `${stats?.weeklyUpdates || 0}次`
        },
        {
            key: 'tickets',
            onClick: () => onNavigate('/app/tickets'),
            icon: <AssignmentTurnedInIcon color="error" sx={{ fontSize: '1em' }} />,
            title: "待处理工单",
            value: `${stats?.pendingTickets || 0}个`
        },
    ];

    return (
        <Box sx={{ height: '100%' }}>
            <Box sx={{ display: 'flex', flexWrap: 'nowrap', gap: 2, height: '100%' }}>
                {statCards.map(card => (
                    <Box key={card.key} sx={{ flex: '1 1 0', minWidth: 0, display: 'flex' }}>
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
