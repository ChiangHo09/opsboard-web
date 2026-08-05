/**
 * @file src/features/customers/components/CustomerSearchForm.tsx
 * @description 客户搜索表单组件，支持按地区、客户名称和联系人进行筛选。
 * @modification
 *   - [优化]: 调整搜索项顺序，使其与列表展示顺序更贴合。
 */
'use client';

import { type JSX } from 'react';
import { Box, TextField, Stack } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface CustomerSearchValues {
    [key: string]: string;
    regionName: string;
    customerName: string;
    contactPerson: string;
}

interface CustomerSearchFormProps {
    values: CustomerSearchValues;
    onChange: (values: CustomerSearchValues) => void;
    onSearch: () => void;
    onReset?: () => void;
}

const CustomerSearchForm = ({ values, onChange, onSearch, onReset }: CustomerSearchFormProps): JSX.Element => {
    // 使用通用 Hook 处理输入逻辑
    const { getFieldProps } = useCompositionInput(values, onChange);
    const handleKeyDown = useEnterSubmit(onSearch);

    return (
        <Stack spacing={2} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1, mr: -1 }}>
                <TextField
                    fullWidth
                    margin="normal"
                    label="地区"
                    variant="outlined"
                    {...getFieldProps('regionName')}
                    onKeyDown={handleKeyDown}
                />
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
                    label="联系人"
                    variant="outlined"
                    {...getFieldProps('contactPerson')}
                    onKeyDown={handleKeyDown}
                />
            </Box>
            <SearchFormButtons onSearch={onSearch} onReset={onReset} />
        </Stack>
    );
};

export default CustomerSearchForm;
