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
  // [Fix]: 禁用 dev server 的自动尾斜杠 308 跳转。
  //   trailingSlash:true 会让 /api/auth/login 先 308 跳到 /api/auth/login/，
  //   浏览器 fetch 跟随 308 时丢失 POST body 与加密头 → 后端 500。
  //   skipTrailingSlashRedirect 仅跳过 dev 的跳转，不影响 next build 导出的目录结构。
  skipTrailingSlashRedirect: true,
  images: {
    unoptimized: true,
  },
  // 注意：rewrites 在 output: 'export' 模式下不生效，仅在 `next dev` 时生效
  // 这对于本地开发非常重要
  // [Fix]: 使用 beforeFiles 阶段，确保 API 请求在 trailingSlash 跳转之前被代理。
  //   否则 trailingSlash:true 会先对 /api/auth/login 发 308 跳转到 /api/auth/login/，
  //   浏览器 fetch 跟随 308 时会丢失 POST body 与自定义加密头 (X-AES-Key-Encrypted)，
  //   导致后端收到被破坏的请求并返回 500 Internal Server Error。
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: 'http://localhost:8080/api/:path*', // 代理到 Go 后端
        },
      ],
    };
  },
};

module.exports = nextConfig;
