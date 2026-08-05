/**
 * @file src/features/settings/components/AboutTab.tsx
 * @description 关于标签页组件。
 * @modification
 *   - [Content]: 完善页面内容。
 */
import { Box, Typography, Card, CardContent, Grid, Divider, Chip, Stack, Avatar } from '@mui/material';
import {
    Code as CodeIcon,
    BugReport as BugReportIcon,
    Info as InfoIcon
} from '@mui/icons-material';
import type { JSX } from 'react';
import logoSrc from '@/assets/logo.svg';

/**
 * AboutTab 组件属性接口定义
 */
interface AboutTabProps {
    /** 
     * latestVersion: 最新版本号字符串
     */
    latestVersion?: string;
}

/**
 * AboutTab 组件
 */
const AboutTab = ({ latestVersion }: AboutTabProps): JSX.Element => {
    const techStack = [
        { name: 'React', version: '18' },
        { name: 'Next.js', version: '14' },
        { name: 'TypeScript', version: '5' },
        { name: 'MUI', version: '5' },
        { name: 'GoFrame', version: 'v2' },
        { name: 'Golang', version: '1.21+' },
    ];

    return (
        <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
            {/* 头部信息：Logo 与应用名 */}
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 4, textAlign: 'center' }}>
                <Avatar
                    src={logoSrc.src}
                    alt="OpsBoard Logo"
                    sx={{ width: 80, height: 80, mb: 2, bgcolor: 'transparent' }}
                    variant="square"
                />
                <Typography variant="h4" component="h1" gutterBottom fontWeight="bold">
                    运维信息表
                </Typography>
                <Typography variant="subtitle1" color="text.secondary" sx={{ maxWidth: 600 }}>
                    你知道的，懒才是第一生产力
                </Typography>
                <Chip
                    label={`${latestVersion || 'Dev'}`}
                    color="primary"
                    size="small"
                    sx={{ mt: 2, fontWeight: 'bold' }}
                />
            </Box>

            <Grid container spacing={3}>
                {/* 项目信息卡片 */}
                <Grid item xs={12}>
                    <Card variant="outlined">
                        <CardContent>
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                <InfoIcon color="primary" />
                                <Typography variant="h6">项目信息</Typography>
                            </Stack>
                            <Divider sx={{ mb: 2 }} />
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={4}>
                                    <Typography variant="subtitle2" color="text.secondary">开发团队</Typography>
                                    <Typography variant="body1">OpsBoard Dev Team</Typography>
                                </Grid>
                                <Grid item xs={12} sm={4}>
                                    <Typography variant="subtitle2" color="text.secondary">核心开发者</Typography>
                                    <Typography variant="body1">jianghe, Gemini</Typography>
                                </Grid>
                                <Grid item xs={12} sm={4}>
                                    <Typography variant="subtitle2" color="text.secondary">构建时间</Typography>
                                    <Typography variant="body1">{new Date().toLocaleDateString()}</Typography>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>

                {/* 技术栈卡片 */}
                <Grid item xs={12}>
                    <Card variant="outlined">
                        <CardContent>
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                <CodeIcon color="secondary" />
                                <Typography variant="h6">技术栈</Typography>
                            </Stack>
                            <Divider sx={{ mb: 2 }} />
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                {techStack.map((tech) => (
                                    <Chip
                                        key={tech.name}
                                        label={`${tech.name} ${tech.version}`}
                                        variant="outlined"
                                    />
                                ))}
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* 联系与反馈 */}
                <Grid item xs={12}>
                    <Card variant="outlined">
                        <CardContent>
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                <BugReportIcon color="error" />
                                <Typography variant="h6">项目地址与反馈</Typography>
                            </Stack>
                            <Divider sx={{ mb: 2 }} />
                            <Typography variant="body1">
                                请通过漂流瓶与开发者联系
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
};

export default AboutTab;
