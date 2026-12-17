'use client';

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';

/** Data URL QR; untuk dokumen cetak dibuat dulu sebelum dialog print dibuka agar gambarnya pasti ada. */
export const qrDataUrl = (value: string, size = 160) => QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: 'M' });

/**
 * Isi QR lokasi patroli: tautan ke halaman pindai. Dipindai dengan kamera HP biasa pun langsung membuka aplikasi.
 * NEXT_PUBLIC_APP_URL = alamat aplikasi yang bisa dibuka dari HP (mis. https://rent.mkasir.id); bawaan: alamat halaman ini.
 */
export const patrolUrl = (code: string) => `${(process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(/\/$/, '')}/patroli/scan?c=${encodeURIComponent(code)}`;

/** Ambil kode dari hasil pindai: tautan berparameter ?c= (QR patroli) atau teks kode biasa. */
export function extractCode(raw: string) {
  const text = raw.trim();
  if (!/^https?:\/\//i.test(text)) return text.toUpperCase();
  try {
    return (new URL(text).searchParams.get('c') ?? '').toUpperCase();
  } catch {
    return '';
  }
}

/** QR dari teks pendek (kode kartu tamu / lokasi patroli), dirender sebagai gambar agar ikut tercetak. */
export function QrCode({ value, size = 160 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    void qrDataUrl(value, size).then((url) => { if (active) setSrc(url); });
    return () => { active = false; };
  }, [value, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} width={size} height={size} alt={`QR ${value}`} /> : <span style={{ display: 'inline-block', width: size, height: size }} />;
}

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global { interface Window { BarcodeDetector?: new (options: { formats: string[] }) => Detector } }

/** Kamera bisa dipakai: butuh HTTPS (atau localhost) dan browser yang mendukung. Dicek setelah mount agar render server = browser. */
export function useCameraAvailable() {
  const [state, setState] = useState<'checking' | 'ok' | 'insecure' | 'none'>('checking');
  useEffect(() => {
    setState(!window.isSecureContext ? 'insecure' : typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'ok' : 'none');
  }, []);
  return state;
}

/**
 * Pemindai QR dari kamera belakang. Pakai BarcodeDetector bawaan browser (Chrome Android) bila ada,
 * selain itu (Safari iPhone, dll.) membaca frame dengan jsQR.
 */
export function QrScanner({ onResult, onError }: { onResult: (raw: string) => void; onError: (message: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const handlers = useRef({ onResult, onError });
  useEffect(() => { handlers.current = { onResult, onError }; }, [onResult, onError]);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    async function read(source: HTMLVideoElement) {
      if (detector) {
        const [found] = await detector.detect(source);
        return found?.rawValue ?? null;
      }
      if (!context || !source.videoWidth) return null;
      // Perkecil frame supaya cepat di HP; QR yang dicetak cukup besar untuk terbaca di 640 px.
      const scale = Math.min(1, 640 / source.videoWidth);
      canvas.width = Math.round(source.videoWidth * scale);
      canvas.height = Math.round(source.videoHeight * scale);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      return jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
    }

    const tick = async () => {
      if (stopped || !video.current) return;
      try {
        const value = await read(video.current);
        if (value) { handlers.current.onResult(value); return; }
      } catch { /* frame belum siap */ }
      timer = setTimeout(tick, 220);
    };

    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then((media) => {
      stream = media;
      if (stopped || !video.current) { media.getTracks().forEach((track) => track.stop()); return; }
      video.current.srcObject = media;
      void video.current.play().then(tick, tick);
    }).catch(() => handlers.current.onError('Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau ketik kodenya.'));

    return () => { stopped = true; if (timer) clearTimeout(timer); stream?.getTracks().forEach((track) => track.stop()); };
  }, []);

  return <div className="qr-scanner">
    <video ref={video} muted playsInline />
    <span className="qr-frame" aria-hidden />
  </div>;
}

/**
 * Kolom kode dengan pemindai kamera. Tanpa kamera, kode tetap bisa diketik
 * atau dipindai dengan scanner USB (mengetik + Enter).
 */
export function CodeInput({ onCode, label = 'Kode', placeholder = 'Pindai QR atau ketik kode', pending = false, withCamera = true }: { onCode: (code: string) => void; label?: string; placeholder?: string; pending?: boolean; withCamera?: boolean }) {
  const [value, setValue] = useState('');
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState('');
  const camera = useCameraAvailable();

  return <div className="space-y-2">
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); const code = extractCode(value); if (code) { onCode(code); setValue(''); } }}>
      <label className="grow">{label}<input value={value} onChange={(event) => setValue(event.target.value)} placeholder={placeholder} maxLength={200} autoCapitalize="characters" autoComplete="off" /></label>
      <button className="btn p" disabled={pending || !value.trim()} type="submit">Cari</button>
      {withCamera && camera === 'ok' && <button className="btn" type="button" onClick={() => { setProblem(''); setScanning((on) => !on); }}>{scanning ? 'Tutup kamera' : 'Pindai kamera'}</button>}
    </form>
    {scanning && <QrScanner onResult={(raw) => { setScanning(false); const code = extractCode(raw); if (code) onCode(code); }} onError={(message) => { setScanning(false); setProblem(message); }} />}
    {problem && <p className="text-sm text-danger">{problem}</p>}
  </div>;
}
