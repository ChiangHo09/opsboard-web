import React from 'react';
import { Box, Card, Chip, List, ListItem, ListItemButton, ListItemText, Typography, Skeleton } from '@mui/material';
import TooltipCell from '@/components/ui/TooltipCell';
import { type DashboardStats } from '@/api/dashboardApi';

interface RecentActivitiesProps {
    stats: DashboardStats | null;
    loading: boolean;
    onNavigate: (path: string) => void;
}

/**
 * Dashboard 最近操作记录组件
 */
const RecentActivities = React.memo(({ stats, loading, onNavigate }: RecentActivitiesProps) => {
    return (
        <Box>
            <Card elevation={0} sx={{ borderRadius: '24px', overflow: 'hidden', bgcolor: 'transparent' }}>
                <List sx={{ padding: 0 }}>
                    {loading && !stats ? (
                        [...Array(20)].map((_, i) => (
                            <ListItem key={i} disablePadding sx={{ mb: 1 }}>
                                <ListItemButton sx={{ borderRadius: '24px', cursor: 'default' }}>
                                    <ListItemText
                                        primary={
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                                <Typography component="span" variant="body1">
                                                    <Skeleton width={110} height={24} sx={{ transform: 'none' }} />
                                                </Typography>
                                                <Typography component="span" variant="caption" color="text.secondary">
                                                    <Skeleton width={130} height={16} sx={{ transform: 'none' }} />
                                                </Typography>
                                            </Box>
                                        }
                                        secondary={
                                            <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mt: '2px', height: 20 }}>
                                                <Skeleton width="85%" height={16} sx={{ transform: 'none' }} />
                                            </Typography>
                                        }
                                        secondaryTypographyProps={{
                                            component: 'div'
                                        }}
                                    />
                                </ListItemButton>
                            </ListItem>
                        ))
                    ) : (
                        stats?.recentActivities.map((activity) => {
                            const handleActivityClick = () => {
                                const id = activity.id;
                                if (id.startsWith('M')) {
                                    // 维护任务 (Maintenance)
                                    const realId = id.substring(1);
                                    onNavigate(`/app/maintenance?jumpId=${realId}`);
                                } else if (id.startsWith('C')) {
                                    // 更新日志 (Changelog - 带前缀)
                                    const realId = id.substring(1);
                                    onNavigate(`/app/changelog?jumpId=${realId}`);
                                } else {
                                    // 历史数据回退 (Changelog - 纯数字 ID)
                                    onNavigate(`/app/changelog?jumpId=${id}`);
                                }
                            };

                            return (
                                <ListItem key={activity.id} disablePadding sx={{ mb: 1 }}>
                                    <ListItemButton
                                        onClick={handleActivityClick}
                                        sx={{
                                            borderRadius: '24px',
                                            '&:hover': {
                                                bgcolor: 'app.button.hover'
                                            },
                                            '& .MuiTouchRipple-child': {
                                                backgroundColor: 'app.button.background'
                                            }
                                        }}
                                    >
                                        <ListItemText
                                            primary={
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <Typography component="span" variant="body1">{activity.customerName}</Typography>
                                                <Chip
                                                    label={(() => {
                                                        const d = new Date(activity.updateTime);
                                                        const mm = String(d.getMonth() + 1).padStart(2, '0');
                                                        const dd = String(d.getDate()).padStart(2, '0');
                                                        return `${d.getFullYear()}/${mm}/${dd}`;
                                                    })()}
                                                    size="small"
                                                    color={activity.status === '完成' ? 'success' : 'warning'}
                                                    sx={{
                                                        height: 20,
                                                        bgcolor: activity.status ? undefined : 'action.disabledBackground',
                                                        color: activity.status ? undefined : 'text.secondary',
                                                        '& .MuiChip-label': { px: 1, fontFamily: "'Roboto Mono', monospace", fontSize: '0.75rem', lineHeight: 1, fontWeight: 400, transform: 'translateY(-1px)' }
                                                    }}
                                                />
                                                </Box>
                                            }
                                            secondary={
                                                <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mt: '2px', height: 20 }}>
                                                    <TooltipCell isHtml={true}>
                                                        {activity.updateContent}
                                                    </TooltipCell>
                                                </Typography>
                                            }
                                            secondaryTypographyProps={{
                                                component: 'div',
                                                noWrap: true,
                                                textOverflow: 'ellipsis'
                                            }}
                                        />
                                    </ListItemButton>
                                </ListItem>
                            );
                        })
                    )}
                    {!loading && (!stats?.recentActivities || stats.recentActivities.length === 0) && (
                        <Box sx={{ p: 2, textAlign: 'center' }}>
                            <Typography color="text.secondary">暂无最近操作</Typography>
                        </Box>
                    )}
                </List>
            </Card>
        </Box>
    );
});

RecentActivities.displayName = 'RecentActivities';

export default RecentActivities;
