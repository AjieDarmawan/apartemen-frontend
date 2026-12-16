'use client';

import { useQuery } from '@tanstack/react-query';
import { get } from '../../lib/api';
import { Card, ErrorState, Loading, PageHeader } from '../../components/ui';

interface Row { id: string; action: string; entityType: string; entityId: string | null; reason: string | null; after: unknown; createdAt: string }
const LBL: Record<string, string> = { COMPANY_CREATED: 'Tenant dibuat', COMPANY_STATUS_CHANGED: 'Status tenant diubah', USER_LOGIN: 'Login' };

export function AuditPage() {
  const q = useQuery({ queryKey: ['audit'], queryFn: () => get<Row[]>('/platform/audit-logs').then((r) => r.data) });
  return (
    <>
      <PageHeader title="Audit log platform" subtitle="Seluruh aksi level platform tercatat dan tidak dapat diubah" />
      <Card>
        {q.isLoading && <Loading />}{q.error && <ErrorState error={q.error} />}
        {q.data && <div className="scroll"><table className="stack"><thead><tr><th>Waktu</th><th>Aksi</th><th>Detail</th><th>Alasan</th></tr></thead><tbody>
          {q.data.map((r) => <tr key={r.id}><td>{new Date(r.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td><td>{LBL[r.action] ?? r.action}</td>
            <td className="sub">{r.after ? JSON.stringify(r.after) : '—'}</td><td>{r.reason ?? '—'}</td></tr>)}
        </tbody></table></div>}
      </Card>
    </>
  );
}
