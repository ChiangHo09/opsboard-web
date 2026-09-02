/**
 * @file MaintenanceCalendar.tsx
 * @description 运维日历组件，用于在直观展示维护任务排期。
 * @modification
 * - 移除未使用的导入并修复 useMemo 的依赖问题以通过 ESLint 检查。
 * - [Refactor]: 布局改为弹性 CSS Grid（auto 表头 + 6 行 minmax(48px, 1fr)），
 *   去除固定 72px 格子高度，使日历随可用高度伸缩，适配各种分辨率一屏完整显示。
 * - [Optimize]: 日期数字字号改为 clamp() 随视口宽度自适应。
 */
'use client';

import React, { useState } from 'react';
import {
    Box,
    Typography,
    Paper,
    IconButton,
    Tooltip,
    alpha,
    Skeleton,
    useTheme,
    Button,
    Stack,
    ButtonBase
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import { maintenanceApi } from '@/api/maintenanceApi';
import { changelogsApi } from '@/api/changelogApi';
import RestorePageIcon from '@mui/icons-material/RestorePage';
import PlaylistAddCheckCircleIcon from '@mui/icons-material/PlaylistAddCheckCircle';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';

// 弹性日历网格：7 列，表头一行 + 固定 6 周行；行高随可用高度伸缩，48px 为可用性下限
const calendarGridSx = {
    flex: 1,
    minHeight: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gridTemplateRows: 'auto repeat(6, minmax(48px, 1fr))',
    gap: 1
} as const;

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

export const MaintenanceCalendar = React.memo(() => {
    const theme = useTheme();
    const router = useRouter();
    const [currentMonth, setCurrentMonth] = useState(dayjs());
    const [pickerOpen, setPickerOpen] = useState(false);

    // 计算当月起止时间
    const startTime = currentMonth.startOf('month').format('YYYY-MM-DD');
    const endTime = currentMonth.endOf('month').format('YYYY-MM-DD');
    const monthKey = currentMonth.format('YYYY-MM');

    // 1. 使用 useQuery 获取数据，开启缓存，实现日历翻页秒开
    const { data: monthData, isFetching: loading } = useQuery({
        queryKey: ['dashboard_calendar_v2', monthKey],
        queryFn: async () => {
            const [tasksRes, logsRes] = await Promise.all([
                maintenanceApi.fetchAll(1, 1000, { startTime, endTime }),
                changelogsApi.fetchAll(1, 1000, { startTime, endTime })
            ]);
            return {
                tasks: tasksRes.data || [],
                logs: logsRes.data || []
            };
        },
        staleTime: 5 * 60 * 1000, // 缓存 5 分钟
    });

    const daysInMonth = currentMonth.daysInMonth();
    const firstDayOfMonth = currentMonth.startOf('month').day();
    const prevMonthDays = Array.from({ length: firstDayOfMonth }, (_, i) => i);
    const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const totalViewCells = firstDayOfMonth + daysInMonth;
    // [Robustness/UI]: 强制日历固定为 42 格 (7天 * 6周)，防止跨月切换时高度在 5 行与 6 行之间闪跳
    const nextMonthDaysCount = 42 - totalViewCells;
    const nextMonthDays = Array.from({ length: nextMonthDaysCount }, (_, i) => i);

    const handlePrevMonth = () => setCurrentMonth(currentMonth.subtract(1, 'month'));
    const handleNextMonth = () => setCurrentMonth(currentMonth.add(1, 'month'));

    const groupedData = React.useMemo(() => {
        const tasksMap = new Map<string, number>();
        const logsMap = new Map<string, number>();

        (monthData?.tasks || []).forEach(t => {
            const date = t.publicationTime.substring(0, 10);
            tasksMap.set(date, (tasksMap.get(date) || 0) + 1);
        });

        (monthData?.logs || []).forEach(l => {
            const date = l.updateTime.substring(0, 10);
            logsMap.set(date, (logsMap.get(date) || 0) + 1);
        });

        return { tasksMap, logsMap };
    }, [monthData]);

    const getDayData = (day: number) => {
        const dateStr = currentMonth.date(day).format('YYYY-MM-DD');
        return {
            taskCount: groupedData.tasksMap.get(dateStr) || 0,
            logCount: groupedData.logsMap.get(dateStr) || 0
        };
    };

    const handleJump = (type: 'changelog' | 'maintenance', dateStr: string) => {
        const path = type === 'changelog' ? '/app/changelog' : '/app/maintenance';
        router.push(`${path}?startTime=${dateStr}&endTime=${dateStr}`);
    };

    return (
        <Paper sx={{ p: 0, height: '100%', borderRadius: '24px', bgcolor: 'transparent', display: 'flex', flexDirection: 'column' }} elevation={0}>
            <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', mb: { xs: 2, md: 3 }, flexShrink: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <Box sx={{ position: 'relative' }}>
                            <Button
                                variant="contained"
                                onClick={() => setPickerOpen(true)}
                                sx={{
                                    height: 32,
                                    borderRadius: '12px',
                                    px: 2,
                                    textTransform: 'none',
                                    fontWeight: 'bold',
                                    fontSize: '1rem',
                                    bgcolor: 'app.button.background',
                                    color: 'neutral.main',
                                    boxShadow: 0,
                                    minWidth: 120,
                                    whiteSpace: 'nowrap',
                                    '&:hover': {
                                        bgcolor: 'app.button.hover',
                                        boxShadow: 0,
                                        color: 'neutral.main'
                                    }
                                }}
                            >
                                {currentMonth.format('YYYY年 MM月')}
                            </Button>
                            <DatePicker
                                views={['year', 'month']}
                                value={currentMonth}
                                open={pickerOpen}
                                onOpen={() => setPickerOpen(true)}
                                onClose={() => setPickerOpen(false)}
                                onChange={(newValue) => {
                                    // 注意：views 含 year + month 时，选中年份也会触发一次 onChange（仅切换到月份视图），
                                    // 此时不能关闭弹窗，否则用户永远选不到月份；关闭动作交给选完月份后的 onAccept。
                                    if (newValue) {
                                        setCurrentMonth(newValue);
                                    }
                                }}
                                onAccept={() => setPickerOpen(false)}
                                slotProps={{
                                    textField: {
                                        sx: {
                                            position: 'absolute',
                                            top: 0,
                                            left: 0,
                                            width: '100%',
                                            height: '100%',
                                            opacity: 0,
                                            pointerEvents: 'none' // 现在由上层的 Button 处理点击，底层设为 none 避免冲突
                                        }
                                    }
                                }}
                            />
                        </Box>
                    </LocalizationProvider>

                    <Button
                        size="small"
                        variant="contained"
                        startIcon={<CalendarTodayIcon sx={{ fontSize: '16px !important' }} />}
                        onClick={() => setCurrentMonth(dayjs())}
                        sx={{
                            height: 32,
                            borderRadius: '12px',
                            px: 1.5,
                            textTransform: 'none',
                            fontWeight: 600,
                            bgcolor: 'app.button.background',
                            color: 'neutral.main',
                            boxShadow: 0,
                            '&:hover': {
                                bgcolor: 'app.button.hover',
                                boxShadow: 0
                            }
                        }}
                    >
                        <Box component="span" sx={{ mt: '1px' }}>
                            今天
                        </Box>
                    </Button>

                    <Box sx={{ display: 'flex', alignItems: 'center', ml: 1, gap: 0.5 }}>
                        <IconButton
                            size="small"
                            onClick={handlePrevMonth}
                            sx={{
                                height: 32,
                                width: 32,
                                borderRadius: '12px',
                                bgcolor: 'app.button.background',
                                color: 'neutral.main',
                                '&:hover': {
                                    bgcolor: 'app.button.hover'
                                }
                            }}
                        >
                            <ChevronLeftIcon sx={{ transform: 'translateX(-1px)' }} />
                        </IconButton>
                        <IconButton
                            size="small"
                            onClick={handleNextMonth}
                            sx={{
                                height: 32,
                                width: 32,
                                borderRadius: '12px',
                                bgcolor: 'app.button.background',
                                color: 'neutral.main',
                                '&:hover': {
                                    bgcolor: 'app.button.hover'
                                }
                            }}
                        >
                            <ChevronRightIcon sx={{ transform: 'translateX(1px)' }} />
                        </IconButton>
                    </Box>
                </Stack>
            </Box>

            {loading ? (
                <Box sx={calendarGridSx}>
                    {/* 模拟表头 */}
                    {WEEKDAY_LABELS.map(day => (
                        <Box key={day} sx={{ textAlign: 'center', pb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary">{day}</Typography>
                        </Box>
                    ))}
                    {/* 模拟 42 个单元格（随行高自动拉伸） */}
                    {[...Array(42)].map((_, i) => (
                        <Skeleton
                            key={i}
                            variant="rounded"
                            sx={{
                                borderRadius: '12px',
                                bgcolor: 'grey.200',
                                transform: 'none',
                                height: '100%',
                                minHeight: 48
                            }}
                        />
                    ))}
                </Box>
            ) : (
                <Box sx={calendarGridSx}>
                    {WEEKDAY_LABELS.map(day => (
                        <Box key={day} sx={{ textAlign: 'center', pb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary">{day}</Typography>
                        </Box>
                    ))}
                    {prevMonthDays.map(i => (
                        <Box key={`prev-${i}`} sx={{ bgcolor: alpha(theme.palette.primary.main, 0.05), borderRadius: '12px', minHeight: 0 }} />
                    ))}
                    {monthDays.map(day => {
                        const { taskCount, logCount } = getDayData(day);
                        const isToday = currentMonth.date(day).isSame(dayjs(), 'day');
                        const dateStr = currentMonth.date(day).format('YYYY-MM-DD');
                        const hasRecords = logCount > 0 || taskCount > 0;

                        return (
                            <Box
                                key={day}
                                sx={{
                                    minHeight: 0,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    borderRadius: '12px',
                                    position: 'relative',
                                    overflow: 'hidden',
                                    bgcolor: isToday ? alpha(theme.palette.primary.main, 0.15) : alpha(theme.palette.primary.main, 0.05),
                                    border: isToday ? `1px solid ${alpha(theme.palette.primary.main, 0.3)}` : '1px solid transparent',
                                    '&:hover': {
                                        bgcolor: alpha(theme.palette.primary.main, isToday ? 0.2 : 0.08)
                                    }
                                }}
                            >
                                {/* 上方 2/3: 日期文字 */}
                                <Box sx={{
                                    flex: 2,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    pt: hasRecords ? 1.5 : 0 // 如果有任务，将日期文字下移一点，优化视觉重心
                                }}>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            fontSize: 'clamp(0.85rem, 1.2vw, 1.25rem)',
                                            fontWeight: isToday ? 'bold' : 'normal',
                                            color: isToday ? 'primary.main' : 'text.primary',
                                            lineHeight: 1
                                        }}
                                    >
                                        {day}
                                    </Typography>
                                </Box>

                                {/* 下方 1/3: 任务跳转区域 */}
                                {hasRecords && (
                                    <Box sx={{ flex: 1, display: 'flex', minHeight: 0, borderTop: `1px solid ${alpha(theme.palette.divider, 0.1)}` }}>
                                        {logCount > 0 && (
                                            <Tooltip title={`更新记录: ${logCount}条`}>
                                                <ButtonBase
                                                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleJump('changelog', dateStr); }}
                                                    sx={{
                                                        flex: 1,
                                                        height: '100%',
                                                        bgcolor: alpha(theme.palette.primary.main, 0.1),
                                                        color: theme.palette.primary.main,
                                                        transition: 'all 0.2s',
                                                        '&:hover': {
                                                            bgcolor: alpha(theme.palette.primary.main, 0.2)
                                                        }
                                                    }}
                                                >
                                                    <RestorePageIcon sx={{ fontSize: 16 }} />
                                                </ButtonBase>
                                            </Tooltip>
                                        )}
                                        {taskCount > 0 && (
                                            <Tooltip title={`运维任务: ${taskCount}条`}>
                                                <ButtonBase
                                                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleJump('maintenance', dateStr); }}
                                                    sx={{
                                                        flex: 1,
                                                        height: '100%',
                                                        bgcolor: alpha(theme.palette.secondary.main, 0.1),
                                                        color: theme.palette.secondary.main,
                                                        transition: 'all 0.2s',
                                                        '&:hover': {
                                                            bgcolor: alpha(theme.palette.secondary.main, 0.2)
                                                        }
                                                    }}
                                                >
                                                    <PlaylistAddCheckCircleIcon sx={{ fontSize: 16 }} />
                                                </ButtonBase>
                                            </Tooltip>
                                        )}
                                    </Box>
                                )}
                            </Box>
                        );
                    })}
                    {nextMonthDays.map(i => (
                        <Box key={`next-${i}`} sx={{ bgcolor: alpha(theme.palette.primary.main, 0.05), borderRadius: '12px', minHeight: 0 }} />
                    ))}
                </Box>
            )}
        </Paper>
    );
});

MaintenanceCalendar.displayName = 'MaintenanceCalendar';
