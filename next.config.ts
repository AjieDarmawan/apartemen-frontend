import type { NextConfig } from 'next';

const apiOrigin = process.env.API_ORIGIN ?? 'http://127.0.0.1:4100';

const config: NextConfig = {
  devIndicators: false,
  // Izinkan akses mode dev lewat tunnel (ngrok / Cloudflare).
  allowedDevOrigins: ['*.ngrok-free.app', '*.ngrok-free.dev', '*.ngrok.app', '*.trycloudflare.com', '*.loca.lt'],
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` }];
  },
};

export default config;
