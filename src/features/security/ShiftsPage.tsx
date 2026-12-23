'use client';

import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ListChecks, Plus, Trash2 } from 'lucide-react';
import { Card, Empty, ErrorState, Modal, PageHeader, useToast } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';
import { shiftDate, todayIn } from '@/lib/period';

type Shift = { id: string; userId: string; userName: string | null; startsAt: string; endsAt: string; post: string | null };
type Options = { staff: { id: string; name: string }[]; properties: { id: string; name: string }[]; posts: string[] };
type Draft = { userId?: string; from: string; to: string };

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const PRESETS = [['Pagi', '07:00', '15:00'], ['Siang', '15:00', '23:00'], ['Malam', '23:00', '07:00'], ['12 jam siang', '07:00', '19:00'], ['12 jam malam', '19:00', '07:00']] as const;
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const monday = (date: string) => shiftDate(date, -((weekday(date) + 6) % 7));

/** Jadwal shift petugas per minggu. Kepala keamanan & lead housekeeping mengatur timnya; petugas hanya melihat jadwalnya sendiri. */
export function ShiftsPage() {
  const { can, user } = useAuth();
  const manage = can('security.manage') || can('housekeeping.manage');
  const timeZone = user?.company?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timeZone);
  const [week, setWeek] = useState(monday(today));
  const days = Array.from({ length: 7 }, (_, index) => shiftDate(week, index));
  // Diambil lebih lebar sehari di kedua ujung, lalu dikelompokkan menurut tanggal setempat.
  const shifts = useResource<Shift[]>(`/staff-shifts?from=${shiftDate(week, -1)}T00:00:00Z&to=${shiftDate(week, 8)}T00:00:00Z`);
  const options = useResource<Options>('/staff-shifts/options', manage);
  const [draft, setDraft] = useState<Draft>();
  const [open, setOpen] = useState<Shift[]>();
  /** Mode pilih banyak: shift yang dicentang tetap tersimpan saat pindah minggu. */
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Map<string, Shift>>(new Map());

  const dateOf = (stamp: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(stamp));
  const clock = (stamp: string) => new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(stamp));
  const rows = (shifts.data ?? []).filter((row) => days.includes(dateOf(row.startsAt)));
  // Petugas yang sudah nonaktif tetap tampil selama masih punya shift di minggu ini.
  const people = [...new Map([...(options.data?.staff ?? []).map((row) => [row.id, row.name] as const), ...rows.map((row) => [row.userId, row.userName ?? 'Petugas'] as const)])]
    .sort((a, b) => a[1].localeCompare(b[1], 'id'));
  const now = Date.now();
  const running = (row: Shift) => Date.parse(row.startsAt) <= now && Date.parse(row.endsAt) > now;
  const cancellable = (row: Shift) => Date.parse(row.endsAt) > now;
  /** Centang/lepas sekumpulan shift: semuanya sudah dicentang = dilepas, selain itu dicentang semua. */
  const flip = (list: Shift[]) => setPicked((old) => {
    const open = list.filter(cancellable);
    const next = new Map(old);
    if (open.length && open.every((row) => next.has(row.id))) open.forEach((row) => next.delete(row.id));
    else open.forEach((row) => next.set(row.id, row));
    return next;
  });
  const stopSelecting = () => { setSelecting(false); setPicked(new Map()); };

  return <>
    <PageHeader title="Jadwal shift petugas" subtitle={manage ? undefined : 'Jadwal jaga Anda.'}
      actions={manage && <button className="btn p" disabled={!options.data?.staff.length} onClick={() => setDraft({ from: week > today ? week : today, to: shiftDate(week, 6) < today ? today : shiftDate(week, 6) })}><Plus size={17} aria-hidden />Atur shift</button>} />
    <Card title={`${fd(week)} – ${fd(days[6]!, true)}`}
      subtitle={!manage ? undefined : selecting
        ? 'Klik shift untuk mencentang. Klik nama petugas atau judul hari untuk memilih semuanya sekaligus.'
        : 'Klik kotak kosong untuk mengisi, klik shift untuk membatalkannya.'}
      actions={<div className="flex flex-wrap gap-2">
        {manage && (selecting ? <>
          <button className="btn s" onClick={stopSelecting}>Selesai</button>
          <button className="btn s d" disabled={!picked.size} onClick={() => setOpen([...picked.values()])}><Trash2 size={15} aria-hidden />Batalkan {picked.size || ''} shift</button>
        </> : <button className="btn s" disabled={!rows.some(cancellable)} onClick={() => setSelecting(true)}><ListChecks size={15} aria-hidden />Pilih beberapa</button>)}
        <button className="btn s" aria-label="Minggu sebelumnya" onClick={() => setWeek(shiftDate(week, -7))}><ChevronLeft size={16} aria-hidden /></button>
        <button className="btn s" disabled={week === monday(today)} onClick={() => setWeek(monday(today))}>Minggu ini</button>
        <button className="btn s" aria-label="Minggu berikutnya" onClick={() => setWeek(shiftDate(week, 7))}><ChevronRight size={16} aria-hidden /></button>
      </div>}>
      <QueryState pending={shifts.isPending || (manage && options.isPending)} error={shifts.error ?? options.error}>
        {!people.length ? <Empty>{manage ? 'Belum ada petugas aktif di tim Anda. Tambahkan dulu di menu Data satpam atau Petugas kebersihan.' : 'Belum ada jadwal shift untuk Anda di minggu ini.'}</Empty>
          : <div className="overflow-x-auto"><table className="shift-grid">
            <thead><tr><th scope="col">Petugas</th>{days.map((date) => {
              const count = rows.filter((row) => dateOf(row.startsAt) === date).length;
              const label = <>{DAYS[weekday(date)]}, {fd(date)}
                {manage && <small className={!count && date >= today ? 'none' : ''}>{count ? `${count} shift` : 'Belum ada'}</small>}</>;
              const mine = rows.filter((row) => dateOf(row.startsAt) === date);
              return <th key={date} scope="col" className={date === today ? 'now' : ''}>
                {selecting && mine.some(cancellable) ? <button type="button" className="shift-pick" title="Pilih semua shift di hari ini" onClick={() => flip(mine)}>{label}</button> : label}</th>;
            })}</tr></thead>
            <tbody>{people.map(([userId, name]) => {
              const theirs = rows.filter((row) => row.userId === userId);
              return <tr key={userId}><th scope="row">{selecting && theirs.some(cancellable)
                ? <button type="button" className="shift-pick" title="Pilih semua shift petugas ini di minggu ini" onClick={() => flip(theirs)}>{name}</button> : name}</th>{days.map((date) => {
              const own = rows.filter((row) => row.userId === userId && dateOf(row.startsAt) === date);
              return <td key={date} className={date === today ? 'now' : ''}>
                {own.map((row) => {
                  const label = <><b>{clock(row.startsAt)}–{clock(row.endsAt)}</b>{row.post && <span>{row.post}</span>}{running(row) && <em>Sedang jaga</em>}</>;
                  const on = picked.has(row.id);
                  return manage && cancellable(row) ? <button key={row.id} type="button" className={`shift ${on ? 'sel' : ''}`} aria-pressed={selecting ? on : undefined}
                    onClick={() => (selecting ? flip([row]) : setOpen([row]))}>{selecting && on && <Check size={14} aria-hidden className="float-right" />}{label}</button>
                    : <div key={row.id} className={`shift ${Date.parse(row.endsAt) <= now ? 'past' : ''}`}>{label}</div>;
                })}
                {manage && !selecting && !own.length && date >= today && options.data?.staff.some((row) => row.id === userId)
                  && <button type="button" className="shift-add" aria-label={`Atur shift ${name} ${fd(date)}`} onClick={() => setDraft({ userId, from: date, to: date })}><Plus size={16} aria-hidden /></button>}
              </td>;
            })}</tr>;
            })}</tbody>
          </table></div>}
      </QueryState>
    </Card>
    <Modal side open={!!draft} title="Atur shift" description="Satu kali simpan bisa untuk beberapa petugas dan beberapa hari." onClose={() => setDraft(undefined)}>
      {draft && options.data && <PlanForm draft={draft} options={options.data} today={today} onDone={() => setDraft(undefined)} />}
    </Modal>
    <CancelDialog shifts={open} text={open && (open.length === 1
      ? `${open[0]!.userName}, ${fd(dateOf(open[0]!.startsAt), true)} jam ${clock(open[0]!.startsAt)}–${clock(open[0]!.endsAt)}`
      : `${open.length} shift milik ${new Set(open.map((row) => row.userId)).size} petugas akan dibatalkan`)}
      onClose={(done) => { setOpen(undefined); if (done) stopSelecting(); }} />
  </>;
}

function PlanForm({ draft, options, today, onDone }: { draft: Draft; options: Options; today: string; onDone: () => void }) {
  const toast = useToast();
  const [staff, setStaff] = useState<string[]>(draft.userId ? [draft.userId] : []);
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [start, setStart] = useState('07:00');
  const [end, setEnd] = useState('15:00');
  const [range, setRange] = useState({ from: draft.from, to: draft.to });
  const save = useWrite((form: FormData) => post<{ created: number; skipped: { name: string; date: string }[] }>('/staff-shifts/plan', {
    userIds: staff, days, from: range.from, to: range.to, startTime: start, endTime: end,
    propertyId: Text(form, 'propertyId') || options.properties[0]?.id, post: Text(form, 'post') || undefined,
  }), ({ data }) => {
    const [first] = data.skipped;
    toast(`${data.created} shift tersimpan${first ? `. ${data.skipped.length} dilewati karena sudah ada shift (${first.name}, ${fd(first.date)}${data.skipped.length > 1 ? ', dan lainnya' : ''})` : ''}`);
    onDone();
  });
  const toggle = <T,>(list: T[], value: T) => list.includes(value) ? list.filter((row) => row !== value) : [...list, value];
  return <Form onSubmit={(form) => save.mutate(form)} pending={save.isPending} error={save.error} action="Simpan jadwal" disabled={!staff.length || !days.length}>
    <fieldset className="picks md:col-span-2"><legend>Petugas</legend>{options.staff.map((row) => <label key={row.id}><input type="checkbox" checked={staff.includes(row.id)} onChange={() => setStaff(toggle(staff, row.id))} />{row.name}</label>)}</fieldset>
    <label>Dari tanggal<input type="date" required min={today} value={range.from} onChange={(event) => setRange({ from: event.target.value, to: range.to < event.target.value ? event.target.value : range.to })} /></label>
    <label>Sampai tanggal<input type="date" required min={range.from} value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
    {range.to > range.from && <fieldset className="picks md:col-span-2"><legend>Di hari</legend>{[1, 2, 3, 4, 5, 6, 0].map((day) => <label key={day}><input type="checkbox" checked={days.includes(day)} onChange={() => setDays(toggle(days, day))} />{DAYS[day]}</label>)}</fieldset>}
    <div className="md:col-span-2"><p className="mb-2 text-sm text-muted">Pilihan jam cepat</p><div className="flex flex-wrap gap-2">{PRESETS.map(([name, from, to]) => {
      const on = start === from && end === to;
      return <button key={name} type="button" className={`btn s ${on ? 'p' : ''}`} aria-pressed={on} onClick={() => { setStart(from); setEnd(to); }}>{name}</button>;
    })}</div></div>
    <label>Jam mulai<input type="time" required value={start} onChange={(event) => setStart(event.target.value)} /></label>
    <label>Jam selesai{end <= start && ' (besoknya)'}<input type="time" required value={end} onChange={(event) => setEnd(event.target.value)} /></label>
    {options.properties.length > 1 && <label>Properti<select name="propertyId">{options.properties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
    <label>Pos jaga (opsional)<input name="post" list="shift-posts" minLength={2} maxLength={100} placeholder="Lobi, gerbang depan" /><datalist id="shift-posts">{options.posts.map((name) => <option key={name} value={name} />)}</datalist></label>
  </Form>;
}

function CancelDialog({ shifts, text, onClose }: { shifts?: Shift[]; text?: string; onClose: (done?: boolean) => void }) {
  const toast = useToast();
  const many = (shifts?.length ?? 0) > 1;
  const cancel = useWrite((ids: string[]) => post<{ cancelled: number }>('/staff-shifts/cancel', { ids }), ({ data }) => {
    toast(data.cancelled > 1 ? `${data.cancelled} shift dibatalkan` : 'Shift dibatalkan');
    onClose(true);
  });
  const close = () => { cancel.reset(); onClose(); };
  return <Modal open={!!shifts?.length} title={many ? `Batalkan ${shifts!.length} shift?` : 'Batalkan shift ini?'} onClose={close} footer={shifts && <>
    <button className="btn" onClick={close}>Kembali</button>
    <button className="btn d" disabled={cancel.isPending} aria-busy={cancel.isPending} onClick={() => cancel.mutate(shifts.map((row) => row.id))}>{many ? `Batalkan ${shifts.length} shift` : 'Batalkan shift'}</button>
  </>}>
    {cancel.error ? <ErrorState error={cancel.error} /> : <p>{text}. {many ? 'Tiap petugas mendapat satu notifikasi.' : 'Petugasnya langsung diberi tahu lewat aplikasi. Mau ganti jam? Batalkan dulu, lalu isi lagi.'}</p>}
  </Modal>;
}
