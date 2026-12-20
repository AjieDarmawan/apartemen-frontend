'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, Modal, useToast } from '@/components/ui';
import { DataTable, Form, NumberField, QueryState, Text, useWrite } from '@/components/Workspace';
import { FEE_KINDS } from '@/features/building/labels';
import { api, patch, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { percent, useTaxCodes, type AllowancePct, type TaxCode, type TaxSettings } from './tax';

const KINDS: Record<string, string> = { VAT_OUT: 'PPN keluaran', VAT_IN: 'PPN masukan', WHT_23: 'PPh 23', WHT_4_2: 'PPh 4(2)' };
const TAXABLE = ['IPL', 'SERVICE_CHARGE', 'ELECTRICITY', 'WATER', 'OTHER'];
const AGES: [keyof AllowancePct, string][] = [['current', 'Belum jatuh tempo'], ['d30', '1–30 hari'], ['d60', '31–60 hari'], ['d90', '61–90 hari'], ['over90', 'Lebih dari 90 hari']];

/** Kode pajak, pengaturan PPN, dan persen cadangan piutang. */
export function TaxTab() {
  const { can } = useAuth();
  const data = useTaxCodes();
  const [editing, setEditing] = useState<TaxCode | 'new'>();
  const write = can('accounting.settings');
  return <QueryState pending={data.isPending} error={data.error}>{data.data && <div className="space-y-4">
    <Card title="Kode pajak" subtitle="Tarif contoh belum aktif. Cocokkan dulu dengan konsultan pajak Anda, lalu aktifkan yang dipakai."
      actions={write && <button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Tambah kode</button>}>
      <DataTable rows={data.data.codes} columns={[
        { label: 'Kode', render: (row) => <><b>{row.code}</b><p className="text-xs text-muted">{row.name}</p></> }, { label: 'Jenis', render: (row) => KINDS[row.kind] },
        { label: 'Tarif', render: (row) => <>{percent(row.rateBp)}{row.dppRatioBp < 10_000 && <p className="text-xs text-muted">dari {percent(row.dppRatioBp)} nilai · efektif {percent(row.rateBp * row.dppRatioBp / 10_000)}</p>}</> },
        { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Dipakai' : 'Belum aktif'}</Chip> },
        { label: 'Aksi', render: (row) => write && <button className="btn s" onClick={() => setEditing(row)}>Ubah</button> },
      ]} />
    </Card>
    <SettingsCards key={JSON.stringify([data.data.tax, data.data.allowancePct])} codes={data.data.codes} tax={data.data.tax} pct={data.data.allowancePct} write={write} />
    <Modal open={!!editing} title={editing === 'new' ? 'Kode pajak baru' : `Ubah ${editing?.code ?? ''}`} onClose={() => setEditing(undefined)}>{editing && <CodeForm code={editing === 'new' ? undefined : editing} onDone={() => setEditing(undefined)} />}</Modal>
  </div>}</QueryState>;
}

function CodeForm({ code, onDone }: { code?: TaxCode; onDone: () => void }) {
  const toast = useToast();
  const save = useWrite((form: FormData) => {
    const body = { code: Text(form, 'code'), name: Text(form, 'name'), rateBp: Math.round(NumberField(form, 'rate') * 100), dppRatioBp: Math.round(NumberField(form, 'dpp') * 100), isActive: form.has('isActive') };
    return code ? patch(`/accounting/tax-codes/${code.id}`, body) : post('/accounting/tax-codes', { ...body, kind: Text(form, 'kind') });
  }, () => { toast('Kode pajak disimpan'); onDone(); });
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan kode pajak">
    <label>Kode<input name="code" required maxLength={20} defaultValue={code?.code} placeholder="PPH23-SEWA" /></label>
    <label>Jenis{code ? <input readOnly value={KINDS[code.kind]} /> : <select name="kind">{Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}</label>
    <label className="md:col-span-2">Nama<input name="name" required minLength={2} maxLength={80} defaultValue={code?.name} /></label>
    <label>Tarif (%)<input name="rate" type="number" required min={0.01} max={100} step={0.01} defaultValue={code ? code.rateBp / 100 : undefined} /></label>
    <label>Dasar pengenaan (% dari nilai)<input name="dpp" type="number" required min={0.01} max={100} step={0.01} defaultValue={code ? code.dppRatioBp / 100 : 100} /></label>
    <label className="flex items-center md:col-span-2"><input type="checkbox" name="isActive" defaultChecked={code?.isActive ?? false} />Sudah dicek, pakai kode ini</label>
    <p className="text-sm text-muted md:col-span-2">Perubahan tarif hanya berlaku untuk dokumen baru.</p>
  </Form>;
}

function SettingsCards({ codes, tax, pct, write }: { codes: TaxCode[]; tax: TaxSettings; pct: AllowancePct; write: boolean }) {
  const toast = useToast();
  const [pkp, setPkp] = useState(tax.isPkp);
  const [building, setBuilding] = useState(tax.buildingTaxCodeId ?? '');
  const put = (body: object) => api('/accounting/finance-settings', { method: 'PUT', body: JSON.stringify(body) });
  const saveTax = useWrite((form: FormData) => put({ tax: { isPkp: pkp, npwp: Text(form, 'npwp'), rentTaxCodeId: (pkp && Text(form, 'rentTaxCodeId')) || null, buildingTaxCodeId: (pkp && building) || null, buildingTaxKinds: pkp && building ? form.getAll('kinds').map(String) : [] } }), () => toast('Pengaturan PPN disimpan'));
  const savePct = useWrite((form: FormData) => put({ allowancePct: Object.fromEntries(AGES.map(([key]) => [key, NumberField(form, key)])) }), () => toast('Persen cadangan disimpan'));
  const outs = codes.filter((row) => row.kind === 'VAT_OUT' && row.isActive);
  const options = <><option value="">Tidak kena PPN</option>{outs.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</>;
  return <div className="grid items-start gap-4 lg:grid-cols-2">
    <Card title="PPN keluaran" subtitle="Harga sewa dan iuran dianggap sudah termasuk PPN. Yang dibayar penyewa tidak berubah; PPN-nya dipisah dari pendapatan.">
      <Form onSubmit={(form) => saveTax.mutate(form)} pending={saveTax.isPending} error={saveTax.error} action="Simpan PPN" disabled={!write}>
        <label className="flex items-center md:col-span-2"><input type="checkbox" checked={pkp} onChange={(event) => setPkp(event.target.checked)} />Perusahaan adalah PKP (pengusaha kena pajak)</label>
        <label className="md:col-span-2">NPWP<input name="npwp" maxLength={30} defaultValue={tax.npwp} /></label>
        {pkp && <><label>PPN untuk sewa<select name="rentTaxCodeId" defaultValue={tax.rentTaxCodeId ?? ''}>{options}</select></label>
          <label>PPN untuk iuran<select value={building} onChange={(event) => setBuilding(event.target.value)}>{options}</select></label>
          {building && <fieldset className="md:col-span-2"><legend className="mb-2 font-bold">Jenis iuran yang kena PPN</legend><div className="flex flex-wrap gap-4">{TAXABLE.map((kind) => <label key={kind} className="flex items-center"><input type="checkbox" name="kinds" value={kind} defaultChecked={tax.buildingTaxKinds.includes(kind)} />{FEE_KINDS[kind]}</label>)}</div></fieldset>}
          {!outs.length && <p className="text-sm text-muted md:col-span-2">Aktifkan dulu satu kode PPN keluaran di atas.</p>}</>}
      </Form>
    </Card>
    <Card title="Persen cadangan piutang" subtitle="Dipakai di Piutang › Cadangan piutang, menurut lamanya tagihan lewat jatuh tempo.">
      <Form onSubmit={(form) => savePct.mutate(form)} pending={savePct.isPending} error={savePct.error} action="Simpan persen" disabled={!write}>
        {AGES.map(([key, label]) => <label key={key}>{label} (%)<input name={key} type="number" required min={0} max={100} step={0.01} defaultValue={pct[key]} /></label>)}
      </Form>
    </Card>
  </div>;
}
