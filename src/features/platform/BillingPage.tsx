'use client';

import { useState } from 'react';
import { Card, Modal, PageHeader } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { rp } from '@/lib/format';

type Invoice = { id: string; company: { name: string }; amount: number; period: string; status: string; reference?: string };
type Subscription = { id: string; company: { name: string }; plan: { name: string; priceMonthly: number } };

export function BillingPage() {
  const list = useResource<{ invoices: Invoice[]; subscriptions: Subscription[] }>('/platform/billing/invoices');
  const [pay, setPay] = useState<Invoice>();
  const issue = useWrite((form: FormData) => post('/platform/billing/invoices', { subscriptionId: Text(form, 'subscriptionId'), period: Text(form, 'period') }));
  const payment = useWrite((form: FormData) => post(`/platform/billing/invoices/${pay!.id}/mark-paid`, { reference: Text(form, 'reference') }), () => setPay(undefined));
  return <><PageHeader title="Billing subscription" subtitle="Terbitkan invoice bulanan dan catat pelunasan tenant." />
    <QueryState pending={list.isPending} error={list.error}>
      <div className="space-y-4">
        <Card title="Buat invoice"><Form error={issue.error} pending={issue.isPending} onSubmit={(form) => issue.mutate(form)} action="Terbitkan invoice">
          <label>Subscription<select name="subscriptionId" required><option value="">Pilih subscription</option>{list.data?.subscriptions.map((subscription) => <option key={subscription.id} value={subscription.id}>{subscription.company.name} · {subscription.plan.name} · {rp(subscription.plan.priceMonthly)}</option>)}</select></label>
          <label>Periode<input name="period" type="month" required /></label>
        </Form></Card>
        <Card title="Invoice subscription"><DataTable rows={list.data?.invoices ?? []} columns={[
          { label: 'Perusahaan', render: (row) => row.company.name }, { label: 'Periode', render: (row) => row.period },
          { label: 'Jumlah', render: (row) => rp(row.amount) }, { label: 'Status', render: (row) => row.status },
          { label: 'Aksi', render: (row) => row.status === 'UNPAID' ? <button className="btn s" onClick={() => { payment.reset(); setPay(row); }}>Tandai lunas</button> : row.reference },
        ]} /></Card>
      </div>
    </QueryState>
    <Modal open={!!pay} title={pay?.company.name} onClose={() => setPay(undefined)}>
      <Form error={payment.error} pending={payment.isPending} onSubmit={(form) => payment.mutate(form)} action="Tandai lunas">
        <label>Referensi pembayaran<input name="reference" required minLength={2} maxLength={150} /></label>
        <p>{pay?.period} · {rp(pay?.amount)}</p>
      </Form>
    </Modal>
  </>;
}
