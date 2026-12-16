import {
  Activity, BarChart3, Bell, Building2, CalendarDays, CreditCard, DoorOpen, IdCard, Layers, LayoutGrid, LogIn, LogOut,
  Settings, Shield, Users, Wallet, Wrench, type LucideIcon,
} from 'lucide-react';

export interface MenuItem {
  path: string; label: string; icon: LucideIcon;
  anyOf: string[];          // tampil jika user punya salah satu permission ini
  milestone?: string;       // belum dibangun: tampil halaman "segera hadir"
  badgeKey?: string;
}
export interface MenuGroup { label: string; items: MenuItem[] }

export const TENANT_MENU: MenuGroup[] = [
  { label: 'Operasional', items: [
    { path: '/dasbor', label: 'Dashboard', icon: LayoutGrid, anyOf: ['dashboard.view'] },
    { path: '/booking', label: 'Booking', icon: CalendarDays, anyOf: ['booking.view'], milestone: 'M2' },
    { path: '/kalender', label: 'Kalender booking', icon: Layers, anyOf: ['booking.view'], milestone: 'M2' },
    { path: '/check-in', label: 'Check-in', icon: LogIn, anyOf: ['checkin.process'], milestone: 'M2' },
    { path: '/check-out', label: 'Check-out', icon: LogOut, anyOf: ['checkout.process'], milestone: 'M2' },
    { path: '/unit', label: 'Unit', icon: DoorOpen, anyOf: ['unit.view'] },
    { path: '/penyewa', label: 'Data penyewa', icon: Users, anyOf: ['guest.view'], milestone: 'M2' },
    { path: '/tamu', label: 'Visitor', icon: IdCard, anyOf: ['visitor.manage'], milestone: 'M2' },
    { path: '/maintenance', label: 'Maintenance', icon: Wrench, anyOf: ['maintenance.create', 'maintenance.manage'], milestone: 'M4' },
    { path: '/notifikasi', label: 'Notifikasi', icon: Bell, anyOf: ['dashboard.view'], milestone: 'M4' },
  ] },
  { label: 'Keuangan', items: [
    { path: '/pembayaran', label: 'Payment & billing', icon: CreditCard, anyOf: ['payment.verify'], milestone: 'M3' },
    { path: '/deposit', label: 'Deposit & denda', icon: Wallet, anyOf: ['deposit.refund.approve'], milestone: 'M3' },
    { path: '/laporan', label: 'Laporan', icon: BarChart3, anyOf: ['report.operational', 'report.financial'], milestone: 'M4' },
  ] },
  { label: 'Pengaturan', items: [
    { path: '/properti', label: 'Properti & gedung', icon: Building2, anyOf: ['property.manage'], milestone: 'M1' },
    { path: '/pengguna', label: 'User & role', icon: Shield, anyOf: ['user.manage'] },
    { path: '/pengaturan', label: 'Pengaturan', icon: Settings, anyOf: ['settings.manage'], milestone: 'M1' },
  ] },
];

export const PLATFORM_MENU: MenuGroup[] = [
  { label: 'Platform', items: [
    { path: '/platform', label: 'Dashboard', icon: LayoutGrid, anyOf: ['platform.usage.view'] },
    { path: '/platform/perusahaan', label: 'Company / tenant', icon: Building2, anyOf: ['platform.company.manage'] },
    { path: '/platform/paket', label: 'Paket & subscription', icon: Layers, anyOf: ['platform.subscription.manage'] },
    { path: '/platform/billing', label: 'Billing', icon: CreditCard, anyOf: ['platform.subscription.manage'], milestone: 'M1' },
    { path: '/platform/usage', label: 'Usage monitoring', icon: Activity, anyOf: ['platform.usage.view'] },
    { path: '/platform/audit', label: 'Audit log', icon: Shield, anyOf: ['platform.audit.view'] },
  ] },
];

export const allItems = (groups: MenuGroup[]) => groups.flatMap((g) => g.items);
