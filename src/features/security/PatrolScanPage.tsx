'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Chip, ErrorState, PageHeader, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { CodeInput, extractCode, QrScanner, useCameraAvailable } from './QrCode';
import { Attachments } from '@/components/Attachments';
import { clock } from './labels';
import { savePhoto, scanMessage, type Round, type ScanResult } from './PatrolPage';
import type { Slot } from './PatrolSchedules';
import { currentPosition } from './position';

type Checkpoint = { id: string; name: string; location: string | null; propertyId: string; code: string };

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
  const [far, setFar] = useState('');
  const [problem, setProblem] = useState('');
  const [condition, setCondition] = useState<'OK' | 'ISSUE'>('OK');
  const [note, setNote] = useState('');
  const [reportIncident, setReportIncident] = useState(false);
  const [photo, setPhoto] = useState<File>();
  const [finishNote, setFinishNote] = useState('');
  const current = useResource<Round | null>('/patrol/current');
  const checkpoint = useResource<Checkpoint>(`/patrol/checkpoints/by-code/${encodeURIComponent(code)}`, !!code);
  const agenda = useResource<Slot[]>('/patrol/agenda');
  const next = agenda.data?.find((slot) => slot.status === 'PENDING') ?? agenda.data?.find((slot) => slot.status === 'UPCOMING');
  const round = current.data;
  const done = round?.scans.find((scan) => scan.checkpointId === checkpoint.data?.id);
  const otherProperty = round && checkpoint.data && round.propertyId !== checkpoint.data.propertyId;

  const open = (next: string) => { setProblem(''); setPhoto(undefined); setCondition('OK'); setNote(''); setReportIncident(false); router.replace(next ? `/patroli/scan?c=${encodeURIComponent(next)}` : '/patroli/scan', { scroll: false }); };

  const record = useWrite(async () => {
    const position = await currentPosition();
    let roundId = round?.id;
    if (!roundId) roundId = (await post<Round>('/patrol/rounds', { propertyId: checkpoint.data!.propertyId })).data.id;
    const { data } = await post<ScanResult>(`/patrol/rounds/${roundId}/scan`, {
      code, condition, note: note.trim() || undefined, reportIncident: condition === 'ISSUE' && reportIncident, position,
    });
    return { data, photoError: condition === 'ISSUE' ? await savePhoto(data.scanId, photo) : undefined };
  }, ({ data, photoError }) => {
    toast(scanMessage(data, photoError), !!photoError);
    // Foto gagal: tetap di titik ini supaya fotonya bisa diunggah ulang.
    if (!photoError) open('');
    if (data.isFar) setFar(`${data.checkpoint}: HP terbaca sekitar ${data.distanceM} m dari titiknya. Titik tetap tercatat, dan atasan diberi tahu.`);
  });
  const finish = useWrite(() => post(`/patrol/rounds/${round!.id}/finish`, { notes: finishNote.trim() || undefined }), () => { toast('Ronde patroli selesai'); setFinishNote(''); });

  return <div className="mx-auto max-w-xl space-y-4">
    <PageHeader title="Pindai patroli" subtitle={round ? `Ronde ${round.code} · ${round.scans.length} dari ${round.checkpointTotal} titik` : 'Pindai QR di titik pertama untuk memulai ronde.'} />

    {round && <div className="h-2 overflow-hidden rounded-full bg-canvas" aria-hidden>
      <div className="h-full bg-primary transition-all" style={{ width: `${Math.round((round.scans.length / Math.max(round.checkpointTotal, 1)) * 100)}%` }} />
    </div>}

    {far && <p className="rounded-panel border border-line p-3 text-sm" role="alert" style={{ borderColor: 'var(--amb)' }}><b>Posisi jauh dari titik.</b> {far} <button className="text-primary underline" onClick={() => setFar('')}>Tutup</button></p>}
    {!round && next && <p className="note">{next.status === 'PENDING' ? `Waktunya patroli: ${next.name} jam ${clock(next.dueAt)}, mulai paling lambat ${clock(next.deadlineAt)}.` : `Patroli berikutnya: ${next.name} jam ${clock(next.dueAt)}.`}</p>}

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
          : done ? <><p className="text-sm"><Chip color="--grn">Sudah dipindai</Chip> pukul {new Date(done.scannedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} di ronde ini.</p>
            {done.condition === 'ISSUE' && <div className="mt-4"><Attachments ownerType="PATROL_SCAN" ownerId={done.id} addOnly /></div>}</>
          : <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={`btn justify-center py-5 text-base${condition === 'OK' ? ' p' : ''}`} aria-pressed={condition === 'OK'} onClick={() => setCondition('OK')}>Aman</button>
              <button type="button" className="btn justify-center py-5 text-base" aria-pressed={condition === 'ISSUE'} onClick={() => setCondition('ISSUE')}
                style={condition === 'ISSUE' ? { background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' } : undefined}>Ada masalah</button>
            </div>
            <label className="block">Catatan{condition === 'ISSUE' && ' (wajib)'}<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} placeholder={condition === 'ISSUE' ? 'Lampu mati, pintu darurat terbuka, …' : 'Opsional'} /></label>
            {condition === 'ISSUE' && <label className="block">Foto temuan<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => setPhoto(event.target.files?.[0])} /></label>}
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
