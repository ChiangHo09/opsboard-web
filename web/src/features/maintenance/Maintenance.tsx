/**
 * @file Maintenance.tsx
 * @description 维护任务页面主组件。
 * @modification
 * - 移除未使用的变量和导入以通过 ESLint 检查。
 */
'use client';

import React, { useEffect, useCallback, useState, type JSX, type ComponentType } from 'react';
import { IconButton, Tooltip, Chip } from '@mui/material';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';

import { maintenanceApi, type MaintenanceTaskRow } from '@/api/maintenanceApi';
import { useNotification } from "@/contexts/NotificationContext";
import { handleAsyncError } from "@/utils/errorHandler";
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import BaseListPage from '@/components/ui/BaseListPage';
import JumpFilterBar from '@/components/ui/JumpFilterBar';
import { useAuth } from '@/hooks/useAuth';

import MaintenanceSearchForm, { type MaintenanceSearchValues } from './components/MaintenanceSearchForm';
import MaintenanceDetailContent, { type MaintenanceDetailContentProps } from './components/MaintenanceDetailContent';

/**
 * 表格列配置
 */
const columns: ColumnConfig<MaintenanceTaskRow>[] = [
    {
        id: 'regionName',
        label: '地区',
        sx: { width: '220px' },
        renderCell: (r: MaintenanceTaskRow) => <TooltipCell>{r.regionName || '-'}</TooltipCell>
    },
    {
        id: 'customerName',
        label: '客户名称',
        sx: { width: '250px' },
        renderCell: (r: MaintenanceTaskRow) => <TooltipCell>{r.customerName || '-'}</TooltipCell>
    },
    {
        id: 'target',
        label: '目标对象',
        sx: { width: '150px' },
        renderCell: (r: MaintenanceTaskRow) => <TooltipCell>{r.target?.Valid ? r.target.String : '无'}</TooltipCell>
    },
    {
        id: 'type',
        label: '类型',
        sx: { width: '100px' },
        renderCell: (r: MaintenanceTaskRow) => <Chip label={r.type} size="small" sx={{ '& .MuiChip-label': { mt: '-1px' } }} />
    },
    {
        id: 'status',
        label: '状态',
        sx: { width: '100px' },
        renderCell: (r: MaintenanceTaskRow) => {
            const colorMap: { [key in MaintenanceTaskRow['status']]: 'success' | 'warning' } = {
                '完成': 'success',
                '挂起': 'warning',
            };
            return <Chip label={r.status} size="small" color={colorMap[r.status]} sx={{ '& .MuiChip-label': { mt: '-1px' } }} />;
        }
    },
    {
        id: 'publicationTime',
        label: '发布时间',
        sx: { width: '100px' },
        renderCell: (r: MaintenanceTaskRow) => <TooltipCell>{new Date(r.publicationTime).toLocaleDateString()}</TooltipCell>
    },
    {
        id: 'completionTime',
        label: '完成时间',
        sx: { width: '100px' },
        renderCell: (r: MaintenanceTaskRow) => (
            <TooltipCell>
                {r.completionTime?.Valid ? new Date(r.completionTime.Time).toLocaleDateString() : '-'}
            </TooltipCell>
        )
    },
    { id: 'taskName', label: '详情', renderCell: (r: MaintenanceTaskRow) => <TooltipCell>{r.taskName}</TooltipCell> },
];

const MAINTENANCE_QUERY_KEY_BASE = ['maintenance'];

const initialSearchParams: MaintenanceSearchValues = {
    id: '',
    target: '',
    type: '',
    status: '',
    startTime: '',
    endTime: ''
};

const Maintenance = (): JSX.Element => {

    const showNotification = useNotification();
    const queryClient = useQueryClient();
    const urlSearchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const { hasPermission } = useAuth();

    // 专门用于处理从其他页面跳转过来的 ID 过滤或日期过滤
    const [jumpId, setJumpId] = useState<string>(urlSearchParams.get('jumpId') || '');
    const [dateFilter, setDateFilter] = useState<{ start: string; end: string }>({
        start: urlSearchParams.get('startTime') || '',
        end: urlSearchParams.get('endTime') || ''
    });

    // 初始化时检查 URL 参数
    useEffect(() => {
        const jId = urlSearchParams.get('jumpId');
        const sTime = urlSearchParams.get('startTime');
        const eTime = urlSearchParams.get('endTime');

        if (jId || sTime || eTime) {
            if (jId) setJumpId(jId);
            if (sTime || eTime) setDateFilter({ start: sTime || '', end: eTime || '' });

            const params = new URLSearchParams(urlSearchParams.toString());
            params.delete('jumpId');
            params.delete('startTime');
            params.delete('endTime');
            const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
            router.replace(newUrl, { scroll: false });
        }
    }, [urlSearchParams, pathname, router]);

    /**
     * 状态更新 Mutation
     */
    const updateStatusMutation = useMutation({
        mutationFn: async ({ id, status }: { id: string, status: '完成' | '挂起' }) => {
            if (status === '完成') {
                return maintenanceApi.markAsPending(id);
            }
            return maintenanceApi.markAsCompleted(id);
        },
        onSuccess: (_, variables) => {
            const actionText = variables.status === '完成' ? '取消完成' : '标记为完成';
            showNotification(`操作成功: ${actionText}`, 'success');
            queryClient.invalidateQueries({ queryKey: MAINTENANCE_QUERY_KEY_BASE }).catch(console.error);
        },
        onError: (err) => {
            handleAsyncError(err, showNotification);
        }
    });

    /**
     * 清除跳转过滤
     */
    const handleClearJumpFilter = useCallback(() => {
        setJumpId('');
        setDateFilter({ start: '', end: '' });
    }, []);

    // 自定义行操作
    const renderRowActions = (row: MaintenanceTaskRow, onDelete: (row: MaintenanceTaskRow) => void) => (
        <>
            {hasPermission('maintenance:complete') && (
                row.status === '完成' ? (
                    <Tooltip title="取消完成">
                        <IconButton size="small" aria-label="取消完成" color="warning" onClick={(e) => { e.stopPropagation(); updateStatusMutation.mutate({ id: row.id, status: row.status }); }}>
                            <CancelIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                ) : (
                    <Tooltip title="完成">
                        <IconButton size="small" aria-label="标记为完成" color="success" onClick={(e) => { e.stopPropagation(); updateStatusMutation.mutate({ id: row.id, status: row.status }); }}>
                            <CheckCircleIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )
            )}
            {hasPermission('maintenance:delete') && (
                <Tooltip title="删除">
                    <IconButton size="small" aria-label="删除" color="error" onClick={(e) => { e.stopPropagation(); onDelete(row); }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" /></svg>
                    </IconButton>
                </Tooltip>
            )}
        </>
    );

    return (
        <BaseListPage<MaintenanceTaskRow, MaintenanceDetailContentProps, MaintenanceSearchValues, 'taskId'>
            key={`${jumpId}-${dateFilter.start}-${dateFilter.end}`}
            filterBar={
                <JumpFilterBar
                    jumpId={jumpId}
                    dateFilter={dateFilter}
                    onClear={handleClearJumpFilter}
                />
            }
            title="维护任务"
            queryKeyBase={[...MAINTENANCE_QUERY_KEY_BASE, jumpId, dateFilter.start, dateFilter.end]}
            paramName="taskId"
            desktopColumns={columns}
            mobileColumns={columns}
            fetchData={(p, ps, params) => {
                const apiParams: Record<string, string> = {};
                Object.entries(params).forEach(([key, value]) => {
                    if (value !== null && value !== undefined && value !== '') {
                        apiParams[key] = String(value);
                    }
                });
                if (jumpId) apiParams.id = jumpId;
                if (dateFilter.start) apiParams.startTime = dateFilter.start;
                if (dateFilter.end) apiParams.endTime = dateFilter.end;
                return maintenanceApi.fetchAll(p, ps, apiParams);
            }}
            deleteItem={maintenanceApi.deleteById}
            exportData={maintenanceApi.export}
            SearchFormComponent={MaintenanceSearchForm}
            DetailContentComponent={MaintenanceDetailContent as unknown as ComponentType<MaintenanceDetailContentProps>}
            initialSearchParams={initialSearchParams}
            renderRowActions={renderRowActions}
            canAdd={hasPermission('maintenance:create')}
            canDelete={hasPermission('maintenance:delete')}
            canExport={hasPermission('maintenance:export')}
            canViewDetail={hasPermission('maintenance:view_detail')}
        />
    );
};

export default Maintenance;
