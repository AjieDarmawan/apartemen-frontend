'use client';

import { useState } from 'react';
import { useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';

export type Book = 'OPERATOR' | 'ESTATE';
export type BookFilter = Book | 'ALL';

export interface Profile {
  active: boolean; bookMode: 'COMBINED' | 'SEPARATE'; startDate: string | null; estateName: string | null;
  parkingBook: Book; facilityBook: Book; manualApprovalAbove: number; activatedAt: string | null; books: Book[]; today: string; accounts: number;
}

export interface Account {
  id: string; code: string; name: string; type: string; normalBalance: 'DEBIT' | 'CREDIT'; parentId: string | null; isPostable: boolean;
  systemKey: string | null; cashFlowGroup: string | null; isActive: boolean; description: string | null; balance: number; used: boolean;
}

export const ACCOUNT_TYPES: Record<string, string> = {
  ASSET: 'Aset', LIABILITY: 'Kewajiban', EQUITY: 'Ekuitas', REVENUE: 'Pendapatan', COGS: 'Beban pokok pendapatan',
  EXPENSE: 'Beban operasional', OTHER_INCOME: 'Pendapatan lain-lain', OTHER_EXPENSE: 'Beban lain-lain',
};

export const JOURNAL_STATUS: Record<string, string> = { PENDING_APPROVAL: 'Menunggu persetujuan', POSTED: 'Diposting', REJECTED: 'Ditolak', REVERSED: 'Dibalik' };
export const JOURNAL_STATUS_COLOR: Record<string, string> = { PENDING_APPROVAL: '--amb', POSTED: '--grn', REJECTED: '--red', REVERSED: '--gry' };

/** Asal jurnal. Jurnal otomatis (K2 dst.) memakai kode dokumen sumbernya. */
export const SOURCE_TYPES: Record<string, string> = {
  MANUAL: 'Jurnal manual', OPENING: 'Saldo awal', REVERSAL: 'Jurnal pembalik', INVOICE: 'Tagihan sewa', PAYMENT: 'Pembayaran sewa',
  DEPOSIT_ENTRY: 'Deposit', BOOKING: 'Booking (sewa berjalan / check-out / batal)', REVENUE_RECOGNITION: 'Pengakuan pendapatan sewa',
  BUILDING_INVOICE: 'Tagihan iuran', BUILDING_PAYMENT: 'Pembayaran iuran', EXPENSE: 'Pengeluaran',
  PARKING_TICKET: 'Parkir harian', PARKING_PAYMENT: 'Langganan parkir', FACILITY_RESERVATION: 'Sewa fasilitas',
  CASH_TRANSFER: 'Transfer antar rekening', SHIFT_HANDOVER: 'Selisih kas shift',
  GOODS_RECEIPT: 'Barang datang', PURCHASE_RETURN: 'Retur ke vendor', VENDOR_BILL: 'Tagihan vendor', VENDOR_PAYMENT: 'Pembayaran vendor', STOCK_MOVEMENT: 'Mutasi gudang',
  EMPLOYEE_PAYMENT: 'Kasbon & reimburse', ADVANCE_SETTLEMENT: 'Nota kasbon / reimburse',
  RECEIVABLE_ADJUSTMENT: 'Nota kredit & hapus piutang', ALLOWANCE: 'Cadangan piutang', PREPAID: 'Biaya dibayar di muka', PREPAID_AMORTIZATION: 'Pembebanan biaya dibayar di muka',
  RECURRING: 'Jurnal berulang', BANK_STATEMENT: 'Mutasi bank', FISCAL_YEAR: 'Penutup tahun buku',
  ASSET: 'Aset', ASSET_CHANGE: 'Perubahan nilai aset', DEPRECIATION: 'Penyusutan', PROJECT: 'Proyek', ALLOCATION: 'Alokasi biaya',
  OWNER_CHARGE: 'Tagihan ke pemilik unit', OWNER_CHARGE_SETTLEMENT: 'Pelunasan tagihan pemilik', OWNER_STATEMENT: 'Bagi hasil pemilik', OWNER_PAYOUT: 'Pembayaran bagi hasil',
};

export const FLOW_GROUPS: Record<string, string> = { OPERATING: 'Operasi', INVESTING: 'Investasi', FINANCING: 'Pendanaan' };

export const bookLabel = (book: string, profile?: Profile) =>
  book === 'ESTATE' ? (profile?.estateName || 'Pengelola gedung') : book === 'ALL' ? 'Gabungan semua buku' : 'Operator';

export const monthName = (period: string) => new Date(`${period.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Rupiah untuk tabel akuntansi: negatif dalam kurung, nol jadi strip. */
export const amount = (n: number | null | undefined) => {
  const v = Math.round(n ?? 0);
  if (!v) return '–';
  const text = Math.abs(v).toLocaleString('id-ID');
  return v < 0 ? `(${text})` : text;
};

export function useProfile() {
  const { can } = useAuth();
  return useResource<Profile>('/accounting/profile', ['accounting.view', 'report.financial', 'accounting.settings', 'ar.adjust', 'ar.writeoff', 'budget.manage', 'budget.approve'].some((permission) => can(permission)));
}

/** Pilihan buku: hanya tampil di mode pisah. `withAll` menambah pilihan gabungan (untuk laporan). */
export function useBook(profile: Profile | undefined, withAll = false) {
  const [picked, setPicked] = useState<BookFilter>();
  const separate = profile?.bookMode === 'SEPARATE';
  const options: BookFilter[] = separate ? [...(profile?.books ?? ['OPERATOR']), ...(withAll && profile?.books.length === 2 ? ['ALL' as const] : [])] : ['OPERATOR'];
  const book: BookFilter = picked && options.includes(picked) ? picked : options[0]!;
  const select = separate ? <label>Buku<select value={book} onChange={(event) => setPicked(event.target.value as BookFilter)}>
    {options.map((value) => <option key={value} value={value}>{bookLabel(value, profile)}</option>)}
  </select></label> : null;
  return { book, select, separate };
}

export function useAccounts(enabled = true) {
  return useResource<Account[]>('/accounting/accounts', enabled);
}

/** Pilihan akun rinci yang aktif, dikelompokkan per jenis. */
export function AccountOptions({ accounts }: { accounts: Account[] }) {
  const usable = accounts.filter((acc) => acc.isPostable && acc.isActive);
  return <>{Object.entries(ACCOUNT_TYPES).map(([type, label]) => {
    const rows = usable.filter((acc) => acc.type === type);
    return rows.length ? <optgroup key={type} label={label}>{rows.map((acc) => <option key={acc.id} value={acc.id}>{acc.code} · {acc.name}</option>)}</optgroup> : null;
  })}</>;
}

/** Ajak aktifkan akuntansi dulu bila belum aktif. */
export function NotActive({ canSetup }: { canSetup: boolean }) {
  return <div className="empty" role="status">
    <h2>Akuntansi belum diaktifkan</h2>
    <p>{canSetup ? 'Buka tab Pengaturan untuk memilih tanggal mulai dan mode pembukuan, lalu isi saldo awal.' : 'Minta Admin atau Finance mengaktifkan akuntansi di menu Akuntansi → Pengaturan.'}</p>
  </div>;
}
