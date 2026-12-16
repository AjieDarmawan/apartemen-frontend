import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ArrowRight, Building2, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { ApiError } from '../../lib/api';

// Hanya untuk lingkungan dev/staging (akun dari seed backend).
const DEMO = import.meta.env.DEV ? [
  { email: 'rina@mawar.test', title: 'Receptionist', desc: 'Rina · Apartemen Mawar — operasional harian' },
  { email: 'admin@mawar.test', title: 'Tenant Administrator', desc: 'Ratih · Apartemen Mawar — semua modul' },
  { email: 'superadmin@tip.test', title: 'TIP Super Admin', desc: 'Kelola tenant SaaS, paket & monitoring' },
] : [];
const DEMO_PASSWORD = 'Demo12345!';

export function LoginPage() {
  const { user, login } = useAuth();
  const { theme, cycle, label } = useTheme();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.scope === 'PLATFORM' ? '/platform' : '/dasbor'} replace />;

  const doLogin = async (e: string, p: string) => {
    setBusy(true); setError('');
    try {
      const u = await login(e, p);
      nav(u.scope === 'PLATFORM' ? '/platform' : '/dasbor', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak dapat terhubung ke server');
    } finally { setBusy(false); }
  };
  const submit = (ev: FormEvent) => { ev.preventDefault(); void doLogin(email, password); };
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <div className="login">
      <section className="lhero">
        <div className="brand" style={{ padding: 0 }}><i><Building2 size={20} /></i>PropertyOS</div>
        <h1>Satu meja depan untuk seluruh apartemen Anda.</h1>
        <p>Booking, check-in, check-out, pembayaran dan deposit dalam satu layar — dibangun untuk receptionist, dikelola TIP untuk banyak pengelola apartemen.</p>
      </section>
      <section className="lform" style={{ position: 'relative' }}>
        <button className="ib lthm" onClick={cycle} aria-label={label} title={label}><ThemeIcon size={19} /></button>
        <h2 style={{ fontSize: 26 }}>Masuk</h2>
        <form onSubmit={submit} className="form" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
          <label>Email<input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {error && <div className="alert" style={{ ['--c' as string]: 'var(--red)', margin: 0 }} role="alert">{error}</div>}
          <button className="btn p" disabled={busy} type="submit">{busy ? 'Memproses…' : 'Masuk'}</button>
        </form>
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
