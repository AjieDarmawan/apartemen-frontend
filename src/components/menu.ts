import {
  Activity, BarChart3, Bell, Building2, CalendarDays, CreditCard, DoorOpen, IdCard, Landmark, Layers, LayoutGrid, LogIn, LogOut,
  Settings, Shield, Users, Wallet, Wrench, type LucideIcon,
} from 'lucide-react';

export interface MenuItem {
  path: string; label: string; icon: LucideIcon;
  anyOf: string[];          // tampil jika user punya salah satu permission ini
  badgeKey?: string;
}
export interface MenuGroup { label: string; items: MenuItem[] }

export const TENANT_MENU: MenuGroup[] = [
  { label: 'Ringkasan', items: [
    { path: '/dasbor', label: 'Dashboard', icon: LayoutGrid, anyOf: ['dashboard.view'] },
  ] },
  { label: 'Planning', items: [
    { path: '/kalender', label: 'Kalender booking', icon: Layers, anyOf: ['booking.view'] },
    { path: '/booking', label: 'Booking', icon: CalendarDays, anyOf: ['booking.view'] },
  ] },
  { label: 'Organizing', items: [
    { path: '/unit', label: 'Unit', icon: DoorOpen, anyOf: ['unit.view'] },
    { path: '/penyewa', label: 'Data penyewa', icon: Users, anyOf: ['guest.view'] },
    { path: '/properti', label: 'Properti & gedung', icon: Building2, anyOf: ['property.manage'] },
    { path: '/perusahaan', label: 'Profil perusahaan', icon: Landmark, anyOf: ['settings.manage'] },
    { path: '/pengguna', label: 'Pengguna & peran', icon: Shield, anyOf: ['user.manage'] },
  ] },
  { label: 'Actuating', items: [
    { path: '/check-in', label: 'Check-in', icon: LogIn, anyOf: ['checkin.process'] },
    { path: '/check-out', label: 'Check-out', icon: LogOut, anyOf: ['checkout.process'] },
    { path: '/tamu', label: 'Kunjungan tamu', icon: IdCard, anyOf: ['visitor.manage'] },
    { path: '/maintenance', label: 'Maintenance', icon: Wrench, anyOf: ['maintenance.create', 'maintenance.manage'] },
  ] },
  { label: 'Controlling', items: [
    { path: '/pembayaran', label: 'Pembayaran & tagihan', icon: CreditCard, anyOf: ['invoice.view'] },
    { path: '/deposit', label: 'Deposit & denda', icon: Wallet, anyOf: ['deposit.refund.approve'] },
    { path: '/laporan', label: 'Laporan', icon: BarChart3, anyOf: ['report.operational', 'report.financial'] },
    { path: '/notifikasi', label: 'Notifikasi', icon: Bell, anyOf: ['dashboard.view'] },
  ] },
];

export const TENANT_SETTINGS: MenuItem = { path: '/pengaturan', label: 'Pengaturan', icon: Settings, anyOf: [] };

export const PLATFORM_MENU: MenuGroup[] = [
  { label: 'Platform', items: [
    { path: '/platform', label: 'Dashboard', icon: LayoutGrid, anyOf: ['platform.usage.view'] },
    { path: '/platform/perusahaan', label: 'Company / tenant', icon: Building2, anyOf: ['platform.company.manage'] },
    { path: '/platform/paket', label: 'Paket & subscription', icon: Layers, anyOf: ['platform.subscription.manage'] },
    { path: '/platform/billing', label: 'Billing', icon: CreditCard, anyOf: ['platform.subscription.manage'] },
    { path: '/platform/usage', label: 'Usage monitoring', icon: Activity, anyOf: ['platform.usage.view'] },
    { path: '/platform/audit', label: 'Audit log', icon: Shield, anyOf: ['platform.audit.view'] },
  ] },
];

export const allItems = (groups: MenuGroup[]) => groups.flatMap((g) => g.items);
