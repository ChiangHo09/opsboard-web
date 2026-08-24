/**
 * @file src/features/tickets/Tickets.tsx
 * @description 工单列表页面主组件。
 * @modification
 *   - [Refactor]: 使用 BaseListPage 重构，大幅简化代码。
 *   - [Feature]: 保留了特有的打印功能。
 */
'use client';

import { useCallback, useState, useEffect, type JSX, type ComponentType, useRef } from 'react';
import { Box, Chip, type Theme, IconButton, Tooltip } from '@mui/material';
import PrintIcon from '@mui/icons-material/Print';
import { useReactToPrint } from 'react-to-print';
import { ticketsApi, type TicketRow } from '@/api';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import BaseListPage from '@/components/ui/BaseListPage';
import { useAuth } from '@/hooks/useAuth';
import dynamic from 'next/dynamic';

const UpdateTicketPrint = dynamic(() => import('./components/templates/UpdateTicketTemplate'), { ssr: false });

// 引用特征模块内部组件
import TicketSearchForm, { type TicketSearchValues } from './components/TicketSearchForm';
import TicketDetailContent, { type TicketDetailContentProps } from './components/TicketDetailContent';
const BackupTicketPrint = dynamic(() => import('./components/templates/BackupTicketTemplate'), { ssr: false });
const InspectionTicketPrint = dynamic(() => import('./components/templates/InspectionTicketTemplate'), { ssr: false });

/**
 * 状态样式配置
 */
const statusConfig: Record<string, { label: string; sx: (theme: Theme) => object }> = {
    '完成': { label: '完成', sx: (theme: Theme) => ({ fontWeight: 700, backgroundColor: theme.palette.success.main, color: theme.palette.common.white, '& .MuiChip-label': { mt: '-1px' } }) },
    '挂起': { label: '挂起', sx: (theme: Theme) => ({ fontWeight: 700, backgroundColor: theme.palette.warning.main, color: theme.palette.common.white, '& .MuiChip-label': { mt: '-1px' } }) },
    'default': { label: '未知', sx: () => ({ fontWeight: 700, '& .MuiChip-label': { mt: '-1px' } }) },
};

/**
 * 桌面端表格列配置
 */
const desktopColumns: ColumnConfig<TicketRow>[] = [
    { id: 'customerName', label: '客户名称', sx: { width: '250px' }, renderCell: (row: TicketRow) => <TooltipCell>{row.customerName}</TooltipCell> },
    { id: 'ticketType', label: '工单类型', sx: { width: '100px' }, renderCell: (row: TicketRow) => <Chip label={row.ticketType} size="small" sx={{ '& .MuiChip-label': { mt: '-1px' } }} /> },
    { id: 'status', label: '状态', sx: { width: '90px' }, renderCell: (row: TicketRow) => { const currentStatus = statusConfig[row.status] || statusConfig.default; return <Chip label={currentStatus.label} size="small" sx={currentStatus.sx} />; } },
    { id: 'operationType', label: '操作类别', sx: { width: '120px' }, renderCell: (row: TicketRow) => <TooltipCell>{row.ticketType?.trim() === '更新' ? (row.operationTypeName || row.operationType) : row.operationType}</TooltipCell> },
    { id: 'operationContent', label: '操作内容', renderCell: (row: TicketRow) => <TooltipCell isHtml={true}>{row.operationContent}</TooltipCell> },
    {
        id: 'publicationTime',
        label: '发布时间',
        sx: { width: '150px' },
        renderCell: (row: TicketRow) => <TooltipCell>{new Date(row.publicationTime).toLocaleDateString()}</TooltipCell>
    },
    {
        id: 'completionTime',
        label: '完成时间',
        sx: { width: '150px' },
        renderCell: (row: TicketRow) => (
            <TooltipCell>
                {row.completionTime?.Valid ? new Date(row.completionTime.Time).toLocaleDateString() : '-'}
            </TooltipCell>
        )
    },
];

/**
 * 移动端表格列配置
 */
const mobileColumns: ColumnConfig<TicketRow>[] = [
    { id: 'customerName', label: '客户名称', sx: { width: '25%' }, renderCell: (row: TicketRow) => <TooltipCell>{row.customerName}</TooltipCell> },
    { id: 'ticketType', label: '类型', sx: { width: '25%' }, renderCell: (row: TicketRow) => <Chip label={row.ticketType} size="small" sx={{ '& .MuiChip-label': { mt: '-1px' } }} /> },
    { id: 'status', label: '状态', sx: { width: '25%' }, renderCell: (row: TicketRow) => { const currentStatus = statusConfig[row.status] || statusConfig.default; return <Chip label={currentStatus.label} size="small" sx={currentStatus.sx} />; } },
    { id: 'operationType', label: '操作类别', sx: { width: '25%' }, renderCell: (row: TicketRow) => <TooltipCell>{row.ticketType?.trim() === '更新' ? (row.operationTypeName || row.operationType) : row.operationType}</TooltipCell> },
];

const TICKETS_QUERY_KEY_BASE = ['tickets'];

const initialSearchParams: TicketSearchValues = {
    customerName: '',
    ticketType: '',
    status: '',
    startTime: '',
    endTime: '',
};

const Tickets = (): JSX.Element => {
    const { hasPermission } = useAuth();

    // 打印相关
    const printComponentRef = useRef<HTMLDivElement>(null);
    const [printData, setPrintData] = useState<TicketRow | null>(null);

    const handlePrintTrigger = useReactToPrint({
        contentRef: printComponentRef,
        documentTitle: `工单_${printData?.id}`,
        onAfterPrint: () => setPrintData(null),
    });

    const handlePrintClick = useCallback(async (row: TicketRow) => {
        try {
            // 列表数据缺少下钻的 servers/targets 信息，这里必须拉取单条详情
            const detailData = await ticketsApi.fetchById(row.id);
            setPrintData(detailData);
        } catch (e) {
            console.error('获取打印详情失败:', e);
            setPrintData(row);
        }
    }, []);

    useEffect(() => {
        if (printData && handlePrintTrigger) {
            handlePrintTrigger();
        }
    }, [printData, handlePrintTrigger]);

    // 自定义行操作
    const renderRowActions = (row: TicketRow) => (
        <Tooltip title="打印工单">
            <IconButton size="small" aria-label="打印工单" onClick={(e) => { e.stopPropagation(); void handlePrintClick(row); }}>
                <PrintIcon fontSize="small" />
            </IconButton>
        </Tooltip>
    );

    return (
        <>
            {/* 顶层放置隐藏的打印容器 - 彻底隔离布局干扰 */}
            <Box sx={{ position: 'absolute', top: '-9999px', left: '-9999px', zIndex: -1, opacity: 0, pointerEvents: 'none' }}>
                <div ref={printComponentRef} style={{ width: '100%', overflow: 'visible' }}>
                    {printData && printData.ticketType?.trim() === '更新' && (
                        <UpdateTicketPrint
                            data={{
                                projectName: printData.projectName || '',
                                customerName: printData.customerName,
                                publicationTime: new Date(printData.publicationTime).toLocaleDateString(),
                                operationContent: printData.operationContent
                            }}
                        />
                    )}
                    {printData && printData.ticketType?.trim() === '备份' && (
                        <BackupTicketPrint
                            data={{
                                projectName: printData.projectName || '',
                                customerName: printData.customerName,
                                backupStartDate: printData.backupStartDate,
                                backupEndDate: printData.backupEndDate,
                                backupPath: printData.backupPath,
                                publicationTime: printData.publicationTime
                            }}
                        />
                    )}
                    {printData && printData.ticketType?.trim() === '巡检' && (
                        <InspectionTicketPrint
                            data={{
                                projectName: printData.projectName || '',
                                customerName: printData.customerName,
                                regionName: printData.regionName,
                                publicationTime: printData.publicationTime,
                                maintenanceTargets: printData.maintenanceTargets,
                                operationContent: printData.operationContent
                            }}
                        />
                    )}
                    {printData &&
                        printData.ticketType?.trim() !== '更新' &&
                        printData.ticketType?.trim() !== '备份' &&
                        printData.ticketType?.trim() !== '巡检' && (
                            <div style={{ padding: '40px', fontFamily: 'var(--font-noto-sans-sc), sans-serif' }}>
                                <h1>工单详情</h1>
                                <p>类型: {printData.ticketType}</p>
                                <p>暂无专用打印模板</p>
                            </div>
                        )}
                </div>
            </Box>

            <BaseListPage<TicketRow, TicketDetailContentProps, TicketSearchValues, 'ticketId'>
                title="工单打印"
                queryKeyBase={TICKETS_QUERY_KEY_BASE}
                paramName="ticketId"
                desktopColumns={desktopColumns}
                mobileColumns={mobileColumns}
                fetchData={(p, ps, params) => {
                    const apiParams: Record<string, string> = {};
                    Object.entries(params).forEach(([key, value]) => {
                        if (value !== null && typeof value === 'string') {
                            apiParams[key] = value;
                        }
                    });
                    return ticketsApi.fetchAll(p, ps, apiParams);
                }}
                // 工单暂时不支持删除和导出，也不支持新增
                canAdd={false}
                canDelete={false}
                canExport={false}
                canViewDetail={hasPermission('ticket:view_detail')}
                SearchFormComponent={TicketSearchForm}
                DetailContentComponent={TicketDetailContent as unknown as ComponentType<TicketDetailContentProps>}
                initialSearchParams={initialSearchParams}
                renderRowActions={renderRowActions}
            />
        </>
    );
};

export default Tickets;
