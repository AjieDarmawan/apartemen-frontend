'use client';

import { Card } from '@/components/ui';
import { Form, NumberField, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { TASK_TYPES } from './HousekeepingPage';

type Housekeeping = {
  checkinTime: string; readyBeforeMinutes: number; turnoverHours: number; inspection: boolean; inspectMinutes: number; autoAssign: boolean; readyNotice: 'ALWAYS' | 'ARRIVAL'; checklists: Record<string, string[]>;
};
const TYPES = ['TURNOVER', 'ARRIVAL_PREP', 'STAYOVER', 'DEEP_CLEAN', 'COMPLAINT', 'AREA'];
const lines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

/** Aturan tugas kebersihan: jam check-in, batas kamar siap, pengecekan lead, pembagian otomatis, dan checklist tiap jenis tugas. */
export function HousekeepingSettings() {
  const { data, isPending, error } = useResource<{ housekeeping: Housekeeping }>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', {
    housekeeping: {
      checkinTime: Text(form, 'checkinTime'), readyBeforeMinutes: NumberField(form, 'readyBeforeMinutes'), turnoverHours: NumberField(form, 'turnoverHours'),
      inspection: form.get('inspection') === 'on', inspectMinutes: NumberField(form, 'inspectMinutes'), autoAssign: form.get('autoAssign') === 'on', readyNotice: Text(form, 'readyNotice'),
      checklists: Object.fromEntries(TYPES.map((type) => [type, lines(Text(form, `checklist.${type}`))])),
    },
  }));
  return <Card title="Housekeeping" subtitle="Kamar untuk tamu yang datang hari ini/besok disiapkan otomatis; kamar setelah check-out langsung jadi tugas petugas kebersihan.">
    <QueryState pending={isPending} error={error}>
      {data && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan aturan">
        <label>Jam check-in tamu<input name="checkinTime" type="time" required defaultValue={data.housekeeping.checkinTime} /></label>
        <label>Kamar siap sebelum check-in (menit)<input name="readyBeforeMinutes" type="number" min={0} max={720} required defaultValue={data.housekeeping.readyBeforeMinutes} /></label>
        <label>Target selesai setelah check-out (jam)<input name="turnoverHours" type="number" min={1} max={72} required defaultValue={data.housekeeping.turnoverHours} /></label>
        <label>Kabari resepsionis saat kamar selesai<select name="readyNotice" defaultValue={data.housekeeping.readyNotice}>
          <option value="ALWAYS">Setiap kamar selesai dibersihkan</option>
          <option value="ARRIVAL">Hanya bila ada tamu yang menunggu kamar itu</option>
        </select></label>
        <label className="flex items-center gap-2"><input name="inspection" type="checkbox" defaultChecked={data.housekeeping.inspection} />Kamar baru Siap setelah dicek lead</label>
        <label>Ingatkan lead bila kamar belum dicek setelah (menit)<input name="inspectMinutes" type="number" min={5} max={720} required defaultValue={data.housekeeping.inspectMinutes} /></label>
        <label className="flex items-center gap-2"><input name="autoAssign" type="checkbox" defaultChecked={data.housekeeping.autoAssign} />Bagi tugas otomatis ke petugas yang sedang shift</label>
        {TYPES.map((type) => <label key={type}>Checklist: {TASK_TYPES[type]}
          <textarea name={`checklist.${type}`} rows={4} required defaultValue={data.housekeeping.checklists[type]?.join('\n')} placeholder="Satu langkah per baris" />
        </label>)}
      </Form>}
      {save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Aturan disimpan. Checklist baru berlaku untuk tugas berikutnya.</p>}
    </QueryState>
  </Card>;
}
