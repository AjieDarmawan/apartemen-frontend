'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, TriangleAlert, X, type LucideIcon } from 'lucide-react';

export const cssVar = (v: string) => ({ ['--c' as string]: `var(${v})` }) as CSSProperties;

export function Chip({ color, children }: { color: string; children: ReactNode }) {
  return <span className="chip" style={cssVar(color)}>{children}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ph">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

/** Angka menghitung naik ke nilainya: 12, "35%", "Rp1.250.000". Isi lain tampil apa adanya. */
export function CountUp({ value }: { value: ReactNode }) {
  const match = typeof value === 'number' || typeof value === 'string' ? /^(\D*)(\d{1,3}(?:\.\d{3})+|\d+)(%?)$/.exec(String(value)) : null;
  const target = match ? Number(match[2]!.replaceAll('.', '')) : 0;
  const [shown, setShown] = useState<number | null>(0);
  const from = useRef(0);
  useEffect(() => {
    if (!match || reduced() || document.hidden) { setShown(null); from.current = target; return; }
    const begin = from.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 450);
      from.current = Math.round(begin + (target - begin) * (1 - (1 - t) ** 3));
      setShown(t < 1 ? from.current : null);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, !match]);
  if (!match || shown === null) return value;
  const text = match[2]!.includes('.') ? shown.toLocaleString('id-ID') : shown;
  return <><span className="sr-only">{value}</span><span aria-hidden>{match[1]}{text}{match[3]}</span></>;
}

export function Kpi({ label, value, sub, color, icon: Icon }: { label: string; value: ReactNode; sub?: ReactNode; color?: string; icon: LucideIcon }) {
  return (
    <div className="kpi" style={color ? ({ ['--k' as string]: `var(${color})` } as CSSProperties) : undefined}>
      <span>{label}</span>
      <i><Icon size={18} className="ic" aria-hidden /></i>
      <b><CountUp value={value} /></b>
      {sub && <small>{sub}</small>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = '' }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && <header><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{actions}</header>}
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

export function Loading({ label = 'Memuat…' }: { label?: string }) {
  return <div className="skel" role="status">
    <span className="sr-only">{label}</span>
    {[62, 48, 70, 55].map((width) => <div key={width} aria-hidden><i /><span><b style={{ width: `${width}%` }} /><b style={{ width: `${width * 0.6}%` }} /></span></div>)}
  </div>;
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="alert" style={cssVar('--red')} role="alert">
      <TriangleAlert size={18} className="ic" />
      <div>{error instanceof Error ? error.message : 'Gagal memuat data'} {retry && <button className="btn s" onClick={retry}>Coba lagi</button>}</div>
    </div>
  );
}

const OUT = 150;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface ModalContent { title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode }

/**
 * Dialog di tengah layar; `side` = panel samping kanan untuk form input (daftar tetap terlihat di belakangnya).
 * Menutup lewat X, Escape, atau klik di luar bertanya dulu bila form di dalamnya sudah diisi.
 */
export function Modal({ open, title, onClose, children, footer, wide, side, description }: ModalContent & { open: boolean; onClose: () => void; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Isi terakhir tetap tampil selama animasi tutup; pemanggil biasanya sudah mengosongkan datanya.
  const kept = useRef<ModalContent | null>(null);
  if (open) kept.current = { title, description, children, footer };
  const [mounted, setMounted] = useState(open);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      d.classList.remove('closing');
      d.inert = false;
      if (!d.open) d.showModal();
      setMounted(true); setDirty(false); setAsking(false);
      return;
    }
    if (!d.open) return;
    d.classList.add('closing');
    d.inert = true;
    const timer = setTimeout(() => { d.classList.remove('closing'); d.close(); kept.current = null; setMounted(false); }, reduced() ? 0 : OUT);
    return () => clearTimeout(timer);
  }, [open]);

  const leave = () => { if (dirty) setAsking(true); else onClose(); };
  const content = kept.current;
  return (
    <dialog ref={ref} className={side ? 'drawer' : undefined} onCancel={(event) => { if (event.target !== ref.current) return; event.preventDefault(); leave(); }} onClick={(e) => e.target === ref.current && leave()}
      onInput={(event) => { const field = event.target as HTMLInputElement; if (field.form && field.type !== 'search') setDirty(true); }} onSubmit={() => setDirty(false)} style={wide && !side ? { width: 'min(980px, calc(100vw - 24px))' } : undefined}>
      {(open || mounted) && content && (
        <>
          <div className="mh"><div><h2>{content.title}</h2>{content.description && <p className="mh-sub">{content.description}</p>}</div><button type="button" className="ib" onClick={leave} aria-label="Tutup"><X size={18} /></button></div>
          <div className="mb">{content.children}</div>
          {content.footer && <div className="mf">{content.footer}</div>}
          {asking && <div className="m-ask" role="alertdialog" aria-label="Isian belum disimpan">
            <p><b>Buang isian ini?</b> Yang sudah diisi belum disimpan.</p>
            <div><button type="button" className="btn s" autoFocus onClick={() => setAsking(false)}>Lanjut mengisi</button><button type="button" className="btn s danger" onClick={onClose}>Buang</button></div>
          </div>}
        </>
      )}
    </dialog>
  );
}

interface ToastState { msg: string; error?: boolean; id: number }
const ToastCtx = createContext<(msg: string, error?: boolean) => void>(() => undefined);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<ToastState | null>(null);
  const show = useCallback((msg: string, error?: boolean) => setT({ msg, error, id: Date.now() }), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && <Toast key={t.id} toast={t} onDone={() => setT((now) => (now?.id === t.id ? null : now))} />}
    </ToastCtx.Provider>
  );
}

function Toast({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  // popover = lapisan teratas, jadi tetap terlihat di atas dialog yang sedang terbuka.
  useEffect(() => { if (!ref.current?.matches(':popover-open')) ref.current?.showPopover?.(); }, []);
  useEffect(() => {
    const timer = setTimeout(() => setLeaving(true), toast.error ? 6000 : 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => done.current(), reduced() ? 0 : OUT);
    return () => clearTimeout(timer);
  }, [leaving]);
  return <div ref={ref} popover="manual" className={`toast${toast.error ? ' err' : ''}${leaving ? ' leaving' : ''}`} role={toast.error ? 'alert' : 'status'}>
    {toast.error ? <TriangleAlert size={18} className="ic" /> : <Check size={18} className="ic" />}<span>{toast.msg}</span>
  </div>;
}
export const useToast = () => useContext(ToastCtx);
