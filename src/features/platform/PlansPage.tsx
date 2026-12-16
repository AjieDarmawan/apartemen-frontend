'use client';

import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { patch, post } from '../../lib/api';
import { rp } from '../../lib/format';
import { Chip, Modal, PageHeader, useToast } from '../../components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '../../components/Workspace';
import type { Plan } from './types';

/** Kosong = tanpa batas (null), sesuai aturan kuota di backend. */
const quota = (form: FormData, field: string) => (Text(form, field) ? NumberField(form, field) : null);

export function PlansPage() {
  const plans = useResource<Plan[]>('/platform/plans');
  const [editing, setEditing] = useState<Plan | 'new'>();
  return (
    <>
      <PageHeader title="Paket & subscription" subtitle="Kuota unit & user per paket. Ganti paket tenant dari menu Company / tenant."
        actions={<button className="btn p" onClick={() => setEditing('new')}><Plus size={16} />Tambah paket</button>} />
      <QueryState pending={plans.isPending} error={plans.error}>
        <div className="grid g4">
          {plans.data?.map((p) => (
            <section key={p.id} className={`card plan${p.name === 'Growth' ? ' hl' : ''}`} style={p.isActive ? undefined : { opacity: 0.65 }}>
              <h2>{p.name} {!p.isActive && <Chip color="--gry">Nonaktif</Chip>}</h2>
              <b className="price">{p.priceMonthly ? rp(p.priceMonthly) : 'Custom'}</b>
              <span className="sub">{p.priceMonthly ? 'per bulan' : 'hubungi sales'}</span>
              <div className="sub"><b style={{ color: 'var(--ink)' }}>{p.unitQuota ?? 'Tanpa batas'}</b> unit · <b style={{ color: 'var(--ink)' }}>{p.userQuota ?? 'Tanpa batas'}</b> user</div>
              <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <div className="sub">{p.subscriptions} subscription</div>
              <button className="btn s" onClick={() => setEditing(p)}><Pencil size={14} />Ubah</button>
            </section>
          ))}
        </div>
      </QueryState>
      {editing && <PlanDialog plan={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function PlanDialog({ plan, onClose }: { plan?: Plan; onClose: () => void }) {
  const toast = useToast();
  const save = useWrite((form: FormData) => {
    const input = {
      name: Text(form, 'name'), priceMonthly: NumberField(form, 'priceMonthly'),
      unitQuota: quota(form, 'unitQuota'), userQuota: quota(form, 'userQuota'),
      features: Text(form, 'features').split('\n').map((f) => f.trim()).filter(Boolean),
      isActive: form.has('isActive'),
    };
    return plan ? patch(`/platform/plans/${plan.id}`, input) : post('/platform/plans', input);
  }, () => { toast(plan ? 'Paket diperbarui' : 'Paket ditambahkan'); onClose(); });

  return (
    <Modal open onClose={onClose} title={plan ? `Ubah paket ${plan.name}` : 'Tambah paket'}>
      {plan && plan.subscriptions > 0 && <p className="note">Perubahan kuota & harga berlaku untuk {plan.subscriptions} subscription yang memakai paket ini (harga baru dipakai di invoice berikutnya).</p>}
      <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan paket">
        <label>Nama paket<input name="name" required minLength={2} maxLength={60} defaultValue={plan?.name} /></label>
        <label>Harga per bulan (Rp, 0 = custom)<input name="priceMonthly" type="number" min={0} required defaultValue={plan?.priceMonthly ?? 0} /></label>
        <label>Kuota unit (kosong = tanpa batas)<input name="unitQuota" type="number" min={1} defaultValue={plan?.unitQuota ?? ''} /></label>
        <label>Kuota user (kosong = tanpa batas)<input name="userQuota" type="number" min={1} defaultValue={plan?.userQuota ?? ''} /></label>
        <label className="md:col-span-2">Fitur (satu per baris)<textarea name="features" rows={4} defaultValue={plan?.features.join('\n')} /></label>
        <label className="md:col-span-2 flex items-center"><input name="isActive" type="checkbox" defaultChecked={plan?.isActive ?? true} />Aktif — bisa dipilih untuk tenant baru & ganti paket</label>
      </Form>
    </Modal>
  );
}
