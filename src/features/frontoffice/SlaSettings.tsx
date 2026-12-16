'use client';

import { Card } from '@/components/ui';
import { Form, NumberField, QueryState, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { PRIORITIES } from '@/features/operations/labels';

type Sla = Record<'URGENT' | 'HIGH' | 'NORMAL' | 'LOW', { respondMinutes: number; resolveHours: number }>;
const ORDER = ['URGENT', 'HIGH', 'NORMAL', 'LOW'] as const;

/** Target waktu komplain per prioritas. Berlaku untuk komplain baru; yang sudah dicatat memakai target saat dicatat. */
export function SlaSettings() {
  const { data, isPending, error } = useResource<{ complaintSla: Sla }>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', {
    complaintSla: Object.fromEntries(ORDER.map((key) => [key, {
      respondMinutes: NumberField(form, `${key}.respond`), resolveHours: NumberField(form, `${key}.resolve`),
    }])),
  }));
  return <Card title="Target waktu komplain (SLA)" subtitle="Lewat target, komplain otomatis dieskalasi ke SPV dan admin. Perubahan berlaku untuk komplain baru.">
    <QueryState pending={isPending} error={error}>
      {data && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan target">
        {ORDER.map((key) => <fieldset key={key} className="grid grid-cols-2 gap-3 md:col-span-2">
          <legend className="mb-1 font-bold">{PRIORITIES[key]}</legend>
          <label>Mulai ditangani dalam (menit)<input name={`${key}.respond`} type="number" min={5} max={10080} required defaultValue={data.complaintSla[key].respondMinutes} /></label>
          <label>Selesai dalam (jam)<input name={`${key}.resolve`} type="number" min={1} max={2160} required defaultValue={data.complaintSla[key].resolveHours} /></label>
        </fieldset>)}
      </Form>}
      {save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Target disimpan.</p>}
    </QueryState>
  </Card>;
}
