import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { ErrorState } from '@/components/ui';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd } from '@/lib/format';

type Block = { id: string; startDate: string; endDate: string; reason: string };

export function UnitBlocks({ id }: { id: string }) {
  const { can } = useAuth();
  const path = `/units/${id}/blocks`;
  const query = useResource<Block[]>(path);
  const add = useWrite((form: FormData) => post(path, {
    startDate: Text(form, 'start'), endDate: Text(form, 'end'), reason: Text(form, 'reason'), ownerUse: form.has('ownerUse'),
  }));
  const remove = useWrite((blockId: string) => post(`${path}/${blockId}/cancel`));

  return <section className="space-y-3 rounded-panel border border-line p-4">
    <h3>Blok ketersediaan</h3>
    <QueryState pending={query.isPending} error={query.error}>
      <ul className="space-y-2">{query.data?.map((block) => <li className="flex flex-wrap items-center justify-between gap-2" key={block.id}>
        <span>{fd(block.startDate.slice(0, 10))} – {fd(block.endDate.slice(0, 10))} · {block.reason}</span>
        {can('unit.manage') && <button className="btn s" disabled={remove.isPending} onClick={() => remove.mutate(block.id)}>Buka blok</button>}
      </li>)}</ul>
      {!query.data?.length && <p className="text-sm text-muted">Belum ada blok aktif.</p>}
      {remove.error && <ErrorState error={remove.error} />}
    </QueryState>
    {can('unit.manage') && <Form error={add.error} pending={add.isPending} onSubmit={(form) => add.mutate(form)} action="Blok periode">
      <label>Mulai<input name="start" type="date" required /></label>
      <label>Selesai (eksklusif)<input name="end" type="date" required /></label>
      <label className="md:col-span-2">Alasan<input name="reason" required minLength={3} maxLength={300} /></label>
      <label className="flex items-center md:col-span-2"><input name="ownerUse" type="checkbox" />Dipakai pemilik unit sendiri (mengurangi jatah malamnya)</label>
    </Form>}
  </section>;
}
