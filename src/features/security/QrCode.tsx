'use client';

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

/** Data URL QR; untuk dokumen cetak dibuat dulu sebelum dialog print dibuka agar gambarnya pasti ada. */
export const qrDataUrl = (value: string, size = 160) => QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: 'M' });

/** QR dari teks pendek (kode kartu tamu / titik patroli), dirender sebagai gambar agar ikut tercetak. */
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

/**
 * Kolom kode dengan pemindai kamera (BarcodeDetector bawaan browser, mis. Chrome di Android).
 * Tanpa dukungan kamera, kode tetap bisa diketik atau dipindai dengan scanner USB (mengetik + Enter).
 */
export function CodeInput({ onCode, label = 'Kode', placeholder = 'Pindai QR atau ketik kode', pending = false }: { onCode: (code: string) => void; label?: string; placeholder?: string; pending?: boolean }) {
  const [value, setValue] = useState('');
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const handler = useRef(onCode);
  useEffect(() => { handler.current = onCode; }, [onCode]);
  // Dicek setelah mount supaya render server dan browser sama.
  const [supported, setSupported] = useState(false);
  useEffect(() => { setSupported(!!window.BarcodeDetector && !!navigator.mediaDevices); }, []);

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const detector = new window.BarcodeDetector!({ formats: ['qr_code'] });
    const tick = async () => {
      if (stopped || !video.current) return;
      try {
        const [found] = await detector.detect(video.current);
        if (found?.rawValue) { setScanning(false); handler.current(found.rawValue.trim()); return; }
      } catch { /* frame belum siap */ }
      timer = setTimeout(tick, 250);
    };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((media) => {
      stream = media;
      if (stopped || !video.current) return;
      video.current.srcObject = media;
      void video.current.play();
      void tick();
    }).catch(() => { setProblem('Kamera tidak bisa dibuka. Ketik kodenya saja.'); setScanning(false); });
    return () => { stopped = true; if (timer) clearTimeout(timer); stream?.getTracks().forEach((track) => track.stop()); };
  }, [scanning]);

  return <div className="space-y-2">
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (value.trim()) { onCode(value.trim()); setValue(''); } }}>
      <label className="grow">{label}<input value={value} onChange={(event) => setValue(event.target.value.toUpperCase())} placeholder={placeholder} maxLength={20} autoCapitalize="characters" autoComplete="off" /></label>
      <button className="btn p" disabled={pending || !value.trim()} type="submit">Cari</button>
      {supported && <button className="btn" type="button" onClick={() => { setProblem(''); setScanning((on) => !on); }}>{scanning ? 'Tutup kamera' : 'Pindai kamera'}</button>}
    </form>
    {scanning && <video ref={video} muted playsInline className="w-full max-w-sm rounded-lg border" />}
    {problem && <p className="text-sm text-danger">{problem}</p>}
  </div>;
}
