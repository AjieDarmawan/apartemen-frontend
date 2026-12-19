'use client';

import { useState, type ReactNode } from 'react';
import { AlarmClock, BedDouble, CheckCheck, ClipboardCheck, ShieldCheck, Siren, Sparkles, Timer } from 'lucide-react';
import { Card, Kpi, PageHeader } from '@/components/ui';
import { DataTable, QueryState, useResource } from '@/components/Workspace';
import { useAuth } from '@/lib/auth';
import { defaultPeriod, todayIn } from '@/lib/period';
import { PeriodFilter } from './PeriodFilter';

type Stats = { tasks: number; done: number; judged: number; onTime: number; onTimeRate: number | null; firstPassRate: number | null; cleanMinutes: number | null };
type Sla = {
  target: number;
  departments: string[];
  housekeeping: null | {
    summary: Stats & { assignMinutes: number | null; inspectMinutes: number | null; arrivals: number; arrivalsReady: number; arrivalsReadyRate: number | null; openLate: number };
    byType: (Stats & { type: string; label: string })[];
    staff: (Stats & { id: string; name: string })[];
  };
  security: null | {
    incidents: { total: number; resolved: number; judged: number; onTime: number; onTimeRate: number | null; resolveHours: number | null; openLate: number };
    patrol: { slots: number; done: number; missed: number; complianceRate: number | null };
  };
  complaints: { department: string; label: string; total: number; respondOnTimeRate: number | null; resolveOnTimeRate: number | null; resolveHours: number | null; rating: number | null; openLate: number }[];
};

/** Persen dengan warna: hijau bila memenuhi target, merah bila di bawahnya. */
function Rate({ value, target }: { value: number | null; target: number }) {
  if (value == null) return <span className="text-[var(--mute)]">–</span>;
  return <b style={{ color: `var(${value >= target ? '--grn' : '--red'})` }}>{value}%</b>;
}
const rateColor = (value: number | null, target: number) => (value == null ? '--gry' : value >= target ? '--grn' : '--red');
const pctText = (value: number | null) => (value == null ? '–' : `${value}%`);
const minutesText = (value: number | null) => (value == null ? '–' : value >= 90 ? `${Math.round(value / 6) / 10} jam` : `${value} mnt`);
const hoursText = (value: number | null) => (value == null ? '–' : `${value} jam`);

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

export function SlaPage() {
  const { user } = useAuth();
  const [today] = useState(() => todayIn(user?.company?.timezone));
  const [range, setRange] = useState(() => defaultPeriod(today));
  const [propertyId, setPropertyId] = useState('');
  const valid = !!range.from && !!range.to && range.from <= range.to;
  const report = useResource<Sla>(`/reports/sla?${new URLSearchParams({ ...range, ...(propertyId ? { propertyId } : {}) })}`, valid);
  const data = report.data;
  const target = data?.target ?? 90;

  return <>
    <PageHeader title="SLA departemen" subtitle={`Ketepatan waktu housekeeping, keamanan, dan penanganan komplain. Target ${target}% (bisa diubah di Pengaturan).`} />
    <PeriodFilter range={range} onRange={setRange} propertyId={propertyId} onProperty={setPropertyId} />
    <QueryState pending={report.isPending && valid} error={report.error}>
      {data && <div className="grid gap-5">
        {data.housekeeping && (() => {
          const { summary, byType, staff } = data.housekeeping;
          return <Card title="Housekeeping" subtitle="Tugas dihitung menurut batas waktunya. Yang belum lewat batas dan belum selesai belum dinilai.">
            <Grid>
              <Kpi label="Tugas selesai tepat waktu" value={pctText(summary.onTimeRate)} sub={`${summary.onTime} dari ${summary.judged} tugas`} color={rateColor(summary.onTimeRate, target)} icon={AlarmClock} />
              <Kpi label="Kamar siap sebelum tamu datang" value={pctText(summary.arrivalsReadyRate)} sub={`${summary.arrivalsReady} dari ${summary.arrivals} kedatangan`} color={rateColor(summary.arrivalsReadyRate, target)} icon={BedDouble} />
              <Kpi label="Lolos cek pertama" value={pctText(summary.firstPassRate)} sub={`${summary.done} tugas selesai`} color={rateColor(summary.firstPassRate, target)} icon={CheckCheck} />
              <Kpi label="Terlambat & belum selesai" value={summary.openLate} sub="saat ini" color={summary.openLate ? '--red' : '--grn'} icon={Timer} />
              <Kpi label="Rata-rata sampai ada petugas" value={minutesText(summary.assignMinutes)} icon={ClipboardCheck} color="--blu" />
              <Kpi label="Rata-rata lama membersihkan" value={minutesText(summary.cleanMinutes)} icon={Sparkles} color="--vio" />
              <Kpi label="Rata-rata menunggu dicek lead" value={minutesText(summary.inspectMinutes)} icon={CheckCheck} color="--cya" />
            </Grid>
            <h3 className="mt-5 mb-2 font-semibold">Per jenis tugas</h3>
            <DataTable rows={byType.map((row) => ({ ...row, id: row.type }))} empty="Belum ada tugas pada periode ini" columns={[
              { label: 'Jenis', render: (row) => row.label },
              { label: 'Tugas', render: (row) => row.tasks },
              { label: 'Tepat waktu', render: (row) => <Rate value={row.onTimeRate} target={target} /> },
              { label: 'Lolos cek pertama', render: (row) => <Rate value={row.firstPassRate} target={target} /> },
              { label: 'Lama bersih', render: (row) => minutesText(row.cleanMinutes) },
            ]} />
            <h3 className="mt-5 mb-2 font-semibold">Per petugas</h3>
            <DataTable rows={staff} empty="Belum ada petugas yang mengerjakan tugas" columns={[
              { label: 'Petugas', render: (row) => row.name },
              { label: 'Selesai', render: (row) => row.done },
              { label: 'Tepat waktu', render: (row) => <Rate value={row.onTimeRate} target={target} /> },
              { label: 'Lolos cek pertama', render: (row) => <Rate value={row.firstPassRate} target={target} /> },
              { label: 'Lama bersih', render: (row) => minutesText(row.cleanMinutes) },
            ]} />
          </Card>;
        })()}

        {data.security && <Card title="Keamanan" subtitle="Kejadian dinilai dari target tutup per tingkat di Pengaturan; patroli dari jadwal yang sudah lewat.">
          <Grid>
            <Kpi label="Kejadian ditutup tepat waktu" value={pctText(data.security.incidents.onTimeRate)} sub={`${data.security.incidents.onTime} dari ${data.security.incidents.judged} kejadian`} color={rateColor(data.security.incidents.onTimeRate, target)} icon={Siren} />
            <Kpi label="Rata-rata sampai ditutup" value={hoursText(data.security.incidents.resolveHours)} sub={`${data.security.incidents.resolved} ditutup`} color="--blu" icon={Timer} />
            <Kpi label="Jadwal patroli terpenuhi" value={pctText(data.security.patrol.complianceRate)} sub={`${data.security.patrol.done} dari ${data.security.patrol.slots} jadwal, ${data.security.patrol.missed} terlewat`} color={rateColor(data.security.patrol.complianceRate, target)} icon={ShieldCheck} />
            <Kpi label="Kejadian lewat target, masih terbuka" value={data.security.incidents.openLate} sub="saat ini" color={data.security.incidents.openLate ? '--red' : '--grn'} icon={AlarmClock} />
          </Grid>
        </Card>}

        <Card title="Komplain per departemen" subtitle="Target respons dan selesai mengikuti SLA komplain per prioritas di Pengaturan.">
          <DataTable rows={data.complaints.map((row) => ({ ...row, id: row.department }))} columns={[
            { label: 'Departemen', render: (row) => row.label },
            { label: 'Komplain', render: (row) => row.total },
            { label: 'Respons tepat waktu', render: (row) => <Rate value={row.respondOnTimeRate} target={target} /> },
            { label: 'Selesai tepat waktu', render: (row) => <Rate value={row.resolveOnTimeRate} target={target} /> },
            { label: 'Rata-rata selesai', render: (row) => hoursText(row.resolveHours) },
            { label: 'Nilai pelapor', render: (row) => (row.rating == null ? '–' : `${row.rating} / 5`) },
            { label: 'Lewat target, masih terbuka', render: (row) => <span style={{ color: row.openLate ? 'var(--red)' : undefined }}>{row.openLate}</span> },
          ]} />
        </Card>
      </div>}
    </QueryState>
  </>;
}
