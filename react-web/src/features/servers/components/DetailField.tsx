import React, { type ReactNode } from 'react';
import { Box, Typography, TextField, useTheme, type Theme } from '@mui/material';

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    isMultiline?: boolean;
    name?: string;
    required?: boolean;
    error?: boolean;
    shakeKey?: number;
    onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

export const getCommonTextFieldStyles = (isEditing: boolean, theme: Theme) => ({
    transition: theme.transitions.create(['background-color', 'border-color'], {
        duration: theme.transitions.duration.short,
    }),
    ...(!isEditing && {
        '& .MuiOutlinedInput-root': {
            backgroundColor: 'transparent',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
            paddingRight: 0,
        },
        '& .MuiInputBase-input': {
            cursor: 'default',
            color: theme.palette.text.primary,
            WebkitTextFillColor: theme.palette.text.primary,
        },
        '& .MuiInputAdornment-root': {
            marginLeft: 0.5,
            '& .MuiTypography-root': {
                color: theme.palette.text.primary,
            }
        }
    }),
});

/**
 * 详情字段组件（优化：使用 React.memo 减少重绘）
 */
const DetailField = React.memo(({ label, value, isEditing, isMultiline = false, required = false, error = false, shakeKey, name, onChange }: DetailFieldProps) => {
    const theme = useTheme();
    return (
        <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                {label}
                {required && isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
            </Typography>
            <TextField
                fullWidth
                error={error}
                multiline={isMultiline}
                minRows={isMultiline ? 3 : 1}
                variant="outlined"
                size="small"
                name={isEditing ? name : undefined}
                value={value || ''}
                onChange={onChange}
                InputProps={{ readOnly: !isEditing }}
                sx={(theme: Theme) => ({
                    ...getCommonTextFieldStyles(isEditing, theme),
                    ...(error && {
                        animation: `shake-${shakeKey || 'default'} 0.4s 1 linear`,
                        [`@keyframes shake-${shakeKey || 'default'}`]: {
                            '0%': { transform: 'translate(3px, 0)' },
                            '25%': { transform: 'translate(-3px, 0)' },
                            '50%': { transform: 'translate(3px, 0)' },
                            '75%': { transform: 'translate(-3px, 0)' },
                            '100%': { transform: 'translate(0, 0)' },
                        }
                    })
                })}
            />
        </Box>
    );
});

DetailField.displayName = 'DetailField';

export default DetailField;
