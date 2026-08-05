/**
 * @file src/app/layout.tsx
 * @description 根布局组件。
 * @modification
 *   - [修复]: 移除 `next/font/google`，改用 `next/font/local` 加载本地字体文件。
 *     这解决了由于网络问题导致无法从 Google Fonts 下载字体而产生的构建/运行错误。
 */
/**
 * @file src/app/layout.tsx
 * @description 应用程序的根布局文件，负责初始化 Providers（React Query, MUI Theme, AuthContext 等）以及设置 HTML/Body 的基础结构。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
import type { Metadata } from "next";
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import theme from '@/theme';
import { Providers } from './providers';
import './globals.css';
import logo from '@/assets/logo.svg';

// 加载本地 Roboto 字体、Noto Sans SC 字体和 Roboto Mono 字体
// 现在通过 globals.css 中的 @font-face 规则直接加载 public/fonts 下的静态资源
// 以确保网页端与打印端字体加载策略一致，避免变量覆盖问题

export const metadata: Metadata = {
  title: "运维信息表",
  description: "OpsBoard Web Application",
  icons: {
    icon: logo.src,
  }
};

const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <html lang="zh" suppressHydrationWarning>
      <body>
        <AppRouterCacheProvider>
          <ThemeProvider theme={theme}>
            <CssBaseline />
            <Providers>
              {children}
            </Providers>
          </ThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}

export default RootLayout;
