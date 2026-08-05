'use client';

import React, { type JSX } from 'react';
import { Chip, Tooltip, type ChipProps } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import SettingsListPage from '@/components/ui/SettingsListPage';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';
import type { ColumnConfig } from '@/components/ui/ClickableTableRow';
import SysCodeDetailContent from './SysCodeDetailContent';
import SysCodeSearchForm, { type SysCodeSearchValues } from './SysCodeSearchForm';
import TooltipCell from '@/components/ui/TooltipCell';
import dayjs from 'dayjs';
import { useAuth } from '@/hooks/useAuth';

export interface SysCodeRowUI extends Omit<SysCodeRow, 'id'> {
    id: string;
}

// 移除了静态列表定义，改为组件内动态生成

const SysCodeManagementTab = (): JSX.Element => {
    const { hasPermission } = useAuth();
    const canManage = hasPermission('settings:syscode');

    const { data: sysStatusList = [] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'sys_status'],
        queryFn: () => sysCodeApi.fetchByType('sys_status'),
    });

    const getStatusInfo = React.useCallback((status: string) => {
        const found = sysStatusList.find(s => s.codeValue === status);
        const color = (found?.listClass === 'danger' ? 'error' : found?.listClass as ChipProps['color']) || (status === '0' ? 'success' : 'error');
        return {
            label: found ? found.codeLabel : (status === '0' ? '启用' : '停用'),
            color: color as ChipProps['color']
        };
    }, [sysStatusList]);

    const desktopColumns = React.useMemo<ColumnConfig<SysCodeRowUI>[]>(() => [
        { id: 'id', label: 'ID', sx: { width: '60px' }, renderCell: (row) => <TooltipCell>{row.id}</TooltipCell> },
        { id: 'codeType', label: '代码类别', renderCell: (row) => <TooltipCell>{row.codeType}</TooltipCell> },
        { id: 'codeTypeName', label: '类别名称', renderCell: (row) => <TooltipCell>{row.codeTypeName}</TooltipCell> },
        { id: 'codeLabel', label: '显示标签', renderCell: (row) => <TooltipCell>{row.codeLabel}</TooltipCell> },
        { id: 'codeValue', label: '存储键值', renderCell: (row) => <TooltipCell>{String(row.codeValue)}</TooltipCell> },
        { id: 'sort', label: '排序', sx: { width: '80px' }, renderCell: (row) => <TooltipCell>{String(row.sort)}</TooltipCell> },
        {
            id: 'status', label: '状态', sx: { width: '100px' }, renderCell: (row) => {
                const info = getStatusInfo(row.status);
                return (
                    <Chip
                        label={info.label}
                        color={info.color}
                        size="small"
                        variant="outlined"
                        sx={{ '& .MuiChip-label': { mt: '-1px' } }}
                    />
                );
            }
        },
        {
            id: 'createdAt', label: '创建时间', sx: { width: '150px' }, renderCell: (row) => (
                <Tooltip title={dayjs(row.createdAt).format('YYYY-MM-DD HH:mm:ss')}>
                    <span>{dayjs(row.createdAt).format('YYYY-MM-DD')}</span>
                </Tooltip>
            )
        },
    ], [getStatusInfo]);

    const mobileColumns = React.useMemo<ColumnConfig<SysCodeRowUI>[]>(() => [
        {
            id: 'codeLabel',
            label: '字典信息',
            renderCell: (row) => (
                <div>
                    <div style={{ fontWeight: 'bold' }}>{row.codeLabel} ({row.codeValue})</div>
                    <div style={{ fontSize: '0.85em', color: 'gray' }}>{row.codeTypeName}</div>
                </div>
            )
        },
        {
            id: 'status', label: '状态', sx: { width: '60px' }, renderCell: (row) => {
                const info = getStatusInfo(row.status);
                return (
                    <Chip
                        label={info.label}
                        color={info.color}
                        size="small"
                        variant="outlined"
                        sx={{ '& .MuiChip-label': { mt: '-1px' } }}
                    />
                );
            }
        },
    ], [getStatusInfo]);

    const fetchData = async (page: number, rowsPerPage: number, searchParams: SysCodeSearchValues) => {
        const res = await sysCodeApi.fetchList(page, rowsPerPage, searchParams.type, searchParams.name, searchParams.label, searchParams.value);
        return { data: (res.data || []).map(r => ({ ...r, id: String(r.id) })), total: res.total };
    };

    return (
        <SettingsListPage<SysCodeRowUI, { sysCodeId: string }, SysCodeSearchValues, 'sysCodeId'>
            title="代码表维护"
            queryKeyBase={['sysCodes']}
            paramName="sysCodeId"
            desktopColumns={desktopColumns}
            mobileColumns={mobileColumns}
            fetchData={fetchData}
            deleteItem={(id) => sysCodeApi.deleteById(id)}
            SearchFormComponent={SysCodeSearchForm}
            DetailContentComponent={SysCodeDetailContent}
            initialSearchParams={{ type: '', name: '', label: '', value: '' }}
            canAdd={canManage}
            canDelete={canManage}
            canViewDetail={canManage}
            canExport={false}
        />
    );
}

export default SysCodeManagementTab;
