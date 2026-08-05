/**
 * @file src/features/settings/components/UserSearchForm.tsx
 * @description 用户搜索表单组件。
 * @modification
 *   - [New]: 创建搜索表单，支持用户名、昵称搜索。
 */
'use client';

import { type JSX } from 'react';
import { Box, TextField, Stack } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface UserSearchValues {
    [key: string]: string | undefined;
    uuid?: string;
    username?: string;
    nickname?: string;
}

interface UserSearchFormProps {
    values: UserSearchValues;
    onChange: (values: UserSearchValues) => void;
    onSearch: () => void;
    onReset: () => void;
}

const UserSearchForm = ({ values, onChange, onSearch, onReset }: UserSearchFormProps): JSX.Element => {
    // 使用通用 Hook 处理输入逻辑
    const { getFieldProps } = useCompositionInput(values, onChange);
    const handleKeyDown = useEnterSubmit(onSearch);

    return (
        <Stack spacing={2} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1, mr: -1 }}>
                <TextField
                    fullWidth
                    margin="normal"
                    label="UUID"
                    variant="outlined"
                    {...getFieldProps('uuid')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="登录账号"
                    variant="outlined"
                    {...getFieldProps('username')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="显示名称"
                    variant="outlined"
                    {...getFieldProps('nickname')}
                    onKeyDown={handleKeyDown}
                />
            </Box>
            <SearchFormButtons onSearch={onSearch} onReset={onReset} />
        </Stack>
    );
};

export default UserSearchForm;
