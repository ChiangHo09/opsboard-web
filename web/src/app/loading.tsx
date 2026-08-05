/**
 * @file src/app/loading.tsx
 * @description 全局加载页面
 * @modification
 *   - [Next.js 适配]: 创建全局加载页面。
 */
import { Box, CircularProgress } from '@mui/material';

const Loading = () => {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
      }}
    >
      <CircularProgress />
    </Box>
  );
}

export default Loading;
