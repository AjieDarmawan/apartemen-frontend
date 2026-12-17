'use client';

import { useState } from 'react';
import { Check, FileSignature, PenLine, Printer, RotateCcw } from 'lucide-react';
import { Chip, ErrorState, Modal, useToast } from '@/components/ui';
import { QueryState, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ContractDocument, docDate, fileTitle } from '@/features/print/documents';
import { usePrint } from '@/features/print/usePrint';
import { contractTemplate } from './contractTemplate';
import type { Booking, BookingDetail } from './types';

export type Contract = { id: string; status: 'DRAFT' | 'SIGNED' | 'VOID'; content: string; signedBy?: string | null; signedAt?: string | null };

export const CONTRACT_STATUS: Record<string, { label: string; color: string }> = {
  NONE: { label: 'Belum dibuat', color: '--gry' },
  DRAFT: { label: 'Draft, belum ditandatangani', color: '--amb' },
  SIGNED: { label: 'Ditandatangani', color: '--grn' },
  VOID: { label: 'Dibatalkan', color: '--red' },
};
const EDITABLE = ['DRAFT', 'PENDING', 'AWAITING_PAYMENT', 'CONFIRMED'];
const SIGNABLE = ['AWAITING_PAYMENT', 'CONFIRMED'];

/** Isi yang dicetak: kontrak tersimpan, atau template bila belum ada. */
export const contractText = (booking: BookingDetail, contract: Contract | null | undefined, timeZone: string) =>
  contract?.content ?? contractTemplate(booking, timeZone);

export function ContractDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { user } = useAuth();
  const timeZone = user?.company?.timezone ?? 'Asia/Jakarta';
  const detail = useResource<BookingDetail>(`/bookings/${booking.id}`);
  const contract = useResource<Contract | null>(`/bookings/${booking.id}/contract`);
  return <Modal open title={`Kontrak sewa ${booking.code}`} description={`${booking.guest.fullName} · Unit ${booking.unit.number}`} onClose={onClose} wide>
    <QueryState pending={detail.isPending || contract.isPending} error={detail.error ?? contract.error}>
      {detail.data && contract.data !== undefined && <ContractEditor booking={detail.data} contract={contract.data} timeZone={timeZone} />}
    </QueryState>
  </Modal>;
}

function ContractEditor({ booking, contract, timeZone }: { booking: BookingDetail; contract: Contract | null; timeZone: string }) {
  const { can } = useAuth();
  const toast = useToast();
  const { print, printing, portal } = usePrint();
  const editable = can('booking.update') && EDITABLE.includes(booking.status) && contract?.status !== 'SIGNED';
  const [text, setText] = useState(() => contractText(booking, contract, timeZone));
  const [tab, setTab] = useState<'preview' | 'edit'>('preview');
  const path = `/bookings/${booking.id}/contract`;
  const save = useWrite((content: string) => post<Contract>(path, { content }));
  const sign = useWrite((signedBy: string) => post<Contract>(`${path}/sign`, { signedBy }), () => toast('Tanda tangan kontrak dicatat'));
  const unsaved = editable && (!contract || contract.content !== text.trim() || contract.status === 'VOID');
  const status = CONTRACT_STATUS[contract?.status ?? 'NONE']!;
  const tooShort = text.trim().length < 10;

  const doPrint = (content: string, signed?: Contract | null) => print(
    <ContractDocument booking={booking} content={content} timeZone={timeZone} signedBy={signed?.signedBy} signedAt={signed?.signedAt} />,
    'A4', fileTitle(`Kontrak ${booking.code}`),
  );
  async function saveThenPrint(andPrint: boolean) {
    const content = text.trim();
    const { data } = await save.mutateAsync(content);
    setText(data.content);
    toast(contract ? 'Kontrak diperbarui' : 'Kontrak disimpan sebagai draft');
    if (andPrint) doPrint(data.content, data);
  }

  const steps = [
    { done: Boolean(contract) && !unsaved, label: 'Simpan isi kontrak', hint: contract ? 'Tersimpan' : 'Isi sudah terisi dari template, sesuaikan bila perlu' },
    { done: contract?.status === 'SIGNED', label: 'Cetak, lalu tanda tangani kedua pihak', hint: 'Tempel meterai di kolom penyewa' },
    { done: contract?.status === 'SIGNED', label: 'Catat tanda tangan di sistem', hint: contract?.signedAt ? `${contract.signedBy} · ${docDate(contract.signedAt, timeZone, true)}` : 'Setelah kertas kontrak ditandatangani' },
  ];

  return <div className="contract-dialog">
    <div className="contract-top">
      <Chip color={status.color}>{status.label}</Chip>
      <ol className="contract-steps">
        {steps.map((step, index) => <li key={step.label} className={step.done ? 'done' : ''}>
          <i>{step.done ? <Check size={13} strokeWidth={3} /> : index + 1}</i>
          <span><b>{step.label}</b><small>{step.hint}</small></span>
        </li>)}
      </ol>
    </div>

    {!contract && !editable && <p className="contract-note">Kontrak belum pernah disimpan dan tidak bisa dibuat lagi pada status booking ini. Yang tampil adalah template, tetap bisa dicetak.</p>}

    {editable && <div className="contract-bar">
      <div className="tabs" role="tablist" aria-label="Tampilan kontrak">
        <button type="button" role="tab" aria-selected={tab === 'preview'} className={tab === 'preview' ? 'on' : ''} onClick={() => setTab('preview')}>Pratinjau</button>
        <button type="button" role="tab" aria-selected={tab === 'edit'} className={tab === 'edit' ? 'on' : ''} onClick={() => setTab('edit')}><PenLine size={15} />Ubah isi</button>
      </div>
      {tab === 'edit' && <button type="button" className="btn s" onClick={() => { if (confirm('Ganti isi dengan template bawaan? Perubahan yang belum disimpan hilang.')) setText(contractTemplate(booking, timeZone)); }}><RotateCcw size={15} />Pakai template awal</button>}
    </div>}

    {/* Satu form untuk isi dan tombol: submit mereset tanda "belum disimpan" milik Modal. */}
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      const intent = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
      void saveThenPrint(intent === 'print').catch(() => undefined);
    }}>
      {editable && tab === 'edit'
        ? <label className="contract-edit">
          <span>Tulis &quot;Pasal 1 — Judul&quot; di baris sendiri untuk judul pasal, dan &quot;1. …&quot; untuk butir bernomor.</span>
          <textarea name="content" rows={18} required minLength={10} maxLength={20000} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        : <div className="contract-paper"><ContractDocument booking={booking} content={text} timeZone={timeZone} signedBy={contract?.signedBy} signedAt={contract?.signedAt} /></div>}

      {save.error ? <ErrorState error={save.error} /> : null}

      <div className="contract-actions">
        {editable && <button type="submit" value="save" className="btn" disabled={!unsaved || tooShort || save.isPending} aria-busy={save.isPending}>Simpan draft</button>}
        {unsaved
          ? <button type="submit" value="print" className="btn p" disabled={printing || save.isPending || tooShort}><Printer size={16} />Simpan &amp; cetak</button>
          : <button type="button" className="btn p" disabled={printing} onClick={() => doPrint(text, contract)}><Printer size={16} />Cetak kontrak</button>}
      </div>
    </form>

    {contract?.status === 'DRAFT' && !unsaved && can('booking.update') && SIGNABLE.includes(booking.status) && <form className="contract-sign-form" onSubmit={(event) => {
      event.preventDefault();
      sign.mutate(String(new FormData(event.currentTarget).get('signedBy') ?? '').trim());
    }}>
      <p><FileSignature size={17} /><b>Kertas kontrak sudah ditandatangani?</b> Catat di sini supaya statusnya berubah menjadi Ditandatangani.</p>
      <fieldset disabled={sign.isPending}>
        <label>Nama penanda tangan (penyewa)<input name="signedBy" required minLength={2} maxLength={120} defaultValue={booking.guest.fullName} /></label>
        <label className="check"><input type="checkbox" required />Kedua pihak sudah tanda tangan di kertas</label>
        <button className="btn p" type="submit" aria-busy={sign.isPending}><Check size={16} />Catat tanda tangan</button>
      </fieldset>
      {sign.error ? <ErrorState error={sign.error} /> : null}
    </form>}
    {contract?.status === 'DRAFT' && can('booking.update') && !SIGNABLE.includes(booking.status) && EDITABLE.includes(booking.status) && <p className="contract-note">Tanda tangan bisa dicatat setelah booking diajukan dan tagihannya terbit.</p>}
    {portal}
  </div>;
}
