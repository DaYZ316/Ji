const backendOrigin = process.env.BACKEND_ORIGIN

if (!backendOrigin) {
  throw new Error('请在 Vercel 设置 BACKEND_ORIGIN 为 Render 后端的 HTTPS 地址，然后重新部署。')
}

const backend = new URL(backendOrigin)
if (
  backend.protocol !== 'https:' ||
  backend.username || backend.password ||
  backend.pathname !== '/' || backend.search || backend.hash
) {
  throw new Error('BACKEND_ORIGIN 必须是 HTTPS 源地址，不能包含凭据、路径、查询参数或片段。')
}

export const config = {
  framework: 'vite',
  installCommand: 'corepack pnpm install --frozen-lockfile',
  buildCommand: 'corepack pnpm build',
  outputDirectory: 'dist',
  git: { deploymentEnabled: false },
  rewrites: [
    { source: '/api/:path*', destination: `${backend.origin}/api/:path*` },
    { source: '/actuator/health', destination: `${backend.origin}/actuator/health` },
    { source: '/actuator/health/liveness', destination: `${backend.origin}/actuator/health/liveness` },
    { source: '/(.*)', destination: '/index.html' },
  ],
}
