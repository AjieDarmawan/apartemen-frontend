'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Boxes, Plus, Printer, QrCode as QrIcon, ShieldCheck, TrendingDown, TriangleAlert, Wallet } from 'lucide-react';
import { Card, Chip, ErrorState, Kpi, Modal, PageHeader, useToast } from '@/components/ui';
import { DataTable, QueryState, useList, useResource, useWrite } from '@/components/Workspace';
import { ListFilters, useFilters } from '@/components/ListFilters';
import { pageTitle } from '@/features/guide/intros';
import { get } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fd, rp, rpShort } from '@/lib/format';
import { usePrint } from '@/features/print/usePrint';
import { CodeInput, extractCode, qrDataUrl } from '@/features/security/QrCode';
import { AssetDetailView } from './AssetDetail';
import { AssetForm } from './AssetForm';
import { AuditsTab } from './AuditsTab';
import { InspectionsTab } from './InspectionsTab';
import { InventoryTab } from './InventoryTab';
import { SettingsTab } from './SettingsTab';
import { ASSET_CATEGORIES, ASSET_STATUS, CONDITION_COLORS, CONDITIONS, WARRANTY, WARRANTY_COLORS } from './labels';
import type { Asset, AssetSummary } from './types';

/** QR label aset membuka halaman ini dengan ?c=KODE, jadi bisa dipindai dari kamera HP biasa. */
const assetUrl = (tag: string) => `${(process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(/\/$/, '')}/aset?c=${encodeURIComponent(tag)}`;

const TABS = [['', 'Daftar aset', ''], ['inspeksi', 'Hasil pemeriksaan', ''], ['opname', 'Hitung fisik aset', ''], ['inventaris', 'Isi unit', 'unit.manage'], ['pengaturan', 'Penyusutan', 'settings.manage']] as const;

/** Menu Aset: daftar aset gedung, laporan inspeksi (?tab=inspeksi), dan opname fisik (?tab=opname). Laporannya (?tab=laporan) lewat WithReport di route. */
export function AssetsPage() {
  const router = useRouter();
  const { can } = useAuth();
  const requested = useSearchParams().get('tab') ?? '';
  const tabs = TABS.filter(([, , permission]) => !permission || can(permission));
  const tab = tabs.some(([value]) => value === requested) ? requested : '';
  return <>
    <PageHeader title={pageTitle('/aset', tab)} subtitle="Semua barang dan peralatan gedung: lokasi, kondisi, nilai, garansi, dan riwayat perbaikannya." />
    <div className="tabs mb-4" role="tablist" aria-label="Tampilan aset">
      {tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value}
        className={tab === value ? 'on' : ''} onClick={() => router.replace(value ? `/aset?tab=${value}` : '/aset', { scroll: false })}>{label}</button>)}
    </div>
    {tab === 'opname' ? <AuditsTab /> : tab === 'inspeksi' ? <InspectionsTab /> : tab === 'inventaris' ? <Inventory /> : tab === 'pengaturan' ? <SettingsTab /> : <AssetList />}
  </>;
}

function Inventory() {
  const properties = useResource<{ id: string; name: string; unitTypes: { id: string; name: string }[] }[]>('/properties');
  return <QueryState pending={properties.isPending} error={properties.error}>{properties.data && <InventoryTab unitTypes={properties.data.flatMap((row) => row.unitTypes.map((type) => ({ ...type, propertyId: row.id, propertyName: row.name })))} />}</QueryState>;
}

function AssetList() {
  const router = useRouter();
  const { can, user } = useAuth();
  const toast = useToast();
  const code = extractCode(useSearchParams().get('c') ?? '');
  const filters = useFilters({ status: 'ACTIVE' }, 'category');
  const [condition, setCondition] = useState('');
  if (condition === 'warranty') filters.params.set('warranty', 'soon');
  else if (condition) filters.params.set('condition', condition);
  const list = useList<Asset>(`/assets?${filters.params}`);
  const summary = list.result.data?.meta?.summary as AssetSummary | undefined;
  const scanned = useResource<{ id: string }>(`/assets/by-code/${encodeURIComponent(code)}`, !!code);
  const [picked, setPicked] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [finding, setFinding] = useState(false);
  const openId = picked ?? (code ? scanned.data?.id : undefined);
  const close = () => { setPicked(undefined); if (code) router.replace('/aset', { scroll: false }); };
  const { print, printing, portal } = usePrint();
  const find = useWrite(async (value: string) => (await get<{ id: string }>(`/assets/by-code/${encodeURIComponent(value)}`)).data, (asset) => { setFinding(false); setPicked(asset.id); });
  const rows = list.result.data?.data ?? [];

  /** Label 3 kolom di kertas A4, untuk dicetak di kertas stiker lalu digunting. */
  async function printLabels(assets: Asset[]) {
    const images = await Promise.all(assets.map((asset) => qrDataUrl(assetUrl(asset.tagCode), 110)));
    print(<article className="doc"><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4mm' }}>
      {assets.map((asset, index) => <div key={asset.id} style={{ border: '1px dashed #999', padding: '3mm', textAlign: 'center', breakInside: 'avoid' }}>
        <p style={{ fontSize: '7pt' }}>{user?.company?.name}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[index]} width={96} height={96} alt="" style={{ margin: '1mm auto' }} />
        <p style={{ fontSize: '9pt' }}><b>{asset.name}</b></p>
        <p style={{ fontSize: '9pt', letterSpacing: '1pt' }}>{asset.code}</p>
      </div>)}
    </div></article>, 'A4', 'Label QR aset');
  }

  return <div className="space-y-4">
    {summary && <div className="kpis report-kpis">
      <Kpi label="Aset aktif" value={summary.count} icon={Boxes} />
      <Kpi label="Nilai perolehan" value={rpShort(summary.purchase)} icon={Wallet} color="--blu" />
      <Kpi label="Nilai buku sekarang" value={rpShort(summary.bookValue)} icon={TrendingDown} color="--vio" />
      <Kpi label="Kurang / rusak" value={summary.problem} icon={TriangleAlert} color={summary.problem ? '--red' : '--grn'} />
      <Kpi label="Garansi habis 30 hari" value={summary.warrantySoon} icon={ShieldCheck} color={summary.warrantySoon ? '--amb' : '--gry'} />
    </div>}
    {Boolean(code && scanned.error) && <ErrorState error={scanned.error} />}
    <Card title="Daftar aset" actions={<div className="row">
      <button className="btn" onClick={() => { find.reset(); setFinding(true); }}><QrIcon size={17} aria-hidden />Pindai label</button>
      {rows.length > 0 && <button className="btn" disabled={printing} onClick={() => void printLabels(rows)}><Printer size={17} aria-hidden />Cetak label halaman ini</button>}
      {can('asset.manage') && <button className="btn p" onClick={() => setCreating(true)}><Plus size={17} aria-hidden />Tambah aset</button>}
    </div>}>
      <div className="filter-line">
        <ListFilters filters={filters} search="Nama, nomor aset, lokasi, nomor seri" status={ASSET_STATUS} kind={{ label: 'Kategori', options: ASSET_CATEGORIES }} period={false} />
        <div className="list-filters"><label>Kondisi<select value={condition} onChange={(event) => setCondition(event.target.value)}>
          <option value="">Semua kondisi</option>{Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}<option value="POOR,BROKEN">Kurang atau rusak</option><option value="warranty">Garansi habis 30 hari</option>
        </select></label></div>
      </div>
      <QueryState pending={list.result.isPending} error={list.result.error}>
        <DataTable rows={rows} empty="Belum ada aset yang cocok" columns={[
          { label: 'Aset', render: (row) => <><b>{row.name}</b><p className="text-xs text-muted">{row.code} · {ASSET_CATEGORIES[row.category]}</p></> },
          { label: 'Lokasi', render: (row) => row.location },
          { label: 'Kondisi', render: (row) => row.status === 'DISPOSED' ? <Chip color="--gry">Dihapuskan</Chip> : <Chip color={CONDITION_COLORS[row.condition]}>{CONDITIONS[row.condition]}</Chip> },
          { label: 'Nilai buku', render: (row) => <>{rp(row.bookValue)}<p className="text-xs text-muted">beli {rp(row.purchasePrice)}</p></> },
          { label: 'Garansi', render: (row) => row.warranty === 'NONE' ? '—' : <><Chip color={WARRANTY_COLORS[row.warranty]}>{WARRANTY[row.warranty]}</Chip><p className="text-xs text-muted">{fd(row.warrantyUntil!, true)}</p></> },
          { label: 'Aksi', render: (row) => <button className="btn s" onClick={() => setPicked(row.id)}>Detail</button> },
        ]} />{list.pages}
      </QueryState>
    </Card>
    <Modal side open={creating} title="Tambah aset" description="Nomor aset dan kode QR dibuat otomatis." onClose={() => setCreating(false)}>
      {creating && <AssetForm onDone={(asset) => { toast(`${asset.name} terdaftar sebagai ${asset.code}`); setCreating(false); }} />}
    </Modal>
    <Modal open={finding} title="Cari aset dari label" onClose={() => setFinding(false)}>
      <CodeInput label="Kode QR atau nomor aset" placeholder="Pindai label atau ketik AST-…" pending={find.isPending} onCode={(value) => find.mutate(value)} />
      {Boolean(find.error) && <ErrorState error={find.error} />}
    </Modal>
    <Modal wide open={!!openId} title="Detail aset" onClose={close}>{openId && <AssetDetailView id={openId} onPrint={(asset) => void printLabels([asset])} />}</Modal>
    {portal}
  </div>;
}
