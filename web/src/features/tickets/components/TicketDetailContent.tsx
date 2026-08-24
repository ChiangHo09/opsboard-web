/**
 * @file src/features/tickets/components/TicketDetailContent.tsx
 * @description 工单详情内容展示组件。
 * @modification
 *   - [修复]: 彻底修复打印功能。移除隐藏容器，改用 react-to-print 的 content 属性直接传递函数，并确保 ref 绑定正确。
 *   - [优化]: 优化富文本内容展示区域，添加最大高度和滚动条，确保长内容可完整查看。
 *   - [优化]: 移除操作内容区域的背景色和边框，使其与详情页整体风格保持一致。
 *   - [布局]: 重构详情内容框布局，采用 Flex 布局并调整边距，使操作内容的下边距与内容框的上边距（my: 2）保持一致。
 */
'use client';

import { Box, Typography, Stack, alpha, useTheme, Chip, Alert } from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import type { JSX } from 'react';
import React, { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import PrintIcon from '@mui/icons-material/Print';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ticketsApi, type TicketDetail } from '@/api/ticketsApi';
import DetailLoading from '@/components/ui/DetailLoading';
/* TooltipCell removed as unused */
import dynamic from 'next/dynamic';

const UpdateTicketPrint = dynamic(() => import('./templates/UpdateTicketTemplate'), { ssr: false });
const BackupTicketPrint = dynamic(() => import('./templates/BackupTicketTemplate'), { ssr: false });
const InspectionTicketPrint = dynamic(() => import('./templates/InspectionTicketTemplate'), { ssr: false });
import ChangelogDetailContent from '@/features/changelog/components/ChangelogDetailContent';
import MaintenanceDetailContent from '@/features/maintenance/components/MaintenanceDetailContent';

/**
 * 组件属性接口定义
 */
export interface TicketDetailContentProps {
    ticketId: string;
}

/**
 * TicketDetailContent 组件
 */
const TicketDetailContent = ({ ticketId }: TicketDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const router = useRouter();
    const printComponentRef = useRef<HTMLDivElement>(null);

    const { data, isLoading, isError, error } = useQuery<TicketDetail, Error>({
        queryKey: ['ticket', ticketId],
        queryFn: () => ticketsApi.fetchById(ticketId),
        enabled: !!ticketId,
    });

    React.useEffect(() => {
        if (data) {
            console.log('[TicketDetailContent] API Data Loaded:', data);
            console.log('[TicketDetailContent] MaintenanceTargets:', data.maintenanceTargets);
        }
    }, [data]);

    // [修复]: 优化打印触发逻辑适配 v3 API
    const handlePrint = useReactToPrint({
        contentRef: printComponentRef,
        documentTitle: `工单_${data?.id || ticketId}`,
    });

    const handleJumpToSource = () => {
        if (!data) return;
        if (data.id.startsWith('C')) {
            const originalId = data.id.substring(1);
            const searchParams = new URLSearchParams();
            searchParams.set('jumpId', originalId);
            router.push(`/app/changelog?${searchParams.toString()}`);
        } else if (data.id.startsWith('M')) {
            const originalId = data.id.substring(1);
            const searchParams = new URLSearchParams();
            searchParams.set('jumpId', originalId);
            router.push(`/app/maintenance?${searchParams.toString()}`);
        }
    };

    // 归一化类型判断，保持与系统其他模板一致的风格
    const currentType = data?.ticketType?.trim() || '';
    const id = data?.id || '';

    if (isLoading) return <DetailLoading />;
    if (isError) return <Box sx={{ p: 3, height: '100%' }}><Alert severity="error">加载失败: {error.message}</Alert></Box>;
    if (!data) return <Box sx={{ p: 3, height: '100%' }}><Alert severity="info">未找到数据。</Alert></Box>;

    const originalId = id.length > 1 ? id.substring(1) : '';

    return (
        <>
            {/* 顶层放置隐藏的打印容器 - 彻底隔离布局干扰 */}
            <Box sx={{
                position: 'absolute',
                top: '-9999px',
                left: '-9999px',
                zIndex: -1,
                opacity: 0,
                pointerEvents: 'none',
            }}>
                <div ref={printComponentRef} style={{ width: '100%', overflow: 'visible' }}>
                    {/* 更新工单打印模板 */}
                    {currentType === '更新' && (
                        <UpdateTicketPrint
                            data={{
                                projectName: data.projectName || '',
                                customerName: data.customerName,
                                publicationTime: new Date(data.publicationTime).toLocaleDateString(),
                                operationContent: data.operationContent
                            }}
                        />
                    )}

                    {/* 备份工单打印模板 */}
                    {currentType === '备份' && (
                        <BackupTicketPrint
                            data={{
                                projectName: data.projectName || '',
                                customerName: data.customerName,
                                backupStartDate: data.backupStartDate,
                                backupEndDate: data.backupEndDate,
                                backupPath: data.backupPath,
                                publicationTime: data.publicationTime
                            }}
                        />
                    )}

                    {/* 巡检工单打印模板 (新实现) */}
                    {currentType === '巡检' && (
                        <InspectionTicketPrint
                            data={{
                                projectName: data.projectName || '',
                                customerName: data.customerName,
                                regionName: data.regionName,
                                publicationTime: data.publicationTime,
                                maintenanceTargets: data.maintenanceTargets,
                                operationContent: data.operationContent
                            }}
                        />
                    )}

                    {/* 无模板兜底提示 */}
                    {currentType !== '更新' && currentType !== '备份' && currentType !== '巡检' && (
                        <div style={{ padding: '60px', textAlign: 'center', backgroundColor: '#f9f9f9', border: '1px solid #ddd' }}>
                            <h2 style={{ color: '#555' }}>工单详情 (未匹配模板)</h2>
                            <p style={{ color: '#777' }}>工单ID: {id}</p>
                            <p style={{ color: '#777' }}>任务类型: {currentType}</p>
                            <div style={{ marginTop: '20px', color: '#999', fontSize: '13px' }}>
                                请确认工单类型是否属于：“更新”、“备份”或“巡检”
                            </div>
                        </div>
                    )}
                </div>
            </Box>

            <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100% ' }}>
                {/* 标题区域 */}
                <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                    <Typography variant="h5" sx={{ fontWeight: 500 }}>工单详情</Typography>
                    <Chip label={data.ticketType} size="small" color="primary" variant="outlined" sx={{ fontWeight: 500, '& .MuiChip-label': { mt: '2px' } }} />
                    <Chip label={data.status} size="small" color={data.status === '完成' ? 'success' : 'warning'} sx={{ fontWeight: 500, '& .MuiChip-label': { mt: '2px' } }} />
                </Stack>

                {/* 详情内容主框 */}
                <Box sx={{
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden', // 关键：由内部模块自己处理滚动
                    border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                    borderRadius: '16px',
                    my: 2,
                }}>
                    {id.startsWith('C') ? (
                        <ChangelogDetailContent logId={originalId} embedMode={true} />
                    ) : id.startsWith('M') ? (
                        <MaintenanceDetailContent taskId={originalId} embedMode={true} />
                    ) : (
                        <Box sx={{ p: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                            <Typography color="text.secondary">未识别的工单类型，无法加载详情组件</Typography>
                        </Box>
                    )}
                </Box>

                {/* 底部操作按钮 */}
                <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 4, flexShrink: 0 }}>
                    <CommonButton variant="secondary" label="跳转到源" onClick={handleJumpToSource} />
                    <CommonButton label="打印" onClick={handlePrint} icon={<PrintIcon />} />
                </Stack>
            </Box>
        </>
    );
};

export default TicketDetailContent;
