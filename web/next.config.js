/**
 * @file next.config.js
 * @description Next.js 配置文件
 * @modification
 * - [Config]: 启用 output: 'export' 以生成静态资源，适配后端静态托管。
 * - [Config]: 禁用图片优化，因为静态导出模式不支持服务端图片优化。
 * - [Config]: 配置 rewrites 以支持开发环境下的 API 代理。
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  // 注意：rewrites 在 output: 'export' 模式下不生效，仅在 `next dev` 时生效
  // 这对于本地开发非常重要
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8080/api/:path*', // 代理到 Go 后端
      },
    ];
  },
};

module.exports = nextConfig;
