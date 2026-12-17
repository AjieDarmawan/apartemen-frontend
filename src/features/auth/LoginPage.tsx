'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Moon, Sun, Workflow } from 'lucide-react';
import { BrandMark, BrandWordmark } from '@/components/Brand';
import { RentalScene } from './RentalScene';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { ApiError } from '../../lib/api';

// Hanya untuk lingkungan dev/staging (akun dari seed backend).
// Domain email akun demo mengikuti isi database; seed terbaru memakai anwa.test.
const DEMO_DOMAIN = process.env.NEXT_PUBLIC_DEMO_DOMAIN || 'anwa.test';
const DEMO = (process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_DEMO === 'true') ? [
  { email: `admin@${DEMO_DOMAIN}`, title: 'Admin / Owner', desc: 'Ratih · semua menu' },
  { email: `bambang@${DEMO_DOMAIN}`, title: 'Supervisor (SPV)', desc: 'Bambang · operasional, properti, dan unit' },
  { email: `rina@${DEMO_DOMAIN}`, title: 'Resepsionis', desc: 'Rina · booking, check-in/out, dan pembayaran' },
  // Akun satpam baru ada di seed anwa.test.
  ...(DEMO_DOMAIN === 'anwa.test' ? [{ email: `agus@${DEMO_DOMAIN}`, title: 'Satpam', desc: 'Agus · pos jaga, patroli (pindai QR dari HP), kejadian' }] : []),
  { email: 'superadmin@tip.test', title: 'Admin TIP', desc: 'Kelola tenant SaaS, paket, dan monitoring' },
] : [];
const DEMO_PASSWORD = 'Demo12345!';

export function LoginPage() {
  const { user, login } = useAuth();
  const { theme, cycle, label } = useTheme();
  const router = useRouter();
  const from = useSearchParams().get('from');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!user) return;
    const home = user.scope === 'PLATFORM' ? '/platform' : '/dasbor';
    const matchesScope = from?.startsWith('/platform') === (user.scope === 'PLATFORM');
    router.replace(from && /^\/(?![\/\\])[^\\]*$/.test(from) && matchesScope ? from : home);
  }, [from, router, user]);

  const doLogin = async (e: string, p: string) => {
    setBusy(true); setError('');
    try {
      await login(e, p);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak dapat terhubung ke server');
    } finally { setBusy(false); }
  };
  const submit = (ev: FormEvent) => { ev.preventDefault(); void doLogin(email, password); };
  const ThemeIcon = theme === 'light' ? Sun : Moon;

  return (
    <div className="login">
      <section className="lhero">
        <div className="brand" style={{ padding: 0 }}><span className="mark-tile"><BrandMark size={48} /></span><BrandWordmark size={28} onDark /></div>
        <h1>Satu meja depan untuk seluruh apartemen Anda.</h1>
        <p>Booking, check-in, check-out, pembayaran dan deposit dalam satu layar — dibangun untuk receptionist, dikelola TIP untuk banyak pengelola apartemen.</p>
        <RentalScene />
      </section>
      <section className="lform" style={{ position: 'relative' }}>
        <button className="ib lthm" onClick={cycle} aria-label={label} title={label}><ThemeIcon size={19} /></button>
        <h2 style={{ fontSize: 26 }}>Masuk</h2>
        <form onSubmit={submit} className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
          <label>Email<input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label htmlFor="password">Password<span className="with-button"><input id="password" type={visible ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" className="ib" onClick={() => setVisible(!visible)} aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={visible}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
          {error && <div className="alert shake" style={{ ['--c' as string]: 'var(--red)', margin: 0 }} role="alert">{error}</div>}
          <button className="btn p" aria-busy={busy} disabled={busy} type="submit">{busy ? 'Memproses…' : 'Masuk'}</button>
        </form>
        <Link href="/alur-kerja" className="btn"><Workflow size={17} aria-hidden />Lihat fitur dan alur kerja</Link>
        {DEMO.length > 0 && <>
          <p className="sub" style={{ margin: '8px 0 0' }}>Akun demo (data seed, password {DEMO_PASSWORD})</p>
          {DEMO.map((a) => (
            <button key={a.email} className="acct" disabled={busy} onClick={() => doLogin(a.email, DEMO_PASSWORD)}>
              <span className="av">{a.title.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
              <span><b>{a.title}</b><span>{a.desc}</span></span><ArrowRight size={18} className="ic" />
            </button>
          ))}
        </>}
      </section>
    </div>
  );
}
