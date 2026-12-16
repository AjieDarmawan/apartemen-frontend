'use client';

import { useState } from 'react';
import { Card, useToast } from '@/components/ui';
import { Form, useWrite } from '@/components/Workspace';
import { post } from '@/lib/api';

/** Ganti password sendiri. Sesi di perangkat lain otomatis keluar. */
export function ChangePassword() {
  const toast = useToast();
  const [mismatch, setMismatch] = useState(false);
  const [key, setKey] = useState(0);
  const write = useWrite((input: { current: string; next: string }) => post('/auth/password', input), () => {
    toast('Password diganti. Perangkat lain perlu login ulang.');
    setKey((value) => value + 1);
  });
  return <Card title="Ganti password" subtitle="Minimal 10 karakter. Perangkat lain yang sedang login akan keluar otomatis.">
    <Form key={key} pending={write.isPending} error={mismatch ? new Error('Konfirmasi password baru tidak sama') : write.error} action="Simpan password" onSubmit={(form) => {
      const next = String(form.get('next') ?? '');
      const same = next === String(form.get('confirm') ?? '');
      setMismatch(!same);
      if (same) write.mutate({ current: String(form.get('current') ?? ''), next });
    }}>
      <label>Password saat ini<input type="password" name="current" autoComplete="current-password" required /></label>
      <span className="hidden md:block" />
      <label>Password baru<input type="password" name="next" minLength={10} maxLength={120} autoComplete="new-password" required /></label>
      <label>Ulangi password baru<input type="password" name="confirm" minLength={10} maxLength={120} autoComplete="new-password" required /></label>
    </Form>
  </Card>;
}
