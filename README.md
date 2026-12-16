# PropertyOS Frontend

Next.js App Router, TypeScript, Tailwind CSS v4, dan TanStack Query. Route berada di `src/app`. Dashboard tenant dan platform memiliki permission masing-masing. Modul dipisah di `src/features`, komponen bersama di `src/components`, dan client HTTP serta sesi di `src/lib`. Tema terang, gelap, dan sistem memakai token di `src/app/globals.css`.

## Jalankan lokal

1. Siapkan database dan jalankan API mengikuti panduan di [README backend](../apartemen-backend/README.md).
2. Gunakan Node 22 dan jalankan:

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Buka [http://localhost:5180](http://localhost:5180). Next.js meneruskan `/api/v1/*` ke backend melalui `API_ORIGIN`. Untuk build produksi lokal, jalankan `npm run build` lalu `npm start`. Jalankan `npm run typecheck` untuk memeriksa tipe.
