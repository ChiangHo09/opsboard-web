/**
 * @file src/components/ui/DetailHeader.tsx
 * @description 详情页通用头部组件，包含标题、关闭按钮和保存操作区。
 */
'use client';

import { type JSX } from 'react';
import { Box, Typography, IconButton, Button, CircularProgress } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SaveIcon from '@mui/icons-material/Save';

interface DetailHeaderProps {
    title: string;
    onClose: () => void;
    onSave?: () => void;
    isSaving?: boolean;
    saveLabel?: string;
    showSave?: boolean;
}

const DetailHeader = ({
    title,
    onClose,
    onSave,
    isSaving = false,
    saveLabel = '保存',
    showSave = true
}: DetailHeaderProps): JSX.Element => {
    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 3,
                py: 2,
                borderBottom: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <IconButton onClick={onClose} size="small" aria-label="关闭">
                    <CloseIcon />
                </IconButton>
                <Typography variant="h6" component="h1" sx={{ fontWeight: 600 }}>
                    {title}
                </Typography>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {showSave && onSave && (
                    <Button
                        variant="contained"
                        startIcon={isSaving ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
                        onClick={onSave}
                        disabled={isSaving}
                    >
                        {saveLabel}
                    </Button>
                )}
            </Box>
        </Box>
    );
};

export default DetailHeader;
