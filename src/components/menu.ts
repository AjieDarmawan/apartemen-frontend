import type { Icon3DName } from './Icon3D';

export interface MenuItem {
  path: string; label: string; icon: Icon3DName;   // aset 3D di public/icons3d
  anyOf: string[];          // tampil jika user punya salah satu permission ini
  badgeKey?: string;
}
/** Menu utama: tautan langsung, atau induk yang bisa dibuka berisi submenu. */
export interface MenuEntry {
  label: string; icon: Icon3DName;
  path?: string; anyOf?: string[];
  children?: MenuItem[];
}
/** label kosong = tanpa judul kelompok (mis. Dashboard di paling atas). */
export interface MenuGroup { label: string; items: MenuEntry[] }

/** Pola menu: kelompok → menu utama → submenu. Yang tampil disaring per hak akses user. Notifikasi ada di header. */
export const TENANT_MENU: MenuGroup[] = [
  { label: '', items: [
    { path: '/dasbor', label: 'Dashboard', icon: 'house', anyOf: ['dashboard.view'] },
  ] },
  { label: 'Operasional unit', items: [
    { label: 'Unit & properti', icon: 'office-building', children: [
      { path: '/unit', label: 'Status unit', icon: 'door', anyOf: ['unit.view'] },
      { path: '/properti', label: 'Properti, unit & harga', icon: 'office-building', anyOf: ['property.manage'] },
    ] },
    { path: '/penyewa', label: 'Penyewa', icon: 'people-hugging', anyOf: ['guest.view'] },
    { label: 'Booking & reservasi', icon: 'calendar', children: [
      { path: '/booking', label: 'Reserved', icon: 'calendar', anyOf: ['booking.view'] },
      { path: '/booking/baru', label: 'Booking baru', icon: 'spiral-calendar', anyOf: ['booking.create'] },
    ] },
    { label: 'Check-in / check-out', icon: 'key', children: [
      { path: '/check-in', label: 'Check-in', icon: 'key', anyOf: ['checkin.process'] },
      { path: '/check-out', label: 'Check-out', icon: 'luggage', anyOf: ['checkout.process'] },
    ] },
    { label: 'Sewa & pembayaran', icon: 'credit-card', children: [
      { path: '/pembayaran', label: 'Invoice', icon: 'credit-card', anyOf: ['invoice.view'] },
      { path: '/deposit', label: 'Deposit & denda', icon: 'money-bag', anyOf: ['deposit.refund.approve'] },
    ] },
  ] },
  { label: 'Manajemen operasional', items: [
    { label: 'Front office', icon: 'identification-card', children: [
      { path: '/tamu', label: 'Pengunjung (buku tamu)', icon: 'identification-card', anyOf: ['visitor.manage'] },
      { path: '/komplain', label: 'Komplain', icon: 'bell', anyOf: ['complaint.manage'] },
      { path: '/paket', label: 'Paket & barang', icon: 'package', anyOf: ['parcel.manage'] },
      { path: '/serah-terima', label: 'Serah terima shift', icon: 'receipt', anyOf: ['shift.handover'] },
    ] },
    { label: 'Keamanan', icon: 'shield', children: [
      { path: '/pos-jaga', label: 'Pos jaga', icon: 'door', anyOf: ['gate.log'] },
      { path: '/kejadian', label: 'Kejadian & darurat', icon: 'bell', anyOf: ['incident.report'] },
      { path: '/patroli/scan', label: 'Pindai patroli (HP)', icon: 'shield', anyOf: ['security.patrol'] },
      { path: '/patroli', label: 'Patroli & CCTV', icon: 'desktop-computer', anyOf: ['security.patrol', 'security.manage'] },
      { path: '/barang-temuan', label: 'Barang temuan', icon: 'magnifying-glass-tilted-left', anyOf: ['lostfound.manage'] },
    ] },
    { path: '/parkir', label: 'Parkir', icon: 'key', anyOf: ['parking.operate', 'parking.manage'] },
    { path: '/maintenance', label: 'Maintenance & perbaikan', icon: 'hammer-and-wrench', anyOf: ['maintenance.create', 'maintenance.manage'] },
    { path: '/fasilitas', label: 'Fasilitas & reservasi', icon: 'spiral-calendar', anyOf: ['facility.book', 'facility.manage', 'facility.approve'] },
    { label: 'Keuangan gedung', icon: 'classical-building', children: [
      { path: '/pemilik', label: 'Pemilik unit', icon: 'key', anyOf: ['owner.manage', 'building.billing'] },
      { path: '/iuran', label: 'Iuran & utilitas', icon: 'receipt', anyOf: ['building.billing', 'meter.record'] },
      { path: '/pengeluaran', label: 'Pengeluaran', icon: 'money-bag', anyOf: ['expense.manage'] },
    ] },
  ] },
  { label: 'Manajemen bisnis', items: [
    { label: 'Laporan & analitik', icon: 'bar-chart', children: [
      { path: '/laporan', label: 'Penjualan & pendapatan', icon: 'chart-increasing', anyOf: ['report.financial'] },
      { path: '/laporan/keuangan', label: 'Keuangan', icon: 'money-bag', anyOf: ['report.financial'] },
      { path: '/laporan/keuangan-gedung', label: 'Arus kas & iuran', icon: 'classical-building', anyOf: ['report.financial'] },
      { path: '/laporan/booking', label: 'Booking & sewa', icon: 'calendar', anyOf: ['report.operational', 'report.financial'] },
      { path: '/laporan/unit', label: 'Unit & okupansi', icon: 'door', anyOf: ['report.operational', 'report.financial'] },
      { path: '/laporan/penyewa', label: 'Penyewa & tamu', icon: 'people-hugging', anyOf: ['report.operational'] },
      { path: '/laporan/maintenance', label: 'Maintenance', icon: 'hammer-and-wrench', anyOf: ['report.operational'] },
      { path: '/laporan/komplain', label: 'Komplain & helpdesk', icon: 'bell', anyOf: ['report.operational'] },
      { path: '/laporan/fasilitas', label: 'Fasilitas', icon: 'spiral-calendar', anyOf: ['report.operational'] },
      { path: '/laporan/keamanan', label: 'Keamanan', icon: 'shield', anyOf: ['report.operational'] },
      { path: '/laporan/parkir', label: 'Parkir', icon: 'key', anyOf: ['report.financial'] },
    ] },
    { path: '/pengguna', label: 'Manajemen tim (user)', icon: 'shield', anyOf: ['user.manage'] },
    { path: '/aktivitas', label: 'Log aktivitas', icon: 'magnifying-glass-tilted-left', anyOf: ['activity.view'] },
  ] },
  { label: 'Konfigurasi & sistem', items: [
    { path: '/perusahaan', label: 'Profil perusahaan', icon: 'classical-building', anyOf: ['settings.manage'] },
    { path: '/pengaturan', label: 'Pengaturan', icon: 'gear', anyOf: [] },
  ] },
];

export const TENANT_SETTINGS: MenuItem = { path: '/pengaturan', label: 'Pengaturan', icon: 'gear', anyOf: [] };

export const PLATFORM_MENU: MenuGroup[] = [
  { label: '', items: [
    { path: '/platform', label: 'Dashboard', icon: 'desktop-computer', anyOf: ['platform.usage.view'] },
  ] },
  { label: 'Manajemen tenant', items: [
    { path: '/platform/perusahaan', label: 'Company / tenant', icon: 'office-building', anyOf: ['platform.company.manage'] },
    { path: '/platform/usage', label: 'Usage monitoring', icon: 'chart-increasing', anyOf: ['platform.usage.view'] },
  ] },
  { label: 'Manajemen bisnis', items: [
    { path: '/platform/paket', label: 'Paket & subscription', icon: 'package', anyOf: ['platform.subscription.manage'] },
    { path: '/platform/billing', label: 'Billing', icon: 'receipt', anyOf: ['platform.subscription.manage'] },
  ] },
  { label: 'Konfigurasi & sistem', items: [
    { path: '/platform/audit', label: 'Audit log', icon: 'magnifying-glass-tilted-left', anyOf: ['platform.audit.view'] },
    { path: '/platform/pengaturan', label: 'Pengaturan', icon: 'gear', anyOf: [] },
  ] },
];

/** Semua tautan (menu utama dan submenu) dalam satu daftar datar. */
export const allItems = (groups: MenuGroup[]): MenuItem[] => groups.flatMap((g) => g.items.flatMap((entry) =>
  entry.children ?? (entry.path ? [{ path: entry.path, label: entry.label, icon: entry.icon, anyOf: entry.anyOf ?? [] }] : [])));

/** Saring menu sesuai hak akses: submenu tanpa akses disembunyikan, induk kosong ikut hilang, induk berisi satu submenu jadi tautan langsung. */
export function visibleMenu(groups: MenuGroup[], can: (permission: string) => boolean): MenuGroup[] {
  const allowed = (item: { anyOf?: string[] }) => !item.anyOf?.length || item.anyOf.some((permission) => can(permission));
  return groups.map((group) => ({
    ...group,
    items: group.items.flatMap((entry): MenuEntry[] => {
      if (!entry.children) return allowed(entry) ? [entry] : [];
      const children = entry.children.filter(allowed);
      if (!children.length) return [];
      return children.length === 1 ? [{ ...children[0]!, label: entry.label, icon: entry.icon }] : [{ ...entry, children }];
    }),
  })).filter((group) => group.items.length);
}
