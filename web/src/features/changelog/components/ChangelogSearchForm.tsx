/**
 * @file src/features/changelog/components/ChangelogSearchForm.tsx
 * @description 更新日志搜索表单组件，支持按客户名称、更新类型、状态、发布时间范围及更新内容进行筛选。
 * @modification
 *   - [样式]: 调整时间选择器的样式，使其大小和间距与普通文本框保持一致。
 */
'use client';

import { type JSX, useCallback } from 'react';
import { Box, TextField, Stack, MenuItem, Select, FormControl, InputLabel } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { type Dayjs } from 'dayjs';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';
import { useQuery } from '@tanstack/react-query';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';

export interface ChangelogSearchValues {
    [key: string]: string | null;
    customerName: string;
    updateType: string;
    status: string;
    startTime: string;
    endTime: string;
    updateContent: string;
}

interface ChangelogSearchFormProps {
    values?: ChangelogSearchValues;
    onChange?: (values: ChangelogSearchValues) => void;
    onSearch: (values: ChangelogSearchValues) => void;
    onReset?: () => void;
}

const INITIAL_SEARCH_VALUES: ChangelogSearchValues = {
    customerName: '',
    updateType: '',
    status: '',
    startTime: '',
    endTime: '',
    updateContent: ''
};

const ChangelogSearchForm = ({ values, onChange, onSearch, onReset }: ChangelogSearchFormProps): JSX.Element => {
    const initialValues = values || INITIAL_SEARCH_VALUES;

    // 使用通用 Hook 处理输入逻辑
    const { localValues, getFieldProps, handleInputChange } = useCompositionInput(initialValues, onChange);

    const { data: updateTypes = [] as SysCodeRow[] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'changelog_type'],
        queryFn: () => sysCodeApi.fetchByType('changelog_type'),
    });

    const { data: taskStatuses = [] as SysCodeRow[] } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'task_status'],
        queryFn: () => sysCodeApi.fetchByType('task_status'),
    });

    const handleSearchClick = useCallback((): void => {
        onSearch(localValues);
    }, [onSearch, localValues]);

    const handleKeyDown = useEnterSubmit(handleSearchClick);

    const handleDateChange = (field: 'startTime' | 'endTime', date: Dayjs | null) => {
        handleInputChange(field, date ? date.format('YYYY-MM-DD') : '');
    };

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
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
                    <FormControl fullWidth margin="normal">
                        <InputLabel id="updateType-select-label">更新类型</InputLabel>
                        <Select
                            labelId="updateType-select-label"
                            id="updateType-select"
                            value={localValues.updateType}
                            label="更新类型"
                            name="updateType"
                            onChange={(e) => handleInputChange('updateType', e.target.value)}
                            onKeyDown={handleKeyDown}
                        >
                            <MenuItem value=""><em>全部</em></MenuItem>
                            {updateTypes.map(type => (
                                <MenuItem key={type.codeValue} value={type.codeValue}>{type.codeLabel}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <FormControl fullWidth margin="normal">
                        <InputLabel id="status-select-label">状态</InputLabel>
                        <Select
                            labelId="status-select-label"
                            id="status-select"
                            value={localValues.status}
                            label="状态"
                            name="status"
                            onChange={(e) => handleInputChange('status', e.target.value)}
                            onKeyDown={handleKeyDown}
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
                        onChange={(date) => handleDateChange('startTime', date)}
                        slotProps={{ textField: { fullWidth: true, margin: 'normal' } }}
                    />
                    <DatePicker
                        label="截止时间"
                        value={localValues.endTime ? dayjs(localValues.endTime) : null}
                        onChange={(date) => handleDateChange('endTime', date)}
                        slotProps={{ textField: { fullWidth: true, margin: 'normal' } }}
                    />

                    <TextField
                        fullWidth
                        margin="normal"
                        label="更新内容"
                        variant="outlined"
                        multiline
                        rows={3}
                        {...getFieldProps('updateContent')}
                        onKeyDown={handleKeyDown}
                    />
                </Box>
                <SearchFormButtons onSearch={handleSearchClick} onReset={onReset} />
            </Stack>
        </LocalizationProvider>
    );
};

export default ChangelogSearchForm;
