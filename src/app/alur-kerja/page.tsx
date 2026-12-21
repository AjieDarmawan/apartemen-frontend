import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkflowPage } from '@/features/workflow/WorkflowPage';

export const metadata: Metadata = { title: 'Fitur & alur kerja', description: 'Daftar fitur MKASIR Living, alur kerja tiap modul, dan tugas tiap peran.' };

/** Publik: bisa dibaca tanpa login. */
export default function Page() {
  return <Suspense><WorkflowPage /></Suspense>;
}
