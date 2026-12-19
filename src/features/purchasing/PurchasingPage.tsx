'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, PageHeader, useToast } from '@/components/ui';
import { Form, NumberField, QueryState, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BillsTab } from './BillsTab';
import { OrdersTab } from './OrdersTab';
import { AgingTab, PaymentsTab } from './PaymentsTab';
import { RequestsTab, type PurchaseRequest } from './RequestsTab';
import { VendorsTab } from './VendorsTab';
import type { Options } from './shared';

const ORDER = ['purchase.order', 'purchase.approve', 'purchase.approve.high', 'purchase.receive', 'bill.manage', 'bill.pay', 'accounting.view'];
const BILL = ['bill.manage', 'bill.pay', 'purchase.approve', 'purchase.approve.high', 'accounting.view', 'report.financial'];
const TABS: [string, string, string[]][] = [
  ['permintaan', 'Permintaan', ['purchase.request', 'purchase.order', 'purchase.approve']], ['', 'PO & barang datang', ORDER], ['tagihan', 'Tagihan vendor', BILL], ['pembayaran', 'Pembayaran', BILL], ['umur-utang', 'Umur utang', BILL],
  ['vendor', 'Vendor', ['vendor.manage', ...ORDER]], ['pengaturan', 'Batas persetujuan', ['settings.manage']],
];

/** Pembelian dari permintaan sampai lunas: permintaan → PO → barang datang → tagihan → bayar. */
export function PurchasingPage() {
  const router = useRouter();
  const search = useSearchParams();
  const { can } = useAuth();
  const [from, setFrom] = useState<PurchaseRequest>();
  const tabs = TABS.filter(([, , permissions]) => permissions.some((key) => can(key)));
  const requested = search.get('tab') ?? '';
  const tab = tabs.some(([value]) => value === requested) ? requested : tabs[0]?.[0] ?? '';
  const go = (value: string) => router.replace(value ? `/pembelian?tab=${value}` : '/pembelian', { scroll: false });
  return <>
    <PageHeader title="Pembelian" subtitle="Belanja lewat vendor, dari permintaan barang sampai tagihannya lunas." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan pembelian">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''} onClick={() => go(value)}>{label}</button>)}
    </div>
    {tab === 'permintaan' ? <RequestsTab lowStock={search.get('stok') === 'menipis'} onLowStockClose={() => go('permintaan')} onOrder={(row) => { setFrom(row); go(''); }} />
      : tab === 'tagihan' ? <BillsTab /> : tab === 'pembayaran' ? <PaymentsTab /> : tab === 'umur-utang' ? <AgingTab /> : tab === 'vendor' ? <VendorsTab /> : tab === 'pengaturan' ? <LimitsTab />
        : <OrdersTab from={from} onFromClose={() => setFrom(undefined)} />}
  </>;
}

function LimitsTab() {
  const toast = useToast();
  const settings = useResource<{ purchasing: Options['purchasing'] }>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', { purchasing: Object.fromEntries(['approvalAbove', 'highAbove', 'billTolerancePct', 'advanceDueDays', 'receiptAbove'].map((key) => [key, NumberField(form, key)])) }), () => toast('Batas persetujuan disimpan'));
  const value = settings.data?.purchasing;
  return <Card title="Batas persetujuan" subtitle="Berlaku untuk PO, tagihan, dan kasbon berikutnya.">
    <QueryState pending={settings.isPending} error={settings.error}>{value && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan">
      <label>PO dan tagihan tanpa PO perlu disetujui bila di atas (Rp)<input name="approvalAbove" type="number" required min={0} defaultValue={value.approvalAbove} /></label>
      <label>Harus disetujui Owner / Management bila di atas (Rp)<input name="highAbove" type="number" required min={0} defaultValue={value.highAbove} /></label>
      <label>Harga tagihan boleh lebih tinggi dari PO sampai (%)<input name="billTolerancePct" type="number" required min={0} max={100} step={0.1} defaultValue={value.billTolerancePct} /></label>
      <label>Batas pertanggungjawaban kasbon (hari)<input name="advanceDueDays" type="number" required min={1} max={90} defaultValue={value.advanceDueDays} /></label>
      <label>Foto nota kasbon wajib untuk belanja di atas (Rp)<input name="receiptAbove" type="number" required min={0} defaultValue={value.receiptAbove} /></label>
      <p className="text-sm text-muted md:col-span-2">PO kecil ke vendor yang sama dalam 7 hari dijumlahkan, jadi satu kebutuhan tidak bisa dipecah untuk menghindari persetujuan.</p>
    </Form>}</QueryState>
  </Card>;
}
