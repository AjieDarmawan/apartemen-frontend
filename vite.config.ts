import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// API di-proxy agar cookie refresh token (httpOnly, path /api/v1/auth) satu origin dengan aplikasi.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5180,
    strictPort: true,
    proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:4100', changeOrigin: false } },
  },
});
