/**
 * @file src/features/settings/components/VersionLogSearchForm.tsx
 * @description 版本日志搜索表单组件，支持按版本号和构建日期范围进行筛选。
 */
'use client';

import { type JSX, useCallback } from 'react';
import { Box, TextField, Stack } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { type Dayjs } from 'dayjs';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface VersionLogSearchValues {
    [key: string]: string | null;
    version: string;
    startTime: string;
    endTime: string;
    logContent: string;
}

interface VersionLogSearchFormProps {
    values: VersionLogSearchValues;
    onChange: (values: VersionLogSearchValues) => void;
    onSearch: () => void;
    onReset: () => void;
}

const VersionLogSearchForm = ({ values, onChange, onSearch, onReset }: VersionLogSearchFormProps): JSX.Element => {
    // 使用通用 Hook 处理输入逻辑
    const { localValues, getFieldProps, handleInputChange } = useCompositionInput(values, onChange);

    const handleSearchClick = useCallback((): void => {
        onSearch();
    }, [onSearch]);

    const handleKeyDown = useEnterSubmit(handleSearchClick);

    // 日期选择器变更处理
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
                        label="版本号"
                        variant="outlined"
                        placeholder="模糊匹配版本号"
                        {...getFieldProps('version')}
                        onKeyDown={handleKeyDown}
                    />
                    <DatePicker
                        label="构建日期起始"
                        value={localValues.startTime ? dayjs(localValues.startTime) : null}
                        onChange={(date) => handleDateChange('startTime', date)}
                        slotProps={{ textField: { fullWidth: true, margin: 'normal' } }}
                    />
                    <DatePicker
                        label="构建日期截止"
                        value={localValues.endTime ? dayjs(localValues.endTime) : null}
                        onChange={(date) => handleDateChange('endTime', date)}
                        slotProps={{ textField: { fullWidth: true, margin: 'normal' } }}
                    />
                    <TextField
                        fullWidth
                        margin="normal"
                        label="日志内容"
                        variant="outlined"
                        multiline
                        rows={3}
                        placeholder="搜索日志内容"
                        {...getFieldProps('logContent')}
                        onKeyDown={handleKeyDown}
                    />
                </Box>
                <SearchFormButtons onSearch={handleSearchClick} onReset={onReset} />
            </Stack>
        </LocalizationProvider>
    );
};

export default VersionLogSearchForm;
