/**
 * @file src/features/servers/components/ServerSearchForm.tsx
 * @description 服务器搜索表单组件，支持按客户名称、服务器名称、IP、角色和部署类型进行筛选。
 * @modification
 *   - [优化]: 更新搜索项，增加“角色”和“部署类型”字段，移除不再使用的“启用状态”。
 */
'use client';

import { type JSX } from 'react';
import { Box, TextField, Stack, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';
import { useQuery } from '@tanstack/react-query';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';

export interface ServerSearchValues {
    [key: string]: string;
    customerName: string;
    serverName: string;
    ip: string;
    role: string;
    status: string;
}

interface ServerSearchFormProps {
    values: ServerSearchValues;
    onChange: (values: ServerSearchValues) => void;
    onSearch: () => void;
    onReset?: () => void;
}

const ServerSearchForm = ({ values, onChange, onSearch, onReset }: ServerSearchFormProps): JSX.Element => {
    // 使用通用 Hook 处理输入逻辑
    const { localValues, getFieldProps, handleInputChange } = useCompositionInput(values, onChange);

    const { data: serverRoles = [] as SysCodeRow[] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'server_role'],
        queryFn: () => sysCodeApi.fetchByType('server_role'),
    });



    const { data: sysStatusList = [] as SysCodeRow[] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'sys_status'],
        queryFn: () => sysCodeApi.fetchByType('sys_status'),
    });

    const handleKeyDown = useEnterSubmit(onSearch);

    return (
        <Stack spacing={2} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1, mr: -1 }}>
                <TextField
                    fullWidth
                    margin="normal"
                    label="客户名称"
                    variant="outlined"
                    {...getFieldProps('customerName')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="服务器名称"
                    variant="outlined"
                    {...getFieldProps('serverName')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="IP 地址"
                    variant="outlined"
                    {...getFieldProps('ip')}
                    onKeyDown={handleKeyDown}
                />
                <FormControl fullWidth margin="normal">
                    <InputLabel id="role-select-label">角色</InputLabel>
                    <Select
                        labelId="role-select-label"
                        id="role-select"
                        value={localValues.role || ''}
                        label="角色"
                        name="role"
                        onChange={(e) => handleInputChange('role', e.target.value)}
                        onKeyDown={handleKeyDown}
                    >
                        <MenuItem value=""><em>全部</em></MenuItem>
                        {serverRoles.map(role => (
                            <MenuItem key={role.codeValue} value={role.codeValue}>{role.codeLabel}</MenuItem>
                        ))}
                    </Select>
                </FormControl>

                <FormControl fullWidth margin="normal">
                    <InputLabel id="status-select-label">状态</InputLabel>
                    <Select
                        labelId="status-select-label"
                        id="status-select"
                        value={localValues.status || ''}
                        label="状态"
                        name="status"
                        onChange={(e) => handleInputChange('status', e.target.value)}
                        onKeyDown={handleKeyDown}
                    >
                        <MenuItem value=""><em>全部</em></MenuItem>
                        {sysStatusList.map(st => (
                            <MenuItem key={st.codeValue} value={st.codeValue}>{st.codeLabel}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
            </Box>
            <SearchFormButtons onSearch={onSearch} onReset={onReset} />
        </Stack>
    );
};

export default ServerSearchForm;
