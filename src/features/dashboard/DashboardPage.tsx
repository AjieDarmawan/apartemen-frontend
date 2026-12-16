'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BedDouble, CalendarDays, DoorOpen, IdCard, LogIn, LogOut, Plus, Search, Users, Wrench, Sparkles } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { fd, initials, longDate } from '../../lib/format';
import { Card, Empty, ErrorState, Kpi, Loading, PageHeader } from '../../components/ui';
import { useUnits } from '../units/useUnits';
import { StatusLegend, UnitBoard } from '../units/UnitBoard';
import { UnitDialog } from '../units/UnitDialog';

const QUICK = [
  { to: '/booking/baru', permission: 'booking.create', label: 'Booking baru', icon: Plus }, { to: '/check-in', permission: 'checkin.process', label: 'Check-in', icon: LogIn }, { to: '/check-out', permission: 'checkout.process', label: 'Check-out', icon: LogOut },
  { to: '/unit', permission: 'unit.view', label: 'Cari unit', icon: Search }, { to: '/penyewa', permission: 'guest.view', label: 'Cari penyewa', icon: Users }, { to: '/tamu', permission: 'visitor.manage', label: 'Registrasi tamu', icon: IdCard },
  { to: '/maintenance', permission: 'maintenance.create', label: 'Maintenance ticket', icon: Wrench },
];

export function DashboardPage() {
  const { user, can } = useAuth();
  const q = useUnits();
  const [hl, setHl] = useState('');
  const [tab, setTab] = useState<'in' | 'out'>('in');
  const [open, setOpen] = useState<string | null>(null);
  const h = new Date().getHours();
  const greet = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  const today = q.data?.meta.today;
  const units = q.data?.units ?? [];
  const c = q.data?.meta.counts ?? {};
  const total = units.length;
  // Agenda dihitung dari booking aktif per unit (API check-in/out penuh hadir di M2)
  const checkIns = units.filter((u) => u.nextBooking && u.nextBooking.status === 'CONFIRMED' && u.nextBooking.startDate <= (today ?? ''));
  const checkOuts = units.filter((u) => u.currentBooking && u.currentBooking.endDate <= (today ?? ''));
  const expiring = units.filter((u) => u.currentBooking && today).map((u) => ({ u, d: Math.round((Date.parse(u.currentBooking!.endDate) - Date.parse(today!)) / 864e5) })).filter((x) => x.d >= 0 && x.d <= 7);

  return (
    <>
      <PageHeader title={`${greet}, ${user?.name.split(' ')[0]}`} subtitle={today ? `${longDate(today)} · ${user?.company?.name}` : user?.company?.name}
        actions={can('booking.create') && <Link className="btn p" href="/booking/baru"><Plus size={16} />Booking baru</Link>} />
      <div className="qa">{QUICK.filter((item) => can(item.permission)).map((x) => <Link key={x.to + x.label} href={x.to} className="qa-btn"><x.icon size={22} className="ic" />{x.label}</Link>)}</div>
      {q.isLoading && <Loading />}
      {q.error && <ErrorState error={q.error} retry={() => q.refetch()} />}
      {q.data && (
        <>
          <div className="kpis">
            <Kpi label="Total unit" value={total} sub={`${c.INACTIVE ?? 0} nonaktif`} icon={DoorOpen} />
            <Kpi label="Unit tersedia" value={c.AVAILABLE ?? 0} sub={`${Math.round(((c.AVAILABLE ?? 0) / Math.max(1, total)) * 100)}% dari total`} color="--pri" icon={DoorOpen} />
            <Kpi label="Unit terisi" value={c.OCCUPIED ?? 0} sub={`Okupansi ${Math.round(((c.OCCUPIED ?? 0) / Math.max(1, total)) * 100)}%`} color="--vio" icon={BedDouble} />
            <Kpi label="Check-in hari ini" value={checkIns.length} color="--blu" icon={LogIn} />
            <Kpi label="Check-out hari ini" value={checkOuts.length} color="--cya" icon={LogOut} />
            <Kpi label="Cleaning / maintenance" value={(c.CLEANING ?? 0) + (c.MAINTENANCE ?? 0)} color="--amb" icon={Sparkles} />
            <Kpi label="Sewa berakhir ≤ 7 hari" value={expiring.length} sub="perlu dihubungi" color="--red" icon={CalendarDays} />
          </div>
          <div className="grid g21">
            <Card title="Papan status unit" subtitle="Klik unit untuk detail · klik status untuk menyorot"
              actions={<StatusLegend counts={c} active={hl} onPick={(s) => setHl(hl === s ? '' : s)} />}>
              <UnitBoard units={units} highlight={hl ? (u) => u.status === hl : undefined} onOpen={setOpen} />
            </Card>
            <Card title="Agenda hari ini" subtitle={`${checkIns.length} check-in · ${checkOuts.length} check-out`}>
              <div className="tabs">
                <button className={tab === 'in' ? 'on' : ''} onClick={() => setTab('in')}>Check-in<span>{checkIns.length}</span></button>
                <button className={tab === 'out' ? 'on' : ''} onClick={() => setTab('out')}>Check-out<span>{checkOuts.length}</span></button>
              </div>
              <div className="list">
                {(tab === 'in' ? checkIns : checkOuts).map((u) => {
                  const b = tab === 'in' ? u.nextBooking! : u.currentBooking!;
                  const name = tab === 'out' ? u.currentBooking!.guestName : b.code;
                  return (
                    <div className="li" key={u.id}>
                      <span className="av">{initials(name)}</span>
                      <div className="t"><b>{name}</b><span>{u.number} · {u.unitType.name} · {tab === 'in' ? `mulai ${fd(u.nextBooking!.startDate)}` : `berakhir ${fd(u.currentBooking!.endDate)}`}</span></div>
                      <button className="btn s" onClick={() => setOpen(u.id)}>Lihat</button>
                    </div>
                  );
                })}
                {!(tab === 'in' ? checkIns : checkOuts).length && <Empty>Tidak ada jadwal</Empty>}
              </div>
            </Card>
          </div>
        </>
      )}
      <UnitDialog id={open} onClose={() => setOpen(null)} />
    </>
  );
}
