'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, ErrorState, PageHeader, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { CodeInput, extractCode, QrScanner, useCameraAvailable } from './QrCode';
import type { Round } from './PatrolPage';

type Checkpoint = { id: string; name: string; location: string | null; propertyId: string; code: string };
type Position = { latitude: number; longitude: number; accuracy: number };

/** Lokasi HP saat ini (maks. 8 detik). Ditolak/tidak tersedia = dikirim tanpa lokasi. */
function currentPosition(): Promise<Position | undefined> {
  if (!navigator.geolocation) return Promise.resolve(undefined);
  return new Promise((resolve) => navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
    () => resolve(undefined),
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
  ));
}

/**
 * Mode patroli untuk HP satpam: pindai QR di titik → pilih Aman / Ada masalah → tercatat (dengan lokasi GPS bila diizinkan).
 * QR berisi tautan /patroli/scan?c=KODE, jadi kamera HP bawaan juga langsung membuka halaman ini.
 */
export function PatrolScanPage() {
  const router = useRouter();
  const toast = useToast();
  const code = extractCode(useSearchParams().get('c') ?? '');
  const camera = useCameraAvailable();
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState('');
  const [condition, setCondition] = useState<'OK' | 'ISSUE'>('OK');
  const [note, setNote] = useState('');
  const [reportIncident, setReportIncident] = useState(false);
  const [finishNote, setFinishNote] = useState('');
  const current = useResource<Round | null>('/patrol/current');
  const checkpoint = useResource<Checkpoint>(`/patrol/checkpoints/by-code/${encodeURIComponent(code)}`, !!code);
  const round = current.data;
  const done = round?.scans.find((scan) => scan.checkpointId === checkpoint.data?.id);
  const otherProperty = round && checkpoint.data && round.propertyId !== checkpoint.data.propertyId;

  const open = (next: string) => { setProblem(''); setCondition('OK'); setNote(''); setReportIncident(false); router.replace(next ? `/patroli/scan?c=${encodeURIComponent(next)}` : '/patroli/scan', { scroll: false }); };

  const record = useWrite(async () => {
    const position = await currentPosition();
    let roundId = round?.id;
    if (!roundId) roundId = (await post<Round>('/patrol/rounds', { propertyId: checkpoint.data!.propertyId })).data.id;
    return post<{ checkpoint: string; incidentCode: string | null }>(`/patrol/rounds/${roundId}/scan`, {
      code, condition, note: note.trim() || undefined, reportIncident: condition === 'ISSUE' && reportIncident, position,
    });
  }, ({ data }) => { toast(`${data.checkpoint} tercatat${data.incidentCode ? ` · laporan ${data.incidentCode} dibuat` : ''}`); open(''); });
  const finish = useWrite(() => post(`/patrol/rounds/${round!.id}/finish`, { notes: finishNote.trim() || undefined }), () => { toast('Ronde patroli selesai'); setFinishNote(''); });

  return <div className="mx-auto max-w-xl space-y-4">
    <PageHeader title="Pindai patroli" subtitle={round ? `Ronde ${round.code} · ${round.scans.length} dari ${round.checkpointTotal} titik` : 'Pindai QR di titik pertama untuk memulai ronde.'} />

    {round && <div className="h-2 overflow-hidden rounded-full bg-canvas" aria-hidden>
      <div className="h-full bg-primary transition-all" style={{ width: `${Math.round((round.scans.length / Math.max(round.checkpointTotal, 1)) * 100)}%` }} />
    </div>}

    {!code && <Card>
      {scanning
        ? <QrScanner onResult={(raw) => { setScanning(false); const next = extractCode(raw); if (next) open(next); else setProblem('QR ini bukan QR titik patroli.'); }} onError={(message) => { setScanning(false); setProblem(message); }} />
        : camera === 'ok' && <button className="btn p w-full justify-center py-4 text-lg" onClick={() => { setProblem(''); setScanning(true); }}>Pindai QR titik</button>}
      {scanning && <button className="btn mt-3 w-full justify-center" onClick={() => setScanning(false)}>Tutup kamera</button>}
      {camera === 'insecure' && <p className="note">Kamera di dalam aplikasi butuh alamat HTTPS. Pakai aplikasi kamera HP untuk memindai QR: tautannya langsung membuka halaman ini.</p>}
      {problem && <p className="mt-2 text-sm text-danger">{problem}</p>}
      <div className="mt-4"><CodeInput label="Atau ketik kode titik" placeholder="Kode di bawah QR" onCode={open} withCamera={false} /></div>
    </Card>}

    {code && <Card title={checkpoint.data?.name ?? `Titik ${code}`} subtitle={checkpoint.data?.location ?? undefined}>
      <QueryState pending={checkpoint.isPending || current.isPending} error={checkpoint.error ?? current.error}>
        {otherProperty ? <p className="note">Titik ini milik properti lain. Selesaikan dulu ronde yang sedang berjalan.</p>
          : done ? <p className="text-sm"><Chip color="--grn">Sudah dipindai</Chip> pukul {new Date(done.scannedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} di ronde ini.</p>
          : <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={`btn justify-center py-5 text-base${condition === 'OK' ? ' p' : ''}`} aria-pressed={condition === 'OK'} onClick={() => setCondition('OK')}>Aman</button>
              <button type="button" className="btn justify-center py-5 text-base" aria-pressed={condition === 'ISSUE'} onClick={() => setCondition('ISSUE')}
                style={condition === 'ISSUE' ? { background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' } : undefined}>Ada masalah</button>
            </div>
            <label className="block">Catatan{condition === 'ISSUE' && ' (wajib)'}<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} placeholder={condition === 'ISSUE' ? 'Lampu mati, pintu darurat terbuka, …' : 'Opsional'} /></label>
            {condition === 'ISSUE' && <label className="flex items-center"><input type="checkbox" checked={reportIncident} onChange={(event) => setReportIncident(event.target.checked)} />Buat laporan kejadian dari temuan ini</label>}
            {Boolean(record.error) && <ErrorState error={record.error} />}
            <button className="btn p w-full justify-center py-4 text-lg" disabled={record.isPending || (condition === 'ISSUE' && !note.trim())} onClick={() => record.mutate(undefined)}>
              {record.isPending ? 'Menyimpan…' : round ? 'Catat titik' : 'Mulai ronde & catat titik'}
            </button>
            <p className="note">Lokasi GPS HP ikut dicatat bila izin lokasi diberikan.</p>
          </div>}
        <button className="btn mt-3 w-full justify-center" onClick={() => open('')}>Pindai titik lain</button>
      </QueryState>
    </Card>}

    {round && <Card title="Titik ronde ini">
      <ul className="space-y-2 text-sm">
        {round.scans.map((scan) => <li key={scan.id} className="flex items-center gap-2">
          <Chip color={scan.condition === 'OK' ? '--grn' : '--red'}>{scan.condition === 'OK' ? 'Aman' : 'Masalah'}</Chip><b>{scan.checkpoint.name}</b>
          <span className="ml-auto text-muted">{new Date(scan.scannedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
        </li>)}
        {round.remaining.map((row) => <li key={row.id} className="flex items-center gap-2 text-muted"><Chip color="--gry">Belum</Chip>{row.name}{row.location && ` · ${row.location}`}</li>)}
      </ul>
      <div className="mt-4 space-y-2 border-t pt-4">
        {round.remaining.length > 0 && <label className="block">Alasan titik terlewat<input value={finishNote} onChange={(event) => setFinishNote(event.target.value)} maxLength={500} /></label>}
        {Boolean(finish.error) && <ErrorState error={finish.error} />}
        <button className="btn w-full justify-center" disabled={finish.isPending || (round.remaining.length > 0 && !finishNote.trim())} onClick={() => finish.mutate(undefined)}>Selesaikan ronde</button>
      </div>
    </Card>}
  </div>;
}
