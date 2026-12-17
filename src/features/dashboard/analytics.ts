import { Boxes, Building2, CalendarCheck, CalendarDays, Car, Footprints, Landmark, MessageSquareWarning, Receipt, ShieldAlert, TrendingUp, UserCog, Users, Wrench, type LucideIcon } from 'lucide-react';
import { COMPLAINT_CATEGORIES } from '@/features/frontoffice/labels';
import { MAINTENANCE_CATEGORIES } from '@/features/operations/labels';
import { rpShort } from '@/lib/format';

type Top = { key: string; value: number } | null;
type Flow = { category: string; amount: number } | null;
interface FinancialPeriod {
  sales: { revenue: number; bookings: number; average: number };
  cashflow: { inflow: number; outflow: number; net: number; topIn: Flow; topOut: Flow };
  expenses: number; dues: { billed: number; paid: number }; parking: { revenue: number; vehicles: number };
}
interface OperationalPeriod {
  booking: { sold: number; nights: number }; occupancy: number; visitors: number;
  maintenance: { count: number; cost: number; open: number; top: Top };
  complaints: { count: number; open: number; resolved: number; slaMet: number; avgHours: number | null; rating: number | null; top: Top };
  facilities: { used: number; hours: number; revenue: number; top: Top };
  incidents: { count: number; emergency: number; open: number; top: Top };
  patrol: { rounds: number; safe: number; issues: number; missed: number; slotsDone: number; slotsMissed: number; weakest: Top };
  staff: { active: number; total: number; actions: number; top: Top };
}
/** Respons GET /dashboard/analytics. Bagian tanpa hak akses tidak dikirim. */
export interface Analytics {
  period: { from: string; to: string; days: number }; previous: { from: string; to: string };
  financial?: {
    current: FinancialPeriod; previous: FinancialPeriod;
    now: { receivables: { outstanding: number; late: number; lateCount: number; oldest: number }; deposits: { held: number; due: number }; arrears: { outstanding: number; overdue: number; count: number } };
  };
  operational?: {
    current: OperationalPeriod; previous: OperationalPeriod;
    now: { units: { active: number; occupied: number; available: number; emptyTypes: Top }; guests: number; expiring: number; assets: { count: number; bookValue: number; problem: number; warrantySoon: number } };
  };
}

/** Perubahan dalam persen; null bila periode sebelumnya kosong sehingga tidak bisa dibandingkan. */
export const change = (now: number, before: number) => (before ? Math.round((now - before) / Math.abs(before) * 100) : null);
const pct = (part: number, whole: number) => (whole ? Math.round(part / whole * 100) : 0);
const num = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 1 });
const money = (value: number) => `Rp ${rpShort(value)}`;

export interface Insight { tone: 'bad' | 'warn' | 'good'; title: string; detail: string; href: string }

/** Analisa otomatis: aturan sederhana atas angka laporan, yang paling mendesak di atas. */
export function insightsOf({ financial: f, operational: o }: Analytics): Insight[] {
  const list: Insight[] = [];
  const add = (tone: Insight['tone'], title: string, detail: string, href: string) => list.push({ tone, title, detail, href });

  if (f) {
    const { current: c, previous: p, now } = f;
    const revenue = change(c.sales.revenue, p.sales.revenue);
    if (revenue !== null && Math.abs(revenue) >= 5) add(revenue > 0 ? 'good' : revenue <= -20 ? 'bad' : 'warn', `Pendapatan sewa ${revenue > 0 ? 'naik' : 'turun'} ${Math.abs(revenue)}%`, `${money(c.sales.revenue)}, periode sebelumnya ${money(p.sales.revenue)}.`, '/laporan');
    if (c.cashflow.net < 0) add('bad', 'Uang keluar lebih besar dari uang masuk', `Selisih ${money(-c.cashflow.net)}.${c.cashflow.topOut ? ` Terbesar untuk ${c.cashflow.topOut.category.toLowerCase()} (${money(c.cashflow.topOut.amount)}).` : ''}`, '/laporan/keuangan-gedung');
    const expenses = change(c.expenses, p.expenses);
    if (expenses !== null && expenses >= 15) add('warn', `Pengeluaran naik ${expenses}%`, `${money(c.expenses)}, periode sebelumnya ${money(p.expenses)}.`, '/laporan/keuangan-gedung');
    if (now.receivables.late > 0) add('bad', `${now.receivables.lateCount} tagihan sewa belum dibayar dan sudah lewat jatuh tempo`, `Total ${money(now.receivables.late)}, paling lama terlambat ${now.receivables.oldest} hari.`, '/laporan/keuangan?laporan=receivables');
    if (now.arrears.overdue > 0) add('bad', 'Ada iuran gedung yang belum dibayar pemilik unit', `${money(now.arrears.overdue)} sudah lewat jatuh tempo.`, '/laporan/keuangan-gedung?laporan=building-arrears');
    if (now.deposits.due > 0) add('warn', 'Deposit penyewa belum dikembalikan', `${money(now.deposits.due)} harus dibayarkan ke penyewa yang sudah keluar.`, '/laporan/keuangan?laporan=deposits');
  }
  if (o) {
    const { current: c, previous: p, now } = o;
    const points = Math.round((c.occupancy - p.occupancy) * 10) / 10;
    if (c.occupancy > 0 && Math.abs(points) >= 2) add(points > 0 ? 'good' : 'warn', `Unit yang dihuni ${points > 0 ? 'bertambah' : 'berkurang'}`, `Tingkat hunian ${num(c.occupancy)}%, periode sebelumnya ${num(p.occupancy)}%.`, '/laporan/unit');
    if (now.units.available > 0) add(pct(now.units.available, now.units.active) >= 30 ? 'warn' : 'good', `${now.units.available} unit kosong dan siap disewa`, `${pct(now.units.available, now.units.active)}% dari semua unit aktif${now.units.emptyTypes ? `, terbanyak tipe ${now.units.emptyTypes.key} (${now.units.emptyTypes.value} unit)` : ''}.`, '/laporan/unit');
    if (now.expiring > 0) add('warn', `${now.expiring} sewa akan berakhir dalam 30 hari ke depan`, 'Hubungi penyewanya untuk perpanjangan sebelum unit kosong.', '/laporan/booking?laporan=expiring');
    if (c.complaints.resolved > 0) {
      const sla = pct(c.complaints.slaMet, c.complaints.resolved);
      add(sla >= 90 ? 'good' : sla >= 70 ? 'warn' : 'bad', `${sla}% komplain selesai tepat waktu`, `${c.complaints.slaMet} dari ${c.complaints.resolved} komplain selesai sebelum batas waktu${c.complaints.avgHours !== null ? `. Rata-rata selesai dalam ${num(c.complaints.avgHours)} jam` : ''}.`, '/laporan/komplain');
    }
    if (c.complaints.top && c.complaints.count >= 3) add('warn', `Komplain terbanyak: ${COMPLAINT_CATEGORIES[c.complaints.top.key] ?? c.complaints.top.key}`, `${c.complaints.top.value} dari ${c.complaints.count} komplain, ${c.complaints.open} belum selesai.`, '/laporan/komplain');
    if (c.maintenance.open > 0) add(c.maintenance.open > c.maintenance.count / 2 ? 'warn' : 'good', `${c.maintenance.open} dari ${c.maintenance.count} pekerjaan maintenance belum selesai`, c.maintenance.top ? `Kerusakan terbanyak: ${MAINTENANCE_CATEGORIES[c.maintenance.top.key] ?? c.maintenance.top.key} (${c.maintenance.top.value} pekerjaan).` : '', '/laporan/maintenance');
    if (now.assets.problem > 0) add('warn', `${now.assets.problem} aset rusak atau kondisinya kurang baik`, `Dari ${now.assets.count} aset aktif.${now.assets.warrantySoon ? ` Garansi ${now.assets.warrantySoon} aset habis dalam 30 hari ke depan.` : ''}`, '/laporan/aset');
    if (c.incidents.open > 0) add(c.incidents.emergency ? 'bad' : 'warn', `${c.incidents.open} kejadian keamanan belum selesai`, `${c.incidents.count} kejadian pada periode ini${c.incidents.top ? `, paling sering di ${c.incidents.top.key}` : ''}.`, '/laporan/keamanan');
    const slots = c.patrol.slotsDone + c.patrol.slotsMissed;
    if (slots > 0) {
      const done = pct(c.patrol.slotsDone, slots);
      add(done >= 95 ? 'good' : done >= 80 ? 'warn' : 'bad', `${done}% jadwal patroli dijalankan`, `${c.patrol.slotsMissed} dari ${slots} jadwal tidak dijalankan.${c.patrol.weakest ? ` Titik yang paling sering bermasalah atau tidak dipindai: ${c.patrol.weakest.key}.` : ''}`, '/laporan/patroli?laporan=patrol-slots');
    }
  }
  const order = { bad: 0, warn: 1, good: 2 };
  return list.sort((a, b) => order[a.tone] - order[b.tone]);
}

export interface ReportCard {
  href: string; title: string; icon: LucideIcon; label: string; value: string;
  /** Perubahan headline dari periode sebelumnya; `good` = arah yang baik untuk angka ini. Kosong untuk posisi saat ini. */
  trend?: { now: number; before: number; good?: 'up' | 'down'; /** Angkanya sudah persen: selisih ditulis dalam poin. */ points?: boolean };
  facts: [string, string][];
}

/** Satu kartu untuk tiap submenu Laporan (lihat menu.ts), dengan angka utamanya. */
export function reportCards({ period: { days }, financial: f, operational: o }: Analytics): ReportCard[] {
  const cards: ReportCard[] = [];
  if (f) {
    const { current: c, previous: p, now } = f;
    cards.push(
      { href: '/laporan/keuangan-gedung', title: 'Arus kas & iuran', icon: Landmark, label: 'Uang masuk dikurangi uang keluar', value: money(c.cashflow.net), trend: { now: c.cashflow.net, before: p.cashflow.net, good: 'up' },
        facts: [['Uang masuk', money(c.cashflow.inflow)], ['Uang keluar', money(c.cashflow.outflow)], ['Iuran yang sudah dibayar', c.dues.billed ? `${pct(c.dues.paid, c.dues.billed)}%` : 'Belum ada tagihan']] },
      { href: '/laporan', title: 'Pendapatan sewa', icon: TrendingUp, label: 'Uang sewa yang sudah diterima', value: money(c.sales.revenue), trend: { now: c.sales.revenue, before: p.sales.revenue, good: 'up' },
        facts: [['Booking baru', num(c.sales.bookings)], ['Rata-rata per pembayaran', money(c.sales.average)]] },
      { href: '/laporan/keuangan', title: 'Tagihan & deposit', icon: Receipt, label: 'Tagihan sewa belum dibayar (saat ini)', value: money(now.receivables.outstanding),
        facts: [['Sudah lewat jatuh tempo', money(now.receivables.late)], ['Deposit yang disimpan', money(now.deposits.held)]] },
    );
  }
  if (o) {
    const { current: c, previous: p, now } = o;
    const patrolled = c.patrol.safe + c.patrol.issues + c.patrol.missed;
    const slots = c.patrol.slotsDone + c.patrol.slotsMissed;
    cards.push(
      { href: '/laporan/booking', title: 'Booking & sewa', icon: CalendarDays, label: 'Booking baru yang terkonfirmasi', value: num(c.booking.sold), trend: { now: c.booking.sold, before: p.booking.sold, good: 'up' },
        facts: [['Total malam disewa', num(c.booking.nights)], ['Berakhir dalam 30 hari ke depan', num(now.expiring)]] },
      { href: '/laporan/unit', title: 'Hunian unit', icon: Building2, label: 'Tingkat hunian', value: `${num(c.occupancy)}%`, trend: { now: c.occupancy, before: p.occupancy, good: 'up', points: true },
        facts: [['Dihuni hari ini', `${now.units.occupied} dari ${now.units.active} unit`], ['Kosong, siap disewa', `${now.units.available} unit`]] },
      { href: '/laporan/penyewa?laporan=visitors', title: 'Penyewa & tamu', icon: Users, label: 'Kunjungan tamu', value: num(c.visitors), trend: { now: c.visitors, before: p.visitors },
        facts: [['Penyewa terdaftar', num(now.guests)], ['Rata-rata per hari', num(c.visitors / days)]] },
      { href: '/laporan/kinerja', title: 'Kinerja petugas', icon: UserCog, label: 'Pekerjaan yang dicatat petugas', value: num(c.staff.actions), trend: { now: c.staff.actions, before: p.staff.actions },
        facts: [['Petugas yang mencatat', `${c.staff.active} dari ${c.staff.total} orang`], ['Paling banyak mencatat', c.staff.top?.key ?? '—']] },
      { href: '/laporan/maintenance', title: 'Maintenance', icon: Wrench, label: 'Pekerjaan baru', value: num(c.maintenance.count), trend: { now: c.maintenance.count, before: p.maintenance.count, good: 'down' },
        facts: [['Belum selesai ditutup', num(c.maintenance.open)], ['Biaya perbaikan', money(c.maintenance.cost)]] },
      { href: '/laporan/aset', title: 'Aset', icon: Boxes, label: 'Nilai aset setelah penyusutan (saat ini)', value: money(now.assets.bookValue),
        facts: [['Aset yang dipakai', num(now.assets.count)], ['Rusak atau kurang baik', num(now.assets.problem)]] },
      { href: '/laporan/komplain', title: 'Komplain', icon: MessageSquareWarning, label: 'Komplain masuk', value: num(c.complaints.count), trend: { now: c.complaints.count, before: p.complaints.count, good: 'down' },
        facts: [['Selesai tepat waktu', c.complaints.resolved ? `${pct(c.complaints.slaMet, c.complaints.resolved)}%` : '—'], ['Nilai dari pelapor', c.complaints.rating ? `${num(c.complaints.rating)} dari 5` : '—']] },
      { href: '/laporan/fasilitas', title: 'Fasilitas', icon: CalendarCheck, label: 'Reservasi yang jadi dipakai', value: num(c.facilities.used), trend: { now: c.facilities.used, before: p.facilities.used, good: 'up' },
        facts: [['Lama dipakai', `${num(c.facilities.hours)} jam`], ['Pendapatan', money(c.facilities.revenue)]] },
      { href: '/laporan/patroli', title: 'Patroli', icon: Footprints, label: 'Titik patroli yang aman', value: patrolled ? `${pct(c.patrol.safe, patrolled)}%` : '—', trend: patrolled ? { now: pct(c.patrol.safe, patrolled), before: pct(p.patrol.safe, p.patrol.safe + p.patrol.issues + p.patrol.missed), good: 'up', points: true } : undefined,
        facts: [['Jadwal dijalankan', slots ? `${c.patrol.slotsDone} dari ${slots}` : '—'], ['Ada masalah', `${c.patrol.issues} kali`], ['Titik tidak dipindai', `${c.patrol.missed} kali`]] },
      { href: '/laporan/keamanan', title: 'Kejadian keamanan', icon: ShieldAlert, label: 'Kejadian yang dilaporkan', value: num(c.incidents.count), trend: { now: c.incidents.count, before: p.incidents.count, good: 'down' },
        facts: [['Belum selesai', num(c.incidents.open)], ['Darurat', num(c.incidents.emergency)]] },
    );
  }
  if (f) cards.push({ href: '/laporan/parkir', title: 'Parkir', icon: Car, label: 'Pendapatan parkir', value: money(f.current.parking.revenue), trend: { now: f.current.parking.revenue, before: f.previous.parking.revenue, good: 'up' },
    facts: [['Kendaraan keluar', num(f.current.parking.vehicles)], ['Rata-rata per hari', money(f.current.parking.revenue / days)]] });
  return cards;
}
