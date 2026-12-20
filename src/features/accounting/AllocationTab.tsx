'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { DataTable, Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { api, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { amount, bookLabel, monthName, useAccounts, type BookFilter, type Profile } from './shared';

type Run = { id: string; period: string; poolAmount: number; units: number; status: string; journalNumber: string | null };
type Rule = { id: string; name: string; propertyId: string; book: string; accountIds: string[]; basis: string; unitTypeIds: string[]; isActive: boolean; runs: Run[] };
type Preview = { pool: number; accounts: { id: string; code: string; name: string; amount: number }[]; units: { id: string; number: string; weight: number; amount: number }[]; posted: boolean };
type Property = { id: string; name: string; unitTypes: { id: string; name: string }[] };
const BASIS: Record<string, string> = { AREA_M2: 'Luas unit (m²)', UNIT_COUNT: 'Rata per unit', OCCUPIED_NIGHTS: 'Malam terisi' };
const WEIGHT: Record<string, string> = { AREA_M2: 'm²', UNIT_COUNT: 'unit', OCCUPIED_NIGHTS: 'malam' };

/** Membagi biaya bersama ke unit supaya laba rugi per unit lengkap. Laba rugi gedung tidak berubah. */
export function AllocationTab({ profile, book, bookSelect }: { profile: Profile; book: BookFilter; bookSelect: React.ReactNode }) {
  const { can } = useAuth();
  const rules = useResource<Rule[]>(`/accounting/allocation-rules?book=${book}`);
  const properties = useResource<Property[]>('/properties', can('unit.view'));
  const [editing, setEditing] = useState<Rule | 'new'>();
  const [running, setRunning] = useState<Rule>();
  const place = (id: string) => properties.data?.find((row) => row.id === id)?.name ?? '—';
  const write = can('accounting.journal');
  return <Card title="Alokasi biaya bersama" subtitle="Bagi biaya yang tidak menempel ke satu unit, misalnya listrik lobi atau gaji satpam, ke semua unit. Hasilnya tampil di Laba rugi per unit; laba rugi gedung tidak berubah."
    actions={write && can('unit.view') && <button className="btn p" onClick={() => setEditing('new')}><Plus size={17} aria-hidden />Buat aturan</button>}>
    {bookSelect && <div className="list-filters">{bookSelect}</div>}
    <QueryState pending={rules.isPending} error={rules.error}>
      <DataTable rows={rules.data ?? []} empty="Belum ada aturan alokasi" columns={[
        { label: 'Aturan', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{[place(row.propertyId), profile.bookMode === 'SEPARATE' && bookLabel(row.book, profile)].filter(Boolean).join(' · ')}</p></> },
        { label: 'Dibagi menurut', render: (row) => <>{BASIS[row.basis]}<p className="text-xs text-muted">{row.accountIds.length} akun beban</p></> },
        { label: 'Terakhir dijalankan', render: (row) => { const run = row.runs.find((item) => item.status === 'POSTED'); return run ? <>{monthName(run.period)}<p className="text-xs text-muted">{amount(run.poolAmount)} ke {run.units} unit</p></> : 'Belum pernah'; } },
        { label: 'Status', render: (row) => <Chip color={row.isActive ? '--grn' : '--gry'}>{row.isActive ? 'Aktif' : 'Nonaktif'}</Chip> },
        { label: 'Aksi', render: (row) => <div className="flex flex-wrap gap-2"><button className="btn s" onClick={() => setRunning(row)}>{write ? 'Hitung bulan' : 'Lihat'}</button>{write && can('unit.view') && <button className="btn s" onClick={() => setEditing(row)}>Ubah</button>}</div> },
      ]} />
    </QueryState>
    <Modal side open={!!editing} title={editing === 'new' ? 'Aturan alokasi baru' : 'Ubah aturan alokasi'} onClose={() => setEditing(undefined)}>
      {editing && <QueryState pending={properties.isPending} error={properties.error}>{properties.data && <RuleForm key={editing === 'new' ? 'new' : editing.id} rule={editing === 'new' ? undefined : editing} profile={profile} properties={properties.data} onDone={() => setEditing(undefined)} />}</QueryState>}
    </Modal>
    <Modal wide open={!!running} title={running?.name} onClose={() => setRunning(undefined)}>{running && <RunView rule={rules.data?.find((row) => row.id === running.id) ?? running} profile={profile} write={write} />}</Modal>
  </Card>;
}

function RuleForm({ rule, profile, properties, onDone }: { rule?: Rule; profile: Profile; properties: Property[]; onDone: () => void }) {
  const toast = useToast();
  const accounts = useAccounts();
  const [propertyId, setPropertyId] = useState(rule?.propertyId ?? properties[0]?.id ?? '');
  const [picked, setPicked] = useState(rule?.accountIds ?? []);
  const [types, setTypes] = useState(rule?.unitTypeIds ?? []);
  const toggle = (list: string[], id: string) => list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
  const usable = (accounts.data ?? []).filter((acc) => acc.isPostable && ['COGS', 'EXPENSE'].includes(acc.type) && (acc.isActive || picked.includes(acc.id)));
  const save = useWrite((form: FormData) => {
    const body = { name: Text(form, 'name'), propertyId, accountIds: picked, unitTypeIds: types, basis: Text(form, 'basis'), isActive: form.has('isActive'), ...(profile.bookMode === 'SEPARATE' ? { book: Text(form, 'book') } : {}) };
    return rule ? api(`/accounting/allocation-rules/${rule.id}`, { method: 'PUT', body: JSON.stringify(body) }) : post('/accounting/allocation-rules', body);
  }, () => { toast('Aturan alokasi disimpan'); onDone(); });
  return <QueryState pending={accounts.isPending} error={accounts.error}><Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan aturan" disabled={!picked.length || !propertyId}>
    <label className="md:col-span-2">Nama<input name="name" required minLength={3} maxLength={120} defaultValue={rule?.name} placeholder="Mis. Listrik & kebersihan area bersama" /></label>
    <label>Properti<select value={propertyId} onChange={(event) => { setPropertyId(event.target.value); setTypes([]); }}>{properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <label>Dibagi menurut<select name="basis" defaultValue={rule?.basis ?? 'AREA_M2'}>{Object.entries(BASIS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {profile.bookMode === 'SEPARATE' && <label>Buku<select name="book" defaultValue={rule?.book ?? profile.books[0]}>{profile.books.map((book) => <option key={book} value={book}>{bookLabel(book, profile)}</option>)}</select></label>}
    <fieldset className="md:col-span-2"><legend className="mb-2 font-bold">Akun yang dibagi</legend>
      <div className="max-h-64 space-y-1 overflow-auto rounded-panel border border-line p-3">{usable.map((acc) => <label key={acc.id} className="flex items-center"><input type="checkbox" checked={picked.includes(acc.id)} onChange={() => setPicked(toggle(picked, acc.id))} />{acc.code} · {acc.name}</label>)}</div></fieldset>
    <fieldset className="md:col-span-2"><legend className="mb-2 font-bold">Tipe unit yang ikut menanggung</legend>
      <p className="mb-2 text-sm text-muted">Kosongkan bila semua tipe unit ikut.</p>
      <div className="flex flex-wrap gap-4">{properties.find((row) => row.id === propertyId)?.unitTypes.map((type) => <label key={type.id} className="flex items-center"><input type="checkbox" checked={types.includes(type.id)} onChange={() => setTypes(toggle(types, type.id))} />{type.name}</label>)}</div></fieldset>
    <label className="flex items-center md:col-span-2"><input type="checkbox" name="isActive" defaultChecked={rule?.isActive ?? true} />Aktif</label>
  </Form></QueryState>;
}

function RunView({ rule, profile, write }: { rule: Rule; profile: Profile; write: boolean }) {
  const toast = useToast();
  // Alokasi baru bisa dijalankan setelah bulannya berakhir, jadi mulai dari bulan lalu.
  const months: string[] = [];
  for (let at = new Date(`${profile.today.slice(0, 7)}-01T00:00:00Z`); months.length < 12;) {
    at.setUTCMonth(at.getUTCMonth() - 1);
    const month = at.toISOString().slice(0, 10);
    if (profile.startDate && month < `${profile.startDate.slice(0, 7)}-01`) break;
    months.push(month);
  }
  const [period, setPeriod] = useState(months[0] ?? '');
  const preview = useResource<Preview>(`/accounting/allocation-rules/${rule.id}/preview?period=${period}`, !!period);
  const save = useWrite(() => post<{ journalNumber: string }>(`/accounting/allocation-rules/${rule.id}/run`, { period }), ({ data }) => toast(`Alokasi ${monthName(period)} dijurnal sebagai ${data.journalNumber}`));
  const undo = useWrite((id: string) => post(`/accounting/allocation-runs/${id}/reverse`), () => toast('Alokasi dibatalkan'));
  const d = preview.data;
  if (!period) return <p className="text-sm text-muted">Belum ada bulan yang selesai sejak akuntansi aktif. Alokasi dijalankan setelah bulannya berakhir.</p>;
  return <div className="space-y-5">
    <div className="list-filters"><label>Bulan<select value={period} onChange={(event) => { setPeriod(event.target.value); save.reset(); }}>{months.map((month) => <option key={month} value={month}>{monthName(month)}</option>)}</select></label></div>
    <QueryState pending={preview.isPending} error={preview.error}>{d && <>
      <div className="flex flex-wrap items-center gap-3">
        <p>Dibagi <b className="tabular-nums">{amount(d.pool)}</b> ke {d.units.length} unit menurut {BASIS[rule.basis]!.toLowerCase()}.</p>{d.posted && <Chip color="--grn">Sudah dijurnal</Chip>}
        {write && d.accounts.length > 0 && d.units.length > 0 && rule.isActive && <button className="btn p ml-auto" disabled={save.isPending} onClick={() => save.mutate(undefined)}>{d.posted ? 'Hitung ulang & jurnal' : 'Jurnalkan alokasi'}</button>}
      </div>
      {write && !rule.isActive && <p className="note">Aturan ini nonaktif. Aktifkan lewat Ubah sebelum menjurnalkan alokasi.</p>}
      {Boolean(save.error) && <ErrorState error={save.error} />}
      {!d.accounts.length ? <p className="text-sm text-muted">Tidak ada biaya tanpa unit di akun yang dipilih pada bulan ini.</p> : <div className="grid items-start gap-5 md:grid-cols-2">
        <DataTable rows={d.accounts} columns={[{ label: 'Akun', render: (row) => `${row.code} · ${row.name}` }, { label: 'Nilai', render: (row) => <span className="tabular-nums">{amount(row.amount)}</span> }]} />
        <div className="max-h-96 overflow-auto"><DataTable rows={d.units} empty="Tidak ada unit yang memenuhi" columns={[{ label: 'Unit', render: (row) => row.number }, { label: 'Bobot', render: (row) => <span className="tabular-nums">{row.weight.toLocaleString('id-ID')} {WEIGHT[rule.basis]}</span> }, { label: 'Bagian', render: (row) => <span className="tabular-nums">{amount(row.amount)}</span> }]} /></div>
      </div>}
    </>}</QueryState>
    {rule.runs.length > 0 && <section><h3 className="mb-2 font-bold">Riwayat</h3>{Boolean(undo.error) && <ErrorState error={undo.error} />}
      <DataTable rows={rule.runs} columns={[
        { label: 'Bulan', render: (row) => monthName(row.period) }, { label: 'Nilai', render: (row) => <><span className="tabular-nums">{amount(row.poolAmount)}</span><p className="text-xs text-muted">{row.units} unit · {row.journalNumber}</p></> },
        { label: 'Status', render: (row) => <Chip color={row.status === 'POSTED' ? '--grn' : '--gry'}>{row.status === 'POSTED' ? 'Dijurnal' : 'Dibatalkan'}</Chip> },
        { label: 'Aksi', render: (row) => write && row.status === 'POSTED' ? <button className="btn s d" disabled={undo.isPending} onClick={() => undo.mutate(row.id)}>Batalkan</button> : null },
      ]} /></section>}
  </div>;
}
