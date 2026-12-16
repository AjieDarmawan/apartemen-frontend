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

export function Kpi({ label, value, sub, color, icon: Icon }: { label: string; value: ReactNode; sub?: ReactNode; color?: string; icon: LucideIcon }) {
  return (
    <div className="kpi" style={color ? ({ ['--k' as string]: `var(${color})` } as CSSProperties) : undefined}>
      <span>{label}</span>
      <i><Icon size={18} className="ic" aria-hidden /></i>
      <b>{value}</b>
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
  return <div className="empty" role="status">{label}</div>;
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="alert" style={cssVar('--red')} role="alert">
      <TriangleAlert size={18} className="ic" />
      <div>{error instanceof Error ? error.message : 'Gagal memuat data'} {retry && <button className="btn s" onClick={retry}>Coba lagi</button>}</div>
    </div>
  );
}

/** Dialog di tengah layar; `side` = panel samping kanan untuk form input (daftar tetap terlihat di belakangnya). */
export function Modal({ open, title, onClose, children, footer, wide, side, description }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; side?: boolean; description?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={side ? 'drawer' : undefined} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()} style={wide && !side ? { width: 'min(980px, calc(100vw - 24px))' } : undefined}>
      {open && (
        <>
          <div className="mh"><div><h2>{title}</h2>{description && <p className="mh-sub">{description}</p>}</div><button className="ib" onClick={onClose} aria-label="Tutup"><X size={18} /></button></div>
          <div className="mb">{children}</div>
          {footer && <div className="mf">{footer}</div>}
        </>
      )}
    </dialog>
  );
}

const ToastCtx = createContext<(msg: string, error?: boolean) => void>(() => undefined);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ msg: string; error?: boolean; id: number } | null>(null);
  const show = useCallback((msg: string, error?: boolean) => setT({ msg, error, id: Date.now() }), []);
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(null), 3200); return () => clearTimeout(h); }, [t]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && <div key={t.id} className={`toast${t.error ? ' err' : ''}`} role="status">{t.error ? <TriangleAlert size={18} className="ic" /> : <Check size={18} className="ic" />}<span>{t.msg}</span></div>}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
