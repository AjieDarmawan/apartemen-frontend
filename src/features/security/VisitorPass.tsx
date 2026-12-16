'use client';

import { useAuth } from '@/lib/auth';
import { usePrint } from '@/features/print/usePrint';
import { qrDataUrl } from './QrCode';
import { when } from './labels';

export type PassVisitor = {
  id: string; unitId?: string; name: string; purpose: string; unitNumber?: string | null; vehiclePlate: string | null; passCode: string | null;
  arrivedAt: string; departedAt?: string | null;
};

/** Kartu tamu untuk printer thermal 80mm: QR kode kartu dipindai di pos jaga saat tamu keluar. */
function VisitorPassDocument({ visitor, company, qr }: { visitor: PassVisitor; company: string; qr: string }) {
  return <article className="doc thermal">
    <p className="center"><b>{company}</b></p>
    <p className="center">KARTU TAMU</p>
    <hr />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <div className="center"><img src={qr} width={150} height={150} alt="" /></div>
    <p className="center" style={{ fontSize: '14pt', letterSpacing: '2pt' }}><b>{visitor.passCode}</b></p>
    <hr />
    <div className="row"><span>Nama</span><span>{visitor.name}</span></div>
    <div className="row"><span>Tujuan</span><span>Unit {visitor.unitNumber}</span></div>
    <div className="row"><span>Keperluan</span><span>{visitor.purpose}</span></div>
    {visitor.vehiclePlate && <div className="row"><span>Kendaraan</span><span>{visitor.vehiclePlate}</span></div>}
    <div className="row"><span>Masuk</span><span>{when(visitor.arrivedAt)}</span></div>
    <hr />
    <p className="center">Tunjukkan kartu ini di pos jaga saat keluar.</p>
  </article>;
}

export function VisitorPassButton({ visitor, className = 'btn s' }: { visitor: PassVisitor; className?: string }) {
  const { user } = useAuth();
  const { print, printing, portal } = usePrint();
  if (!visitor.passCode) return null;
  return <>
    <button type="button" className={className} disabled={printing}
      onClick={async () => print(<VisitorPassDocument visitor={visitor} company={user?.company?.name ?? ''} qr={await qrDataUrl(visitor.passCode!, 150)} />, 'THERMAL', `Kartu tamu ${visitor.passCode}`)}>Cetak kartu</button>
    {portal}
  </>;
}
