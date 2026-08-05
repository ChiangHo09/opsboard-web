/**
 * @file src/app/not-found.tsx
 * @description 404 页面，支持根据用户登录状态智能跳转。
 * @modification
 *   - [Fix]: 使用 dynamic import 禁用 SSR，解决静态导出时的 "Element type is invalid" 错误。
 */
'use client';

import { Box, Typography, Button } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

const NotFound = () => {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const handleBackHome = () => {
    if (isAuthenticated) {
      router.replace('/app/dashboard');
    } else {
      router.replace('/login');
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        width: '100vw',
        textAlign: 'center',
        p: 3,
        bgcolor: 'background.default',
        boxSizing: 'border-box'
      }}
    >
      <Typography
        variant="h1"
        color="primary"
        gutterBottom
        sx={{
          fontWeight: 800,
          fontSize: { xs: '5rem', md: '7rem' },
          mb: 1
        }}
      >
        404
      </Typography>
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
        页面未找到
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4, maxWidth: '400px' }}>
        抱歉，您访问的页面不存在或已被移动。
      </Typography>
      <Button
        variant="contained"
        size="large"
        onClick={handleBackHome}
        sx={{
          px: 6,
          py: 1.5,
          borderRadius: 4,
          textTransform: 'none',
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none'
          }
        }}
      >
        返回首页
      </Button>
    </Box>
  );
}

export default NotFound;
