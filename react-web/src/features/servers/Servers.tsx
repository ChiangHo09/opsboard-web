/**
 * @file Servers.tsx
 * @description 服务器列表页面主组件。
 * @modification
 * - [UI]: 交换列顺序，服务器名称在第一列，所属客户在第二列。
 */
'use client';

import React, { type JSX, type ComponentType } from 'react';
import { Chip, Tooltip, type ChipProps } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { serversApi, type ServerRow, sysCodeApi, type SysCodeRow } from '@/api';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import BaseListPage from '@/components/ui/BaseListPage';
import { useAuth } from '@/hooks/useAuth';

// 引用特征模块内部组件
import ServerSearchForm, { type ServerSearchValues } from './components/ServerSearchForm';
import ServerDetailContent, { type ServerDetailContentProps } from './components/ServerDetailContent';

/**
 * 桌面端表格列配置
 */
// 移除了静态列表定义，改为组件内动态生成

/**
 * 移动端表格列配置
 */
const mobileColumns: ColumnConfig<ServerRow>[] = [
    { id: 'serverName', label: '服务器名称', sx: { width: '150px' }, renderCell: (r: ServerRow) => <TooltipCell>{r.serverName}</TooltipCell> },
    { id: 'ip', label: 'IP 地址', sx: { width: '130px' }, renderCell: (r: ServerRow) => <TooltipCell>{r.ip}</TooltipCell> },
];

const SERVERS_QUERY_KEY_BASE = ['servers', 'list'];

const initialSearchParams: ServerSearchValues = {
    customerName: '',
    serverName: '',
    ip: '',
    role: '',
    status: ''
};

const Servers = (): JSX.Element => {
    const { hasPermission } = useAuth();

    const { data: sysStatusList = [] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'sys_status'],
        queryFn: () => sysCodeApi.fetchByType('sys_status'),
    });

    const { data: serverRoles = [] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'server_role'],
        queryFn: () => sysCodeApi.fetchByType('server_role'),
    });



    const getStatusInfo = React.useCallback((status: string) => {
        const found = sysStatusList.find(s => s.codeValue === status);
        const color = (found?.listClass === 'danger' ? 'error' : found?.listClass as ChipProps['color']) || (status === '1' ? 'error' : 'success');
        return {
            label: found ? found.codeLabel : (status === '1' ? '停用' : '启用'),
            color: color as ChipProps['color']
        };
    }, [sysStatusList]);

    const desktopColumns = React.useMemo<ColumnConfig<ServerRow>[]>(() => [
        { id: 'serverName', label: '服务器名称', sx: { width: '350px' }, renderCell: (r: ServerRow) => <TooltipCell>{r.serverName}</TooltipCell> },
        {
            id: 'status', label: '状态', sx: { width: '100px' }, renderCell: (r: ServerRow) => {
                const info = getStatusInfo(r.status);
                return (
                    <Tooltip title={info.label}>
                        <Chip
                            label={info.label}
                            size="small"
                            color={info.color}
                            variant="outlined"
                            sx={{ '& .MuiChip-label': { mt: '-1px' } }}
                        />
                    </Tooltip>
                );
            }
        },
        { id: 'customerName', label: '所属客户', sx: { width: '250px' }, renderCell: (r: ServerRow) => <TooltipCell>{r.customerName || '-'}</TooltipCell> },
        { id: 'ip', label: 'IP 地址', sx: { width: '130px' }, renderCell: (r: ServerRow) => <TooltipCell>{r.ip}</TooltipCell> },
        {
            id: 'role',
            label: '角色',
            sx: { width: '100px' },
            renderCell: (r: ServerRow) => {
                const found = serverRoles.find(sr => sr.codeValue === r.role);
                return <TooltipCell>{found ? found.codeLabel : (r.role || '-')}</TooltipCell>;
            }
        },
        {
            id: 'note',
            label: '使用备注',
            renderCell: (r: ServerRow) => <TooltipCell>{r.note || '-'}</TooltipCell>
        },
    ], [getStatusInfo, serverRoles]);

    return (
        <BaseListPage<ServerRow, ServerDetailContentProps, ServerSearchValues, 'serverId'>
            title="服务器"
            queryKeyBase={SERVERS_QUERY_KEY_BASE}
            paramName="serverId"
            desktopColumns={desktopColumns}
            mobileColumns={mobileColumns}
            fetchData={serversApi.fetchAll}
            deleteItem={serversApi.deleteById}
            exportData={serversApi.export}
            SearchFormComponent={ServerSearchForm}
            DetailContentComponent={ServerDetailContent as unknown as ComponentType<ServerDetailContentProps>}
            initialSearchParams={initialSearchParams}
            canAdd={hasPermission('server:create')}
            canDelete={hasPermission('server:delete')}
            canExport={hasPermission('server:export')}
            canViewDetail={hasPermission('server:view_detail')}
        />
    );
}

export default Servers;
