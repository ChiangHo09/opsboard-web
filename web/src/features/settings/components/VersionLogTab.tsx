/**
 * @file src/features/settings/components/VersionLogTab.tsx
 * @description 版本变更标签页组件，展示版本更新日志。
 * @modification
 *   - [Create]: 从原 settings/page.tsx 拆分。
 *   - [Feature]: 改为服务端分页，并集成 VersionLogSearchForm 搜索表单。
 *   - [Refactor]: 更名为 VersionLogTab 以保持命名一致性。
 *   - [Refactor]: canAdd/canDelete 使用细粒度权限 version_log:create/version_log:delete。
 */
'use client';

import { type JSX } from 'react';
import SettingsListPage from '@/components/ui/SettingsListPage';
import { versionLogApi, type VersionLog, type VersionLogSearchParams } from '@/api/versionLogApi';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import { formatDate } from '@/utils/formatters';
import VersionLogDetailContent from './VersionLogDetailContent';
import VersionLogSearchForm, { type VersionLogSearchValues } from './VersionLogSearchForm';
import { useAuth } from '@/hooks/useAuth';

// 适配 SettingsListPage 的行数据类型
interface VersionLogRow extends Omit<VersionLog, 'id'> {
    id: string;
}

const columns: ColumnConfig<VersionLogRow>[] = [
    {
        id: 'version',
        label: '版本号',
        sx: { width: '150px' },
        renderCell: (row) => <TooltipCell>{row.version}</TooltipCell>
    },
    {
        id: 'buildDate',
        label: '构建日期',
        sx: { width: '200px' },
        renderCell: (row) => <TooltipCell>{formatDate(row.buildDate)}</TooltipCell>
    },
    {
        id: 'logContent',
        label: '日志',
        renderCell: (row) => <TooltipCell isHtml={true}>{row.logContent}</TooltipCell>
    },
];

const initialSearchParams: VersionLogSearchValues = {
    version: '',
    startTime: '',
    endTime: '',
    logContent: ''
};

const VersionLogTab = (): JSX.Element => {
    const { hasPermission } = useAuth();

    return (
        <SettingsListPage<VersionLogRow, { versionLogId: string }, VersionLogSearchValues, 'versionLogId'>
            title="版本变更"
            queryKeyBase={['versionLogs', 'list']}
            paramName="versionLogId"
            desktopColumns={columns}
            mobileColumns={columns}
            fetchData={async (page, rowsPerPage, searchParams) => {
                const apiParams: VersionLogSearchParams = {
                    page,
                    pageSize: rowsPerPage,
                    version: searchParams.version || undefined,
                    startTime: searchParams.startTime || undefined,
                    endTime: searchParams.endTime || undefined,
                    logContent: searchParams.logContent || undefined,
                };
                const result = await versionLogApi.fetchPaginated(apiParams);

                // SettingsListPage requires id to be string
                const mappedData = result.data.map(item => ({ ...item, id: String(item.id) }));
                return { data: mappedData, total: result.total };
            }}
            deleteItem={(id) => versionLogApi.deleteById(id)}
            DetailContentComponent={VersionLogDetailContent}
            SearchFormComponent={VersionLogSearchForm}
            initialSearchParams={initialSearchParams}
            canAdd={hasPermission('version_log:create')}
            canDelete={hasPermission('version_log:delete')}
            canExport={false}
        />
    );
};

export default VersionLogTab;
