import type { LucideIcon } from 'lucide-react';
import { BookOpen, Boxes, Building2, CalendarCheck, CalendarDays, Car, ChartColumn, HandHelping, Handshake, ConciergeBell, CreditCard, Database, Gauge, HandCoins, HardHat, LayoutDashboard, Landmark, Receipt, ScrollText, Server, Settings, ShieldCheck, ShoppingCart, Sparkles, UserCog, Users, Wallet, Wrench } from 'lucide-react';
import type { Icon3DName } from './Icon3D';

export interface MenuItem {
  path: string; label: string; icon: Icon3DName;   // ilustrasi 3D (panel Panduan, aplikasi mobile)
  anyOf: string[];          // tampil jika user punya salah satu permission ini
  badgeKey?: string;
}
/** Menu utama: tautan langsung, atau induk yang bisa dibuka berisi submenu. `glyph` = ikon garis di sidebar. */
export interface MenuEntry {
  label: string; icon: Icon3DName; glyph: LucideIcon;
  path?: string; anyOf?: string[];
  children?: MenuItem[];
}
/** label kosong = tanpa judul kelompok (mis. Dashboard di paling atas). */
export interface MenuGroup { label: string; items: MenuEntry[] }

const SHARE = ['owner.share.manage', 'owner.share.approve', 'owner.share.pay', 'accounting.view', 'report.financial'];

/** Pola menu: kelompok → menu utama → submenu. Yang tampil disaring per hak akses user. Notifikasi ada di header. */
export const TENANT_MENU: MenuGroup[] = [
  { label: '', items: [
    { path: '/dasbor', label: 'Dashboard', icon: 'house', glyph: LayoutDashboard, anyOf: ['dashboard.view'] },
    { label: 'Master data', icon: 'office-building', glyph: Database, children: [
      { path: '/properti', label: 'Gedung & unit', icon: 'office-building', anyOf: ['property.manage'] },
      { path: '/jenis-sewa', label: 'Jenis sewa', icon: 'calendar', anyOf: ['unit.manage'] },
      { path: '/harga', label: 'Harga sewa', icon: 'money-bag', anyOf: ['unit.manage'] },
      { path: '/iuran?tab=tarif', label: 'Tarif iuran, listrik & air', icon: 'receipt', anyOf: ['building.billing'] },
      { path: '/fasilitas?tab=data', label: 'Daftar fasilitas', icon: 'spiral-calendar', anyOf: ['facility.manage'] },
      { path: '/parkir?tab=area', label: 'Area & tarif parkir', icon: 'key', anyOf: ['parking.manage'] },
      { path: '/pengguna', label: 'Pengguna & hak akses', icon: 'shield', anyOf: ['user.manage'] },
    ] },
  ] },
  { label: 'Sewa & penghuni', items: [
    { label: 'Unit', icon: 'door', glyph: Building2, children: [
      { path: '/unit', label: 'Status unit', icon: 'door', anyOf: ['unit.view'] },
      { path: '/unit?tab=laporan', label: 'Laporan hunian unit', icon: 'bar-chart', anyOf: ['report.operational', 'report.financial'] },
    ] },
    { label: 'Booking', icon: 'calendar', glyph: CalendarDays, children: [
      { path: '/booking', label: 'Daftar booking', icon: 'calendar', anyOf: ['booking.view'] },
      { path: '/booking/baru', label: 'Buat booking', icon: 'spiral-calendar', anyOf: ['booking.create'] },
      { path: '/check-in', label: 'Check-in', icon: 'key', anyOf: ['checkin.process'] },
      { path: '/check-out', label: 'Check-out', icon: 'luggage', anyOf: ['checkout.process'] },
      { path: '/booking?tab=laporan', label: 'Laporan booking', icon: 'bar-chart', anyOf: ['report.operational', 'report.financial'] },
    ] },
    { label: 'Penghuni & pemilik', icon: 'people-hugging', glyph: Users, children: [
      { path: '/penyewa', label: 'Penyewa', icon: 'people-hugging', anyOf: ['guest.view'] },
      { path: '/pemilik', label: 'Pemilik unit', icon: 'key', anyOf: ['owner.manage', 'building.billing'] },
      { path: '/penghuni', label: 'Penghuni saat ini', icon: 'house', anyOf: ['guest.view', 'resident.manage', 'access.card.manage'] },
      { path: '/penghuni?tab=kartu', label: 'Kartu akses', icon: 'identification-card', anyOf: ['access.card.manage'] },
      { path: '/penyewa?tab=laporan', label: 'Laporan penyewa', icon: 'bar-chart', anyOf: ['report.operational'] },
    ] },
  ] },
  { label: 'Keuangan', items: [
    { label: 'Uang sewa', icon: 'credit-card', glyph: Receipt, children: [
      { path: '/pembayaran', label: 'Tagihan & pembayaran', icon: 'credit-card', anyOf: ['invoice.view'] },
      { path: '/deposit', label: 'Deposit & denda', icon: 'money-bag', anyOf: ['deposit.refund.approve'] },
      { path: '/pembayaran?tab=pendapatan', label: 'Laporan pendapatan sewa', icon: 'chart-increasing', anyOf: ['report.financial'] },
      { path: '/pembayaran?tab=sewa', label: 'Laporan bayar sewa', icon: 'people-hugging', anyOf: ['report.financial'] },
      { path: '/pembayaran?tab=laporan', label: 'Laporan tagihan & deposit', icon: 'bar-chart', anyOf: ['report.financial'] },
    ] },
    { label: 'Piutang', icon: 'receipt', glyph: HandHelping, children: [
      { path: '/piutang', label: 'Umur piutang', icon: 'bar-chart', anyOf: ['accounting.view', 'report.financial', 'ar.adjust', 'ar.writeoff'] },
      { path: '/piutang?tab=nota', label: 'Nota kredit', icon: 'receipt', anyOf: ['accounting.view', 'report.financial', 'ar.adjust', 'ar.writeoff'] },
      { path: '/piutang?tab=cadangan', label: 'Cadangan piutang', icon: 'money-bag', anyOf: ['accounting.view'] },
    ] },
    { label: 'Iuran gedung', icon: 'classical-building', glyph: Landmark, children: [
      { path: '/iuran', label: 'Tagihan iuran', icon: 'receipt', anyOf: ['building.billing'] },
      { path: '/iuran?tab=meteran', label: 'Catat meteran', icon: 'desktop-computer', anyOf: ['building.billing', 'meter.record'] },
      { path: '/iuran?tab=bukti', label: 'Cek bukti transfer', icon: 'magnifying-glass-tilted-left', anyOf: ['building.billing'] },
      { path: '/iuran?tab=laporan', label: 'Laporan arus kas & iuran', icon: 'bar-chart', anyOf: ['report.financial'] },
    ] },
    { path: '/pengeluaran', label: 'Pengeluaran gedung', icon: 'money-bag', glyph: Wallet, anyOf: ['expense.manage'] },
    { label: 'Pembelian', icon: 'package', glyph: ShoppingCart, children: [
      { path: '/pembelian?tab=permintaan', label: 'Permintaan barang', icon: 'receipt', anyOf: ['purchase.request', 'purchase.order', 'purchase.approve'] },
      { path: '/pembelian', label: 'PO & barang datang', icon: 'package', anyOf: ['purchase.order', 'purchase.approve', 'purchase.approve.high', 'purchase.receive', 'bill.manage', 'bill.pay', 'accounting.view'] },
      { path: '/pembelian?tab=tagihan', label: 'Tagihan vendor', icon: 'receipt', anyOf: ['bill.manage', 'bill.pay', 'purchase.approve', 'purchase.approve.high', 'accounting.view'] },
      { path: '/pembelian?tab=pembayaran', label: 'Pembayaran vendor', icon: 'credit-card', anyOf: ['bill.manage', 'bill.pay', 'accounting.view'] },
      { path: '/pembelian?tab=umur-utang', label: 'Umur utang', icon: 'bar-chart', anyOf: ['bill.manage', 'bill.pay', 'accounting.view'] },
      { path: '/pembelian?tab=vendor', label: 'Vendor', icon: 'people-hugging', anyOf: ['vendor.manage', 'purchase.order', 'bill.manage', 'accounting.view'] },
      { path: '/pembelian?tab=pengaturan', label: 'Batas persetujuan', icon: 'gear', anyOf: ['settings.manage'] },
    ] },
    { path: '/proyek', label: 'Proyek & renovasi', icon: 'hammer-and-wrench', glyph: HardHat, anyOf: ['project.manage', 'project.approve', 'accounting.view'] },
    { path: '/kasbon', label: 'Kasbon & reimburse', icon: 'money-bag', glyph: HandCoins, anyOf: ['advance.request', 'advance.approve', 'advance.disburse', 'accounting.view'] },
    { label: 'Bagi hasil pemilik', icon: 'people-hugging', glyph: Handshake, children: [
      { path: '/bagi-hasil', label: 'Laporan bulanan', icon: 'receipt', anyOf: SHARE },
      { path: '/bagi-hasil?tab=perjanjian', label: 'Perjanjian', icon: 'key', anyOf: SHARE },
      { path: '/bagi-hasil?tab=tagihan', label: 'Tagihan ke pemilik', icon: 'credit-card', anyOf: SHARE },
      { path: '/bagi-hasil?tab=pembayaran', label: 'Pembayaran ke pemilik', icon: 'money-bag', anyOf: SHARE },
      { path: '/bagi-hasil?tab=rekap', label: 'Rekap tahunan', icon: 'bar-chart', anyOf: SHARE },
    ] },
    { label: 'Akuntansi', icon: 'chart-increasing', glyph: BookOpen, children: [
      { path: '/akuntansi', label: 'Jurnal', icon: 'receipt', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=kas', label: 'Kas & bank', icon: 'money-bag', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=rekonsiliasi', label: 'Rekonsiliasi bank', icon: 'magnifying-glass-tilted-left', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=akun', label: 'Bagan akun', icon: 'classical-building', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=buku-besar', label: 'Buku besar', icon: 'magnifying-glass-tilted-left', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=berulang', label: 'Jurnal berulang', icon: 'spiral-calendar', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=prabayar', label: 'Biaya dibayar di muka', icon: 'calendar', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=alokasi', label: 'Alokasi biaya', icon: 'package', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=periode', label: 'Tutup buku', icon: 'calendar', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=pajak', label: 'Pajak & cadangan', icon: 'gear', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=pemetaan', label: 'Pemetaan akun', icon: 'gear', anyOf: ['accounting.view'] },
      { path: '/akuntansi?tab=pengaturan', label: 'Pengaturan & saldo awal', icon: 'gear', anyOf: ['accounting.view', 'accounting.settings'] },
    ] },
    { label: 'Laporan keuangan', icon: 'bar-chart', glyph: ChartColumn, children: [
      { path: '/laporan-keuangan', label: 'Laba rugi', icon: 'chart-increasing', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=neraca', label: 'Neraca', icon: 'bar-chart', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=arus-kas', label: 'Arus kas', icon: 'money-bag', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=neraca-saldo', label: 'Neraca saldo', icon: 'bar-chart', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=per-unit', label: 'Laba rugi per unit', icon: 'door', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=dana-cadangan', label: 'Dana cadangan', icon: 'money-bag', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=pajak', label: 'Rekap pajak', icon: 'receipt', anyOf: ['accounting.view', 'report.financial'] },
      { path: '/anggaran', label: 'Anggaran', icon: 'spiral-calendar', anyOf: ['budget.manage', 'budget.approve', 'accounting.view', 'report.financial'] },
      { path: '/laporan-keuangan?tab=anggaran', label: 'Realisasi anggaran', icon: 'bar-chart', anyOf: ['accounting.view', 'report.financial'] },
    ] },
  ] },
  { label: 'Layanan', items: [
    { label: 'Resepsionis', icon: 'identification-card', glyph: ConciergeBell, children: [
      { path: '/tamu', label: 'Buku tamu', icon: 'identification-card', anyOf: ['visitor.manage'] },
      { path: '/paket', label: 'Paket titipan', icon: 'package', anyOf: ['parcel.manage'] },
      { path: '/komplain', label: 'Komplain', icon: 'bell', anyOf: ['complaint.manage', 'complaint.department'] },
      { path: '/pengumuman', label: 'Pengumuman', icon: 'bell', anyOf: ['announcement.manage'] },
      { path: '/serah-terima', label: 'Serah terima shift', icon: 'receipt', anyOf: ['shift.handover'] },
      { path: '/tamu?tab=laporan', label: 'Laporan tamu', icon: 'bar-chart', anyOf: ['report.operational'] },
      { path: '/komplain?tab=laporan', label: 'Laporan komplain', icon: 'bar-chart', anyOf: ['report.operational'] },
    ] },
    { label: 'Fasilitas', icon: 'spiral-calendar', glyph: CalendarCheck, children: [
      { path: '/fasilitas', label: 'Pesan fasilitas', icon: 'spiral-calendar', anyOf: ['facility.book', 'facility.manage', 'facility.approve'] },
      { path: '/fasilitas?tab=isi', label: 'Keluar masuk fasilitas', icon: 'door', anyOf: ['facility.book', 'facility.manage', 'facility.approve'] },
      { path: '/fasilitas?tab=laporan', label: 'Laporan fasilitas', icon: 'bar-chart', anyOf: ['report.operational'] },
    ] },
    { label: 'Parkir', icon: 'key', glyph: Car, children: [
      { path: '/parkir', label: 'Kelola parkir', icon: 'key', anyOf: ['parking.operate', 'parking.member', 'parking.manage'] },
      { path: '/parkir?tab=laporan', label: 'Laporan parkir', icon: 'bar-chart', anyOf: ['report.financial'] },
    ] },
  ] },
  { label: 'Teknisi & keamanan', items: [
    { label: 'Perbaikan', icon: 'hammer-and-wrench', glyph: Wrench, children: [
      { path: '/maintenance', label: 'Daftar perbaikan', icon: 'hammer-and-wrench', anyOf: ['maintenance.create', 'maintenance.manage'] },
      { path: '/maintenance?tab=jadwal', label: 'Jadwal perawatan rutin', icon: 'spiral-calendar', anyOf: ['maintenance.manage'] },
      { path: '/spare-part', label: 'Permintaan teknisi', icon: 'package', anyOf: ['sparepart.manage'] },
      { path: '/spare-part?tab=stok', label: 'Stok gudang', icon: 'package', anyOf: ['sparepart.manage'] },
      { path: '/spare-part?tab=amenities', label: 'Amenities per tipe unit', icon: 'package', anyOf: ['sparepart.manage'] },
      { path: '/teknisi', label: 'Data teknisi', icon: 'hammer-and-wrench', anyOf: ['user.manage'] },
      { path: '/maintenance?tab=laporan', label: 'Laporan perbaikan', icon: 'bar-chart', anyOf: ['report.operational'] },
    ] },
    { label: 'Aset gedung', icon: 'package', glyph: Boxes, children: [
      { path: '/aset', label: 'Daftar aset', icon: 'package', anyOf: ['asset.view'] },
      { path: '/aset?tab=inspeksi', label: 'Hasil pemeriksaan', icon: 'receipt', anyOf: ['asset.view'] },
      { path: '/aset?tab=opname', label: 'Hitung fisik aset', icon: 'magnifying-glass-tilted-left', anyOf: ['asset.view'] },
      { path: '/aset?tab=inventaris', label: 'Isi unit', icon: 'door', anyOf: ['unit.manage'] },
      { path: '/aset?tab=pengaturan', label: 'Penyusutan', icon: 'gear', anyOf: ['settings.manage'] },
      { path: '/aset?tab=laporan', label: 'Laporan aset', icon: 'bar-chart', anyOf: ['report.operational'] },
    ] },
    { label: 'Keamanan', icon: 'shield', glyph: ShieldCheck, children: [
      { path: '/satpam', label: 'Data satpam', icon: 'identification-card', anyOf: ['user.manage'] },
      // disembunyikan sementara
      // { path: '/pos-jaga', label: 'Pos jaga', icon: 'door', anyOf: ['gate.log'] },
      { path: '/patroli?tab=jenis', label: 'Kategori aktivitas', icon: 'shield', anyOf: ['security.manage'] },
      { path: '/patroli?tab=titik', label: 'Lokasi patroli', icon: 'shield', anyOf: ['security.manage'] },
      { path: '/patroli?tab=jadwal', label: 'Jadwal patroli', icon: 'spiral-calendar', anyOf: ['security.patrol', 'security.manage'] },
      { path: '/patroli', label: 'Hasil patroli', icon: 'shield', anyOf: ['security.patrol', 'security.manage'] },
      { path: '/patroli?tab=laporan', label: 'Laporan patroli', icon: 'bar-chart', anyOf: ['report.operational'] },
      // disembunyikan sementara
      // { path: '/patroli/scan', label: 'Mulai patroli', icon: 'shield', anyOf: ['security.patrol'] },
      // { path: '/patroli?tab=cctv', label: 'Cek CCTV', icon: 'desktop-computer', anyOf: ['security.patrol', 'security.manage'] },
      { path: '/kejadian', label: 'Kejadian & darurat', icon: 'bell', anyOf: ['incident.report'] },
      { path: '/barang-temuan', label: 'Barang hilang & temuan', icon: 'magnifying-glass-tilted-left', anyOf: ['lostfound.manage'] },
      { path: '/kejadian?tab=laporan', label: 'Laporan kejadian', icon: 'bar-chart', anyOf: ['report.operational'] },
    ] },
  ] },
  { label: 'Housekeeping', items: [
    { path: '/tugas-kebersihan', label: 'Kamar & tugas kebersihan', icon: 'house', glyph: Sparkles, anyOf: ['housekeeping.manage', 'housekeeping.task'] },
  ] },
  { label: 'Petugas & pengaturan', items: [
    { label: 'Petugas', icon: 'shield', glyph: UserCog, children: [
      { path: '/kebersihan', label: 'Petugas kebersihan', icon: 'people-hugging', anyOf: ['user.manage'] },
      { path: '/jadwal-shift', label: 'Jadwal shift petugas', icon: 'calendar', anyOf: ['security.manage', 'security.patrol', 'housekeeping.manage', 'housekeeping.task'] },
      { path: '/laporan/kinerja', label: 'Kinerja petugas', icon: 'bar-chart', anyOf: ['report.operational'] },
      { path: '/sla', label: 'SLA departemen', icon: 'bar-chart', anyOf: ['report.operational', 'housekeeping.manage', 'security.manage'] },
      { path: '/aktivitas', label: 'Riwayat aktivitas', icon: 'magnifying-glass-tilted-left', anyOf: ['activity.view'] },
    ] },
    { label: 'Pengaturan', icon: 'gear', glyph: Settings, children: [
      { path: '/perusahaan', label: 'Profil perusahaan', icon: 'classical-building', anyOf: ['settings.manage'] },
      { path: '/pengaturan', label: 'Pengaturan aplikasi', icon: 'gear', anyOf: [] },
    ] },
  ] },
];

export const TENANT_SETTINGS: MenuItem = { path: '/pengaturan', label: 'Pengaturan aplikasi', icon: 'gear', anyOf: [] };

export const PLATFORM_MENU: MenuGroup[] = [
  { label: '', items: [
    { path: '/platform', label: 'Dashboard', icon: 'desktop-computer', glyph: LayoutDashboard, anyOf: ['platform.usage.view'] },
  ] },
  { label: 'Manajemen tenant', items: [
    { path: '/platform/perusahaan', label: 'Company / tenant', icon: 'office-building', glyph: Building2, anyOf: ['platform.company.manage'] },
    { path: '/platform/usage', label: 'Usage monitoring', icon: 'chart-increasing', glyph: Gauge, anyOf: ['platform.usage.view'] },
  ] },
  { label: 'Manajemen bisnis', items: [
    { path: '/platform/paket', label: 'Paket & subscription', icon: 'package', glyph: Server, anyOf: ['platform.subscription.manage'] },
    { path: '/platform/billing', label: 'Billing', icon: 'receipt', glyph: CreditCard, anyOf: ['platform.subscription.manage'] },
  ] },
  { label: 'Konfigurasi & sistem', items: [
    { path: '/platform/audit', label: 'Audit log', icon: 'magnifying-glass-tilted-left', glyph: ScrollText, anyOf: ['platform.audit.view'] },
    { path: '/platform/pengaturan', label: 'Pengaturan', icon: 'gear', glyph: Settings, anyOf: [] },
  ] },
];

/** Semua tautan (menu utama dan submenu) dalam satu daftar datar. */
export const allItems = (groups: MenuGroup[]): MenuItem[] => groups.flatMap((g) => g.items.flatMap((entry) =>
  entry.children ?? (entry.path ? [{ path: entry.path, label: entry.label, icon: entry.icon, anyOf: entry.anyOf ?? [] }] : [])));

/** Saring menu sesuai hak akses: submenu tanpa akses disembunyikan, induk kosong ikut hilang, induk berisi satu submenu jadi tautan langsung dengan nama submenunya. */
export function visibleMenu(groups: MenuGroup[], can: (permission: string) => boolean): MenuGroup[] {
  const allowed = (item: { anyOf?: string[] }) => !item.anyOf?.length || item.anyOf.some((permission) => can(permission));
  return groups.map((group) => ({
    ...group,
    items: group.items.flatMap((entry): MenuEntry[] => {
      if (!entry.children) return allowed(entry) ? [entry] : [];
      const children = entry.children.filter(allowed);
      if (!children.length) return [];
      return children.length === 1 ? [{ ...children[0]!, glyph: entry.glyph }] : [{ ...entry, children }];
    }),
  })).filter((group) => group.items.length);
}
