'use client';

import { useState } from 'react';
import { Attachments } from '@/components/Attachments';
import { Card, PageHeader, useToast } from '@/components/ui';
import { Form, QueryState, Text, useResource, useWrite } from '@/components/Workspace';
import { patch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Company } from '@/features/bookings/types';
import { CompanyBlock } from '@/features/print/documents';

type Draft = Pick<Company, 'name' | 'address' | 'city' | 'phone' | 'email' | 'taxId' | 'paymentInstructions'>;

/** Profil perusahaan: identitas yang dicetak di kop invoice, kwitansi, dan struk. */
export function CompanyProfilePage() {
  const toast = useToast();
  const { user } = useAuth();
  const query = useResource<Company>('/company/profile');
  const [draft, setDraft] = useState<Partial<Draft>>({});
  const save = useWrite((input: Record<string, unknown>) => patch<Company>('/company/profile', input), () => { setDraft({}); toast('Profil perusahaan disimpan'); });
  const company = query.data;
  const preview = company && { ...company, ...draft };
  const field = (name: keyof Draft) => ({
    name, defaultValue: company?.[name] ?? '',
    onChange: (event: { target: { value: string } }) => setDraft((current) => ({ ...current, [name]: event.target.value })),
  });

  return <>
    <PageHeader title="Profil perusahaan" subtitle="Identitas ini tampil di kop invoice, kwitansi, dan struk." />
    <QueryState pending={query.isPending} error={query.error}>
      {company && preview && <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <Card title="Identitas" subtitle={`Kode perusahaan ${company.code} · dikelola platform`}>
            <Form pending={save.isPending} error={save.error} action="Simpan profil" onSubmit={(form) => save.mutate({
              name: Text(form, 'name'), address: Text(form, 'address'), city: Text(form, 'city'), phone: Text(form, 'phone'),
              email: Text(form, 'email'), taxId: Text(form, 'taxId'), paymentInstructions: Text(form, 'paymentInstructions'),
            })}>
              <label className="md:col-span-2">Nama perusahaan<input {...field('name')} required minLength={2} maxLength={120} /></label>
              <label className="md:col-span-2">Alamat<textarea {...field('address')} rows={2} maxLength={300} /></label>
              <label>Kota<input {...field('city')} maxLength={80} placeholder="mis. Jakarta Selatan" /></label>
              <label>NPWP<input {...field('taxId')} maxLength={40} placeholder="00.000.000.0-000.000" /></label>
              <label>Telepon<input {...field('phone')} type="tel" maxLength={30} /></label>
              <label>Email<input {...field('email')} type="email" maxLength={120} /></label>
              <label className="md:col-span-2">Instruksi pembayaran (dicetak di invoice)
                <textarea {...field('paymentInstructions')} rows={3} maxLength={1000} placeholder={'Transfer ke BCA 123 456 7890 a.n. PT Contoh Properti\nCantumkan nomor invoice di berita transfer.'} />
              </label>
            </Form>
          </Card>
          {user?.company && <Card title="Logo" subtitle="PNG/JPG/WebP persegi atau melebar, latar terang. Mengganti logo menghapus logo lama.">
            <Attachments ownerType="COMPANY" ownerId={user.company.id} heading="Logo perusahaan" />
          </Card>}
        </div>
        <Card title="Pratinjau kop" subtitle="Tampilan di dokumen cetak">
          <div className="doc rounded-panel border border-line p-5"><CompanyBlock company={preview} /></div>
        </Card>
      </div>}
    </QueryState>
  </>;
}
