# PropertyOS — Frontend

Vite + React 19 + TypeScript + TanStack Query + Tailwind v4. Tampilan mengikuti prototipe di `prototype/index.html` di repo [apartemen-backend](https://github.com/AjieDarmawan/apartemen-backend).

## Menjalankan
```bash
nvm use
npm install
npm run dev        # http://localhost:5180
```
Backend harus jalan di http://localhost:4100 (lihat `../backend/README.md`). Vite mem-proxy `/api` ke sana, jadi tidak perlu setting CORS saat dev.

Di mode dev, halaman login menampilkan tombol akun demo (password `Demo12345!`).

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck + build produksi ke `dist/` |
| `npm run typecheck` | Cek TypeScript |

## Struktur
```
src/lib/          api client (token di memori + refresh cookie), auth, theme, format
src/components/   AppShell (sidebar, topbar), menu per role, komponen UI
src/features/     auth, dashboard, units, platform, misc
src/routes.tsx    routing + guard scope & permission
```
