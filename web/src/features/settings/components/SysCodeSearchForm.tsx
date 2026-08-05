'use client';

import { type JSX } from 'react';
import { Box, TextField, Stack } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface SysCodeSearchValues {
    [key: string]: string | undefined;
    type?: string;
    name?: string;
    label?: string;
    value?: string;
}

interface SysCodeSearchFormProps {
    values: SysCodeSearchValues;
    onChange: (values: SysCodeSearchValues) => void;
    onSearch: () => void;
    onReset?: () => void;
}

const SysCodeSearchForm = ({ values, onChange, onSearch, onReset }: SysCodeSearchFormProps): JSX.Element => {
    const { getFieldProps } = useCompositionInput(values, onChange);
    const handleKeyDown = useEnterSubmit(onSearch);

    return (
        <Stack spacing={2} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1, mr: -1 }}>
                <TextField
                    fullWidth
                    margin="normal"
                    label="归属模块(Code Type)"
                    variant="outlined"
                    {...getFieldProps('type')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="模块别名"
                    variant="outlined"
                    {...getFieldProps('name')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="显示标签(Code Label)"
                    variant="outlined"
                    {...getFieldProps('label')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="存储键值(Code Value)"
                    variant="outlined"
                    {...getFieldProps('value')}
                    onKeyDown={handleKeyDown}
                />
            </Box>
            <SearchFormButtons onSearch={onSearch} onReset={onReset} />
        </Stack>
    );
};

export default SysCodeSearchForm;
