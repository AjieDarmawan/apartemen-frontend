'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
<<<<<<< HEAD
import { Building2, Moon, Sun } from 'lucide-react';
=======
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { BrandMark, BrandWordmark } from '@/components/Brand';
>>>>>>> 1034ef2f53e11e12decb988a3313b69ee9664c7c
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { ApiError } from '../../lib/api';

export function LoginPage() {
  const { user, login } = useAuth();
  const { theme, cycle, label } = useTheme();
  const router = useRouter();
  const from = useSearchParams().get('from');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
<<<<<<< HEAD
        <div className="brand" style={{ padding: 0 }}><i><Building2 size={20} /></i>PropertyOS</div>
        <h1>Manajemen properti</h1>
        <p>Pantau okupansi, kelola tarif, dan periksa pembayaran sewa di seluruh properti Anda.</p>
=======
        <div className="brand" style={{ padding: 0 }}><span className="mark-tile"><BrandMark size={48} /></span><BrandWordmark size={28} onDark /></div>
        <h1>Satu meja depan untuk seluruh apartemen Anda.</h1>
        <p>Booking, check-in, check-out, pembayaran dan deposit dalam satu layar — dibangun untuk receptionist, dikelola TIP untuk banyak pengelola apartemen.</p>
>>>>>>> 1034ef2f53e11e12decb988a3313b69ee9664c7c
      </section>
      <section className="lform" style={{ position: 'relative' }}>
        <button className="ib lthm" onClick={cycle} aria-label={label} title={label}><ThemeIcon size={19} /></button>
        <h2 style={{ fontSize: 26 }}>Masuk ke dashboard</h2>
        <p className="sub">Gunakan akun internal pemilik, admin, atau staf.</p>
        <form onSubmit={submit} className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
          <label>Email<input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {error && <div className="alert" style={{ ['--c' as string]: 'var(--red)', margin: 0 }} role="alert">{error}</div>}
          <button className="btn p" disabled={busy} type="submit">{busy ? 'Memproses…' : 'Masuk'}</button>
        </form>
      </section>
    </div>
  );
}
