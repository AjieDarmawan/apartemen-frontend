'use client';

import { Card } from '@/components/ui';
import { Form, NumberField, QueryState, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { PRIORITIES } from '@/features/operations/labels';
import { SEVERITIES } from '@/features/security/labels';

type Sla = Record<'URGENT' | 'HIGH' | 'NORMAL' | 'LOW', { respondMinutes: number; resolveHours: number }>;
const ORDER = ['URGENT', 'HIGH', 'NORMAL', 'LOW'] as const;
const LEVELS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;

/** Target waktu komplain per prioritas. Berlaku untuk komplain baru; yang sudah dicatat memakai target saat dicatat. */
export function SlaSettings() {
  const { data, isPending, error } = useResource<{ complaintSla: Sla; incidentSla: Record<(typeof LEVELS)[number], number>; slaTargetPct: number }>('/settings');
  const save = useWrite((form: FormData) => patch('/settings', {
    complaintSla: Object.fromEntries(ORDER.map((key) => [key, {
      respondMinutes: NumberField(form, `${key}.respond`), resolveHours: NumberField(form, `${key}.resolve`),
    }])),
    incidentSla: Object.fromEntries(LEVELS.map((key) => [key, NumberField(form, `incident.${key}`)])),
    slaTargetPct: NumberField(form, 'slaTargetPct'),
  }));
  return <Card title="Target waktu (SLA)" subtitle="Lewat target, komplain dieskalasi ke SPV dan admin, dan kejadian keamanan diingatkan ke kepala keamanan. Target komplain berlaku untuk komplain baru.">
    <QueryState pending={isPending} error={error}>
      {data && <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan target">
        {ORDER.map((key) => <fieldset key={key} className="grid grid-cols-2 gap-3 md:col-span-2">
          <legend className="mb-1 font-bold">{PRIORITIES[key]}</legend>
          <label>Mulai ditangani dalam (menit)<input name={`${key}.respond`} type="number" min={5} max={10080} required defaultValue={data.complaintSla[key].respondMinutes} /></label>
          <label>Selesai dalam (jam)<input name={`${key}.resolve`} type="number" min={1} max={2160} required defaultValue={data.complaintSla[key].resolveHours} /></label>
        </fieldset>)}
        <fieldset className="grid grid-cols-2 gap-3 md:col-span-2 lg:grid-cols-4">
          <legend className="mb-1 font-bold">Kejadian keamanan ditutup dalam (jam)</legend>
          {LEVELS.map((key) => <label key={key}>{SEVERITIES[key]}<input name={`incident.${key}`} type="number" min={1} max={720} required defaultValue={data.incidentSla[key]} /></label>)}
        </fieldset>
        <label>Target tepat waktu di laporan SLA (%)<input name="slaTargetPct" type="number" min={50} max={100} required defaultValue={data.slaTargetPct} /></label>
      </Form>}
      {save.isSuccess && <p className="mt-3 text-sm text-primary" role="status">Target disimpan.</p>}
    </QueryState>
  </Card>;
}
