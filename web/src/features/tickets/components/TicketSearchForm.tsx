/**
 * @file src/features/tickets/components/TicketSearchForm.tsx
 * @description 工单搜索表单组件，支持按客户名称、工单类型、状态及发布时间范围进行筛选。
 * @modification
 *   - [优化]: 调整搜索项为：客户名称、工单类型、状态、发布时间（起始/截止）。
 */
'use client';

import { type JSX, memo, useCallback } from 'react';
import { Box, TextField, Stack, MenuItem } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { type Dayjs } from 'dayjs';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface TicketSearchValues {
    customerName: string;
    ticketType: string;
    status: string;
    startTime: string;
    endTime: string;
    [key: string]: unknown;
}

interface TicketSearchFormProps {
    values: TicketSearchValues;
    onChange: (values: TicketSearchValues) => void;
    onSearch: () => void;
    onReset?: () => void;
}

const TicketSearchForm = memo(({ values, onChange, onSearch, onReset }: TicketSearchFormProps): JSX.Element => {
    const { localValues, getFieldProps, handleInputChange } = useCompositionInput(values, onChange);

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
                        label="客户名称"
                        variant="outlined"
                        {...getFieldProps('customerName')}
                    />

                    <TextField
                        fullWidth
                        select
                        margin="normal"
                        label="工单类型"
                        name="ticketType"
                        value={localValues.ticketType || ''}
                        onChange={(e) => handleInputChange('ticketType', e.target.value as string)}
                    >
                        <MenuItem value="">全部</MenuItem>
                        <MenuItem value="更新">更新</MenuItem>
                        <MenuItem value="备份">备份</MenuItem>
                        <MenuItem value="巡检">巡检</MenuItem>
                    </TextField>

                    <TextField
                        fullWidth
                        select
                        margin="normal"
                        label="状态"
                        name="status"
                        value={localValues.status || ''}
                        onChange={(e) => handleInputChange('status', e.target.value as string)}
                    >
                        <MenuItem value="">全部</MenuItem>
                        <MenuItem value="挂起">挂起</MenuItem>
                        <MenuItem value="完成">完成</MenuItem>
                    </TextField>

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

TicketSearchForm.displayName = 'TicketSearchForm';

export default TicketSearchForm;
