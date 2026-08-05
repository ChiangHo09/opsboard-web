/**
 * @file src/features/maintenance/components/MaintenanceSearchForm.tsx
 * @description 维护任务搜索表单组件，支持按目标对象、类型、状态及发布时间范围进行筛选。
 * @modification
 *   - [优化]: 增加 ID 搜索项（隐藏或可选，主要用于跳转传参）。
 */
'use client';

import { type JSX, memo, useCallback } from 'react';
import {
    Box, TextField, Stack, InputLabel, MenuItem, FormControl, Select
} from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { type Dayjs } from 'dayjs';
import { useCompositionInput } from '@/hooks/useCompositionInput';
import { useQuery } from '@tanstack/react-query';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';

export interface MaintenanceSearchValues {
    id: string; // 新增 ID 字段
    target: string;
    type: string;
    status: string;
    startTime: string;
    endTime: string;
    [key: string]: unknown;
}

interface MaintenanceSearchFormProps {
    values: MaintenanceSearchValues;
    onChange: (values: MaintenanceSearchValues) => void;
    onSearch: () => void;
    onReset?: () => void;
}

const MaintenanceSearchForm = memo(({ values, onChange, onSearch, onReset }: MaintenanceSearchFormProps): JSX.Element => {
    const { localValues, getFieldProps, handleInputChange } = useCompositionInput(values, onChange);

    const { data: taskTypes = [] as SysCodeRow[] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'maintenance_type'],
        queryFn: () => sysCodeApi.fetchByType('maintenance_type'),
    });

    const { data: taskStatuses = [] as SysCodeRow[] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'task_status'],
        queryFn: () => sysCodeApi.fetchByType('task_status'),
    });

    const handleDateChange = useCallback((field: 'startTime' | 'endTime') => (newValue: Dayjs | null) => {
        handleInputChange(field, newValue ? newValue.format('YYYY-MM-DD') : '');
    }, [handleInputChange]);

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
            <Stack spacing={2} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1, mr: -1 }}>
                    <TextField
                        fullWidth
                        margin="normal"
                        label="目标对象"
                        variant="outlined"
                        {...getFieldProps('target')}
                    />

                    <FormControl fullWidth margin="normal" variant="outlined">
                        <InputLabel id="type-label">类型</InputLabel>
                        <Select
                            labelId="type-label"
                            id="type-select"
                            value={localValues.type || ''}
                            label="类型"
                            onChange={(e) => handleInputChange('type', e.target.value as string)}
                        >
                            <MenuItem value=""><em>全部</em></MenuItem>
                            {taskTypes.map(type => (
                                <MenuItem key={type.codeValue} value={type.codeValue}>{type.codeLabel}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <FormControl fullWidth margin="normal" variant="outlined">
                        <InputLabel id="status-label">状态</InputLabel>
                        <Select
                            labelId="status-label"
                            id="status-select"
                            value={localValues.status || ''}
                            label="状态"
                            onChange={(e) => handleInputChange('status', e.target.value as string)}
                        >
                            <MenuItem value=""><em>全部</em></MenuItem>
                            {taskStatuses.map(status => (
                                <MenuItem key={status.codeValue} value={status.codeValue}>{status.codeLabel}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <DatePicker
                        label="起始时间"
                        value={localValues.startTime ? dayjs(localValues.startTime) : null}
                        onChange={handleDateChange('startTime')}
                        slotProps={{ textField: { fullWidth: true, margin: 'normal' } }}
                    />
                    <DatePicker
                        label="截止时间"
                        value={localValues.endTime ? dayjs(localValues.endTime) : null}
                        onChange={handleDateChange('endTime')}
                        slotProps={{ textField: { fullWidth: true, margin: 'normal' } }}
                    />
                </Box>
                <SearchFormButtons onSearch={onSearch} onReset={onReset} />
            </Stack>
        </LocalizationProvider>
    );
});

MaintenanceSearchForm.displayName = 'MaintenanceSearchForm';

export default MaintenanceSearchForm;
