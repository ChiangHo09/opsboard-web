/**
 * @file src/features/projects/components/ProjectSearchForm.tsx
 * @description 项目搜索表单组件。
 */
'use client';

import { type JSX } from 'react';
import { Box, TextField, Stack, MenuItem } from '@mui/material';
import SearchFormButtons from '@/components/ui/SearchFormButtons';
import { useEnterSubmit } from '@/hooks/useEnterSubmit';
import { useCompositionInput } from '@/hooks/useCompositionInput';

export interface ProjectSearchValues {
    [key: string]: string;
    customerName: string;
    projectName: string;
    deploymentType: string;
}

interface ProjectSearchFormProps {
    values: ProjectSearchValues;
    onChange: (values: ProjectSearchValues) => void;
    onSearch: () => void;
    onReset?: () => void;
}

const ProjectSearchForm = ({ values, onChange, onSearch, onReset }: ProjectSearchFormProps): JSX.Element => {
    const { getFieldProps, handleInputChange } = useCompositionInput(values, onChange);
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
                    label="项目名称"
                    variant="outlined"
                    {...getFieldProps('projectName')}
                    onKeyDown={handleKeyDown}
                />
                <TextField
                    fullWidth
                    select
                    margin="normal"
                    label="部署类型"
                    value={values.deploymentType}
                    onChange={(e) => handleInputChange('deploymentType', e.target.value)}
                >
                    <MenuItem value="">全部</MenuItem>
                    <MenuItem value="network">网络版</MenuItem>
                    <MenuItem value="standalone">单机版</MenuItem>
                </TextField>
            </Box>
            <SearchFormButtons onSearch={onSearch} onReset={onReset} />
        </Stack>
    );
};

export default ProjectSearchForm;
