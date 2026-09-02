/**
 * @file src/features/projects/Projects.tsx
 * @description 项目信息页面。
 * @modification
 *   - [Refactor]: 使用 BaseListPage 重构，大幅简化代码。
 */
'use client';

import { type JSX, type ComponentType, useMemo } from 'react';
import { Chip } from '@mui/material';
import { projectsApi, sysCodeApi, type ProjectRow, type SysCodeRow } from '@/api';
import { useQuery } from '@tanstack/react-query';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import BaseListPage from '@/components/ui/BaseListPage';
import { useAuth } from '@/hooks/useAuth';

import ProjectSearchForm, { type ProjectSearchValues } from './components/ProjectSearchForm';
import ProjectDetailContent, { type ProjectDetailContentProps } from './components/ProjectDetailContent';

const PROJECTS_QUERY_KEY_BASE = ['projects', 'list'];

const initialSearchParams: ProjectSearchValues = {
    customerName: '',
    projectName: '',
    deploymentType: '',
};

const Projects = (): JSX.Element => {
    const { hasPermission } = useAuth();

    // 动态获取 sys_code
    const { data: deploymentTypes = [] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'project_deployment_type'],
        queryFn: () => sysCodeApi.fetchByType('project_deployment_type'),
        staleTime: 1000 * 60 * 15,
    });

    const desktopColumns = useMemo<ColumnConfig<ProjectRow>[]>(() => {
        const typeMap: Record<string, { label: string, color: 'primary' | 'info' | 'success' | 'warning' | 'default' }> = {};
        deploymentTypes.forEach(t => {
            let color: "primary" | "info" | "success" | "warning" | "default" = 'default';
            // 根据 codeValue 给予一些默认状态颜色，或者通过 css_class 扩展，此处简单正则分配
            if (t.codeValue.includes('private')) color = 'primary';
            else if (t.codeValue.includes('public')) color = 'success';
            else if (t.codeValue.includes('hybrid')) color = 'warning';
            typeMap[t.codeValue] = { label: t.codeLabel, color };
        });

        return [
            { id: 'customerName', label: '客户名称', sx: { width: '250px' }, renderCell: (r: ProjectRow) => <TooltipCell>{r.customerName}</TooltipCell> },
            { id: 'projectName', label: '项目名称', sx: { width: '250px' }, renderCell: (r: ProjectRow) => <TooltipCell>{r.projectName}</TooltipCell> },
            {
                id: 'deploymentType', label: '部署类型', sx: { width: '120px' }, renderCell: (r: ProjectRow) => {
                    const fallbackMap: Record<string, { label: string, color: 'primary' | 'info' | 'success' | 'warning' | 'default' }> = {
                        'network': { label: '网络版', color: 'primary' },
                        'standalone': { label: '单机版', color: 'info' }
                    };
                    const info = typeMap[r.deploymentType] || fallbackMap[r.deploymentType] || { label: r.deploymentType || '单机版', color: 'default' };
                    return <Chip label={info.label} size="small" color={info.color} sx={{ '& .MuiChip-label': { mt: '-1px' } }} />;
                }
            },
            { id: 'description', label: '项目描述', renderCell: (r: ProjectRow) => <TooltipCell>{r.description}</TooltipCell> },
        ];
    }, [deploymentTypes]);

    const mobileColumns = useMemo<ColumnConfig<ProjectRow>[]>(() => {
        const labels: Record<string, string> = { 'network': '网络版', 'standalone': '单机版' };
        deploymentTypes.forEach(t => {
            labels[t.codeValue] = t.codeLabel;
        });

        return [
            { id: 'projectName', label: '项目名称', sx: { width: '60%' }, renderCell: (r: ProjectRow) => <TooltipCell>{r.projectName}</TooltipCell> },
            {
                id: 'deploymentType', label: '部署类型', sx: { width: '40%' }, renderCell: (r: ProjectRow) => {
                    return <Chip label={labels[r.deploymentType] || r.deploymentType} size="small" sx={{ '& .MuiChip-label': { mt: '-1px' } }} />;
                }
            },
        ];
    }, [deploymentTypes]);

    return (
        <BaseListPage<ProjectRow, ProjectDetailContentProps, ProjectSearchValues, 'projectId'>
            title="项目"
            queryKeyBase={PROJECTS_QUERY_KEY_BASE}
            paramName="projectId"
            desktopColumns={desktopColumns}
            mobileColumns={mobileColumns}
            fetchData={projectsApi.fetchAll}
            deleteItem={projectsApi.deleteById}
            // 项目列表暂不支持导出
            canExport={false}
            SearchFormComponent={ProjectSearchForm}
            DetailContentComponent={ProjectDetailContent as unknown as ComponentType<ProjectDetailContentProps>}
            initialSearchParams={initialSearchParams}
            canAdd={hasPermission('project:create')}
            canDelete={hasPermission('project:delete')}
            canViewDetail={hasPermission('project:view_detail')}
        />
    );
}

export default Projects;
