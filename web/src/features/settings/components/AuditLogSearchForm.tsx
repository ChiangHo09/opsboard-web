/**
 * @file src/features/settings/components/AuditLogSearchForm.tsx
 * @description 审计日志搜索表单组件。
 */
'use client';

import { type JSX } from 'react';
import { Box, TextField, Stack } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface AuditLogSearchValues {
    [key: string]: string | undefined;
    userId?: string;
    action?: string;
}

interface AuditLogSearchFormProps {
    values: AuditLogSearchValues;
    onChange: (values: AuditLogSearchValues) => void;
    onSearch: () => void;
    onReset: () => void;
}

const AuditLogSearchForm = ({ values, onChange, onSearch, onReset }: AuditLogSearchFormProps): JSX.Element => {
    // 使用通用 Hook 处理输入逻辑
    const { getFieldProps } = useCompositionInput(values, onChange);
    const handleKeyDown = useEnterSubmit(onSearch);

    return (
        <Stack spacing={2} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1, mr: -1 }}>
                <TextField
                    fullWidth
                    margin="normal"
                    label="用户 ID"
                    variant="outlined"
                    {...getFieldProps('userId')}
                    onKeyDown={handleKeyDown}
                    placeholder="按用户 ID 过滤"
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="行为 / Action"
                    variant="outlined"
                    {...getFieldProps('action')}
                    onKeyDown={handleKeyDown}
                    placeholder="按行为名称搜索"
                />
            </Box>
            <SearchFormButtons onSearch={onSearch} onReset={onReset} />
        </Stack>
    );
};

export default AuditLogSearchForm;
