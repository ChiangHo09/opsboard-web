/**
 * @file src/features/settings/components/AuditLogTab.tsx
 * @description 操作日志标签页组件，展示系统操作日志。
 * @modification
 *   - [Feature]: 优化用户列显示，优先显示昵称，其次用户名，最后 ID。
 *   - [Fix]: 修复表格列宽分配。
 *   - [Refactor]: 引入 useAuth 为 canAdd/canDelete 预留权限门控。
 */
'use client';

import { type JSX } from 'react';
import SettingsListPage from '@/components/ui/SettingsListPage';
import { auditLogsApi, type AuditLog } from '@/api/auditLogApi';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import { formatDate } from '@/utils/formatters';
import AuditLogDetailContent from './AuditLogDetailContent';
import AuditLogSearchForm, { type AuditLogSearchValues } from './AuditLogSearchForm';
import { useAuth } from '@/hooks/useAuth';

// 适配 SettingsListPage 的行数据类型
interface AuditLogRow extends Omit<AuditLog, 'id'> {
    id: string;
}

const columns: ColumnConfig<AuditLogRow>[] = [
    {
        id: 'user',
        label: '用户',
        sx: { width: '150px' },
        renderCell: (row) => <TooltipCell>{row.user?.nickname || row.user?.username || row.userId}</TooltipCell>
    },
    {
        id: 'action',
        label: '行为',
        sx: { width: '200px' },
        renderCell: (row) => <TooltipCell>{row.action}</TooltipCell>
    },
    {
        id: 'details',
        label: '详细',
        renderCell: (row) => <TooltipCell>{row.details}</TooltipCell>
    },
    {
        id: 'createdAt',
        label: '时间',
        sx: { width: '200px' },
        renderCell: (row) => <TooltipCell>{formatDate(row.createdAt)}</TooltipCell>
    },
];

const AuditLogTab = (): JSX.Element => {
    // 预留权限门控，当前审计日志不支持增删操作，未来开放时可直接启用
    const { hasPermission } = useAuth();
    // 审计日志只读，暂不开放增删功能，但保留权限检查以便后续扩展
    const canAdd = false && hasPermission('settings:logs');
    const canDelete = false && hasPermission('settings:logs');

    return (
        <SettingsListPage<AuditLogRow, { auditLogId: string }, AuditLogSearchValues, 'auditLogId'>
            title="操作日志"
            queryKeyBase={['auditLogs', 'list']}
            paramName="auditLogId"
            desktopColumns={columns}
            mobileColumns={columns}
            fetchData={async (page, rowsPerPage, searchParams) => {
                const { data, total } = await auditLogsApi.fetchAll(page, rowsPerPage, searchParams);
                // SettingsListPage requires id to be string
                const mappedData = (data || []).map(item => ({ ...item, id: String(item.id) }));
                return { data: mappedData, total };
            }}
            canAdd={canAdd}
            canDelete={canDelete}
            canExport={false}
            initialSearchParams={{}}
            DetailContentComponent={AuditLogDetailContent}
            SearchFormComponent={AuditLogSearchForm}
        />
    );
};

export default AuditLogTab;
