/**
 * @file Changelog.tsx
 * @description 更新日志页面主组件。
 * @modification
 * - 移除未使用的变量和导入以通过 ESLint 检查。
 */
'use client';

import React, { useCallback, useState, type JSX, type ComponentType, useEffect } from 'react';
import { IconButton, Tooltip, Chip } from '@mui/material';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';

import { changelogsApi, type ChangelogRow } from '@/api';
import { handleAsyncError } from '@/utils/errorHandler';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import { useNotification } from "@/contexts/NotificationContext";
import BaseListPage from '@/components/ui/BaseListPage';
import JumpFilterBar from '@/components/ui/JumpFilterBar';
import { useAuth } from '@/hooks/useAuth';

// 引用特征模块内部组件
import ChangelogSearchForm, { type ChangelogSearchValues } from './components/ChangelogSearchForm';
import ChangelogDetailContent, { type ChangelogDetailContentProps } from './components/ChangelogDetailContent';

/**
 * 桌面端表格列配置
 */
const desktopColumns: ColumnConfig<ChangelogRow>[] = [
    { id: 'customerName', label: '客户名称', sx: { width: '250px' }, renderCell: (r: ChangelogRow) => <TooltipCell>{r.customerName}</TooltipCell> },
    { id: 'updateType', label: '更新类型', sx: { width: '120px' }, renderCell: (r: ChangelogRow) => <TooltipCell>{r.updateTypeName || r.updateType}</TooltipCell> },
    { id: 'status', label: '状态', sx: { width: '90px' }, renderCell: (r: ChangelogRow) => <Chip label={r.status || '未知'} size="small" color={r.status === '完成' ? 'success' : 'warning'} sx={{ '& .MuiChip-label': { transform: 'translateY(-1px)' } }} /> },
    {
        id: 'updateTime',
        label: '发布时间',
        sx: { width: '120px' },
        renderCell: (r: ChangelogRow) => <TooltipCell>{new Date(r.updateTime).toLocaleDateString()}</TooltipCell>
    },
    { id: 'publisherName', label: '发布人', sx: { width: '100px' }, renderCell: (r: ChangelogRow) => <TooltipCell>{r.publisherName}</TooltipCell> },
    { id: 'operatorName', label: '操作人', sx: { width: '100px' }, renderCell: (r: ChangelogRow) => <TooltipCell>{r.operatorName}</TooltipCell> },
    {
        id: 'completionTime',
        label: '完成时间',
        sx: { width: '150px' },
        renderCell: (r: ChangelogRow) => (
            <TooltipCell>
                {r.completionTime?.Valid ? new Date(r.completionTime.Time).toLocaleDateString() : '-'}
            </TooltipCell>
        )
    },
    { id: 'updateContent', label: '更新内容', renderCell: (r: ChangelogRow) => <TooltipCell isHtml={true}>{r.updateContent}</TooltipCell> },
];

/**
 * 移动端表格列配置
 */
const mobileColumns: ColumnConfig<ChangelogRow>[] = [
    { id: 'customerName', label: '客户名称', sx: { width: '33.33%' }, renderCell: (r: ChangelogRow) => <TooltipCell>{r.customerName}</TooltipCell> },
    { id: 'updateType', label: '更新类型', sx: { width: '33.33%' }, renderCell: (r: ChangelogRow) => <TooltipCell>{r.updateTypeName || r.updateType}</TooltipCell> },
    { id: 'status', label: '状态', sx: { width: '33.33%' }, renderCell: (r: ChangelogRow) => <Chip label={r.status || '未知'} size="small" color={r.status === '完成' ? 'success' : 'warning'} sx={{ '& .MuiChip-label': { transform: 'translateY(-1px)' } }} /> },
];

const CHANGELOGS_QUERY_KEY_BASE = ['changelogs'];

const initialSearchParams: ChangelogSearchValues = {
    id: '',
    customerName: '',
    updateType: '',
    status: '',
    startTime: '',
    endTime: '',
    updateContent: ''
};

const Changelog = (): JSX.Element => {

    const urlSearchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const showNotification = useNotification();
    const queryClient = useQueryClient();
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
                return changelogsApi.markAsPending(id);
            }
            return changelogsApi.markAsCompleted(id);
        },
        onSuccess: (_, variables) => {
            const actionText = variables.status === '完成' ? '取消完成' : '标记为完成';
            showNotification(`操作成功: ${actionText}`, 'success');
            queryClient.invalidateQueries({ queryKey: CHANGELOGS_QUERY_KEY_BASE }).catch(console.error);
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
    const renderRowActions = (row: ChangelogRow, onDelete: (row: ChangelogRow) => void) => (
        <>
            {hasPermission('changelog:update') && (
                row.status === '完成' ? (
                    <Tooltip title="取消完成">
                        <IconButton size="small" aria-label="取消完成" color="warning" onClick={(e) => { e.stopPropagation(); updateStatusMutation.mutate({ id: row.id, status: row.status }); }}>
                            <CancelIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                ) : (
                    <Tooltip title="完成">
                        <IconButton size="small" color="success" onClick={(e) => { e.stopPropagation(); updateStatusMutation.mutate({ id: row.id, status: row.status }); }}>
                            <CheckCircleIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )
            )}
            {hasPermission('changelog:delete') && (
                <Tooltip title="删除">
                    <IconButton size="small" aria-label="删除" color="error" onClick={(e) => { e.stopPropagation(); onDelete(row); }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" /></svg>
                    </IconButton>
                </Tooltip>
            )}
        </>
    );

    return (
        <BaseListPage<ChangelogRow, ChangelogDetailContentProps, ChangelogSearchValues, 'logId'>
            key={`${jumpId}-${dateFilter.start}-${dateFilter.end}`}
            filterBar={
                <JumpFilterBar
                    jumpId={jumpId}
                    dateFilter={dateFilter}
                    onClear={handleClearJumpFilter}
                    jumpIdMessage="当前正在查看特定工单关联的记录"
                />
            }
            title="更新日志"
            queryKeyBase={[...CHANGELOGS_QUERY_KEY_BASE, jumpId, dateFilter.start, dateFilter.end]}
            paramName="logId"
            desktopColumns={desktopColumns}
            mobileColumns={mobileColumns}
            fetchData={(p, ps, params) => {
                const apiParams: Record<string, string> = {};
                Object.entries(params).forEach(([key, value]) => {
                    if (value !== null && value !== '') {
                        apiParams[key] = value;
                    }
                });
                if (jumpId) apiParams.id = jumpId;
                if (dateFilter.start) apiParams.startTime = dateFilter.start;
                if (dateFilter.end) apiParams.endTime = dateFilter.end;
                return changelogsApi.fetchAll(p, ps, apiParams);
            }}
            deleteItem={changelogsApi.deleteById}
            exportData={(params) => {
                const apiParams: Record<string, string> = {};
                Object.entries(params).forEach(([key, value]) => {
                    if (value !== null && value !== '') {
                        apiParams[key] = value;
                    }
                });
                if (jumpId) apiParams.id = jumpId;
                if (dateFilter.start) apiParams.startTime = dateFilter.start;
                if (dateFilter.end) apiParams.endTime = dateFilter.end;
                return changelogsApi.export(apiParams);
            }}
            SearchFormComponent={ChangelogSearchForm}
            DetailContentComponent={ChangelogDetailContent as unknown as ComponentType<ChangelogDetailContentProps>}
            initialSearchParams={initialSearchParams}
            renderRowActions={renderRowActions}
            canAdd={hasPermission('changelog:create')}
            canDelete={hasPermission('changelog:delete')}
            canExport={hasPermission('changelog:export')}
            canViewDetail={hasPermission('changelog:view_detail')}
        />
    );
}

export default Changelog;
