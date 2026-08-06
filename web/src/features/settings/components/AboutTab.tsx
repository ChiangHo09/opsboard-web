/**
 * @file src/features/settings/components/AboutTab.tsx
 * @description 关于标签页组件。
 * @modification
 *   - [Content]: 完善页面内容。
 */
import { Box, Typography, Card, CardContent, Divider, Chip, Stack, Avatar, useTheme, Grid } from '@mui/material';
import { Code as CodeIcon, Info as InfoIcon } from '@mui/icons-material';
import { motion } from 'framer-motion';
import type { JSX } from 'react';
import logoSrc from '@/assets/logo.svg';
import { pageVariants, pageTransition } from '@/utils/animations';

interface AboutTabProps {
    latestVersion?: string;
}

const MotionBox = motion(Box);

const AboutTab = ({ latestVersion }: AboutTabProps): JSX.Element => {
    const theme = useTheme();
    const techStack = [
        { name: 'React', version: '19' },
        { name: 'Next.js', version: '15' },
        { name: 'TypeScript', version: '5' },
        { name: 'MUI', version: '5' },
        { name: '@tanstack/react-query', version: '5' },
        { name: 'Tailwind CSS', version: '4' },
        { name: 'TipTap', version: '3' },
        { name: 'GoFrame', version: 'v2' },
        { name: 'Go', version: '1.25+' },
        { name: 'MySQL', version: '8' },
    ];

    return (
        <MotionBox
            variants={pageVariants}
            initial="initial"
            animate="animate"
            transition={pageTransition}
            sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}
        >
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    mb: 5,
                    textAlign: 'center',
                    pt: 2,
                }}
            >
                <Avatar
                    src={logoSrc.src}
                    alt="OpsBoard Logo"
                    sx={{
                        width: 88,
                        height: 88,
                        mb: 2.5,
                        bgcolor: 'transparent',
                        p: 1.5,
                    }}
                    variant="square"
                />
                <Typography
                    variant="h4"
                    component="h1"
                    sx={{ fontWeight: 700, letterSpacing: '-0.02em', mb: 0.5 }}
                >
                    运维信息表
                </Typography>
                <Typography
                    variant="body1"
                    color="text.secondary"
                    sx={{ maxWidth: 500, mb: 2.5 }}
                >
                    你知道的，懒才是第一生产力
                </Typography>
                <Chip
                    label={`${latestVersion || 'Dev'}`}
                    color="primary"
                    size="small"
                    sx={{ fontWeight: 600, px: 0.5 }}
                />
            </Box>

            <Box
                sx={{
                    border: `1px solid ${theme.palette.divider}`,
                    borderRadius: '16px',
                    p: 3,
                    bgcolor: 'background.paper',
                }}
            >
                <Grid container spacing={3}>
                    <Grid item xs={12}>
                        <Card variant="outlined" sx={{ borderRadius: '12px' }}>
                            <CardContent sx={{ p: 3 }}>
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                    <InfoIcon sx={{ color: theme.palette.primary.main, fontSize: 22 }} />
                                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                        项目信息
                                    </Typography>
                                </Stack>
                                <Divider sx={{ mb: 2.5 }} />
                                <Grid container spacing={2}>
                                    <Grid item xs={12} sm={4}>
                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, letterSpacing: '0.05em' }}>
                                            开发团队
                                        </Typography>
                                        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 500 }}>
                                            OpsBoard Dev Team
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={12} sm={4}>
                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, letterSpacing: '0.05em' }}>
                                            核心开发者
                                        </Typography>
                                        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 500 }}>
                                            jianghe
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={12} sm={4}>
                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, letterSpacing: '0.05em' }}>
                                            构建时间
                                        </Typography>
                                        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 500 }}>
                                            {new Date().toLocaleDateString()}
                                        </Typography>
                                    </Grid>
                                </Grid>
                            </CardContent>
                        </Card>
                    </Grid>

                    <Grid item xs={12}>
                        <Card variant="outlined" sx={{ borderRadius: '12px' }}>
                            <CardContent sx={{ p: 3 }}>
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                    <CodeIcon sx={{ color: theme.palette.secondary.main, fontSize: 22 }} />
                                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                        技术栈
                                    </Typography>
                                </Stack>
                                <Divider sx={{ mb: 2.5 }} />
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                    {techStack.map((tech) => (
                                        <Chip
                                            key={tech.name}
                                            label={`${tech.name} ${tech.version}`}
                                            variant="outlined"
                                            size="small"
                                            sx={{
                                                borderRadius: '8px',
                                                fontWeight: 500,
                                                height: 28,
                                            }}
                                        />
                                    ))}
                                </Box>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>
            </Box>
        </MotionBox>
    );
};

export default AboutTab;
