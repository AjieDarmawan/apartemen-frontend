'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlarmClock, DoorOpen, Users } from 'lucide-react';
import { Card, Chip, cssVar, Empty, Kpi, Modal, useToast } from '@/components/ui';
import { Form, NumberField, QueryState, useWrite } from '@/components/Workspace';
import { get, post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';
import { todayIn } from '@/lib/period';
import type { Facility } from './FacilitiesTab';
import { duration } from './labels';

type Visit = {
  id: string; code: string; reserverName: string; unitNumber: string | null; phone: string | null; participants: number; date: string; startTime: string; endTime: string;
  inside: number; entered: number; exited: number; overtimeMinutes: number; canEnter: boolean;
};
type Live = Facility & { inside: number; left: number; overtime: number; reservations: Visit[] };
type Move = { way: 'enter' | 'leave'; visit: Visit; facility: Live };

/** Keluar masuk: berapa orang di tiap fasilitas sekarang, sisa tempatnya, dan siapa yang jamnya sudah habis. */
export function OccupancyTab() {
  const { user, can } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const path = '/facility-occupancy';
  // Diperbarui tiap menit supaya yang baru lewat jam langsung terlihat.
  const query = useQuery({ queryKey: ['resource', path], queryFn: async () => (await get<Live[]>(path)).data, refetchInterval: 60_000 });
  const [move, setMove] = useState<Move>();
  const rows = query.data ?? [];
  const total = (key: 'inside' | 'overtime') => rows.reduce((sum, row) => sum + row[key], 0);

  return <QueryState pending={query.isPending} error={query.error}>
    <div className="space-y-4">
      <div className="kpis report-kpis">
        <Kpi label="Orang di dalam" value={total('inside')} icon={Users} color="--blu" />
        <Kpi label="Fasilitas sedang dipakai" value={rows.filter((row) => row.inside > 0).length} icon={DoorOpen} color="--grn" />
        <Kpi label="Reservasi lewat jam" value={total('overtime')} icon={AlarmClock} color={total('overtime') ? '--red' : '--gry'} />
      </div>
      {!rows.length && <Card><Empty>Belum ada fasilitas aktif</Empty></Card>}
      {rows.map((facility) => <Card key={facility.id} title={facility.name}
        subtitle={`${facility.inside} dari ${facility.capacity} orang di dalam · ${facility.left ? `sisa ${facility.left} tempat` : 'penuh'} · buka ${facility.openTime}–${facility.closeTime}`}>
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-line" role="meter" aria-label={`Isi ${facility.name}`} aria-valuemin={0} aria-valuemax={facility.capacity} aria-valuenow={facility.inside}>
          <div className="h-full rounded-full" style={{ ...cssVar(facility.left ? '--grn' : '--red'), width: `${Math.min(100, facility.inside / facility.capacity * 100)}%`, background: 'var(--c)' }} />
        </div>
        {!facility.reservations.length ? <p className="text-sm text-muted">Tidak ada orang di dalam dan tidak ada reservasi lagi hari ini.</p> : <ul className="divide-y divide-line">
          {facility.reservations.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{row.reserverName}{row.unitNumber && ` · Unit ${row.unitNumber}`}</p>
              <p className="text-sm">{row.date !== today && `${fd(row.date)} · `}{row.startTime}–{row.endTime} · {row.inside} dari {row.participants} orang di dalam</p>
              <p className="text-xs text-muted">{row.code}{row.phone && ` · ${row.phone}`}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {row.inside > 0 && row.overtimeMinutes > 0 ? <Chip color="--red">Lewat {duration(row.overtimeMinutes)}</Chip>
                : row.inside > 0 ? <Chip color="--grn">Di dalam</Chip>
                  : <Chip color={row.entered ? '--gry' : '--amb'}>{row.entered ? 'Sudah keluar' : 'Belum masuk'}</Chip>}
              {can('facility.book') && row.canEnter && <button type="button" className="btn s p" onClick={() => setMove({ way: 'enter', visit: row, facility })}>Masuk</button>}
              {can('facility.book') && row.inside > 0 && <button type="button" className="btn s" onClick={() => setMove({ way: 'leave', visit: row, facility })}>Keluar</button>}
            </div>
          </li>)}
        </ul>}
      </Card>)}
    </div>
    {move && <MoveDialog move={move} onClose={() => setMove(undefined)} />}
  </QueryState>;
}

function MoveDialog({ move: { way, visit, facility }, onClose }: { move: Move; onClose: () => void }) {
  const toast = useToast();
  const enter = way === 'enter';
  const waiting = visit.participants - visit.inside;
  const most = enter ? Math.min(waiting, facility.left) : visit.inside;
  const save = useWrite((form: FormData) => post(`/facility-reservations/${visit.id}/${way}`, { people: NumberField(form, 'people') }),
    () => { toast(enter ? 'Orang masuk dicatat' : 'Orang keluar dicatat'); onClose(); });
  return <Modal open title={`${enter ? 'Masuk ke' : 'Keluar dari'} ${facility.name}`} onClose={() => { if (!save.isPending) onClose(); }}>
    <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} disabled={most < 1} action={enter ? 'Catat masuk' : 'Catat keluar'}>
      <p className="text-sm text-muted md:col-span-2">{visit.reserverName} · {visit.startTime}–{visit.endTime}. {enter
        ? `Untuk ${visit.participants} orang, ${visit.inside} sudah di dalam. Sisa tempat ${facility.left} orang.` : `${visit.inside} orang masih di dalam.`}</p>
      {most < 1 ? <p className="text-sm text-danger md:col-span-2">Fasilitas penuh. Catat yang keluar dulu.</p>
        : <label className="md:col-span-2">Jumlah orang<input name="people" type="number" required min={1} max={most} defaultValue={most} /></label>}
    </Form>
  </Modal>;
}
