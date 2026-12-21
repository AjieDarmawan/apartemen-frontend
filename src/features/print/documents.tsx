import type { ReactNode } from 'react';
import { INVOICE_STATUS, INVOICE_TYPES, PAYMENT_METHODS, terbilang } from '@/features/finance/labels';
import { RENT_UNITS, rentName, type BookingDetail, type Company, type DepositEntry, type DetailInvoice, type DetailPayment } from '@/features/bookings/types';
import { rp } from '@/lib/format';

/** Tanggal (dan jam) dalam zona waktu company. Kolom DATE (YYYY-MM-DD…) ditampilkan apa adanya tanpa geser zona. */
export function docDate(value: string, timeZone: string, withTime = false) {
  if (/^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(value)) {
    const [y, m, d] = value.slice(0, 10).split('-').map(Number);
    return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  }
  return new Date(value).toLocaleString('id-ID', { timeZone, day: 'numeric', month: 'long', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

export const fileTitle = (number: string) => number.replace(/[\\/]+/g, '-');

const unitLine = (booking: BookingDetail) => `Unit ${booking.unit.number} · ${booking.unit.floor.tower.name}, ${booking.unit.floor.label}`;
const period = (booking: BookingDetail, tz: string) => `${docDate(booking.startDate, tz)} – ${docDate(booking.endDate, tz)}`;

/** Kop perusahaan: logo (bila ada), nama, alamat, kontak, NPWP. Dipakai dokumen cetak dan pratinjau di Profil perusahaan. */
export function CompanyBlock({ company }: { company: Pick<Company, 'name' | 'address' | 'city' | 'phone' | 'email' | 'taxId' | 'logoUrl'> }) {
  // Alamat sering sudah memuat nama kota; jangan diulang.
  const address = company.city && company.address?.toLowerCase().includes(company.city.toLowerCase()) ? company.address
    : [company.address, company.city].filter(Boolean).join(', ');
  return <div className="company">
    {/* eslint-disable-next-line @next/next/no-img-element -- URL presigned sementara dari storage */}
    {company.logoUrl && <img src={company.logoUrl} alt="" className="logo" />}
    <div>
      <h2>{company.name}</h2>
      {address && <p className="muted">{address}</p>}
      {(company.phone || company.email) && <p className="muted">{[company.phone, company.email].filter(Boolean).join(' · ')}</p>}
      {company.taxId && <p className="muted">NPWP {company.taxId}</p>}
    </div>
  </div>;
}

/** Pembayaran terverifikasi berurutan waktu verifikasi, untuk riwayat dan sisa tagihan per kwitansi. */
const verified = (invoice: DetailInvoice) => invoice.payments.filter((payment) => payment.status === 'VERIFIED')
  .sort((a, b) => (a.verifiedAt ?? a.createdAt).localeCompare(b.verifiedAt ?? b.createdAt));

function invoiceLines(booking: BookingDetail, invoice: DetailInvoice): [ReactNode, number][] {
  if (invoice.type === 'RENTAL') {
    const lines: [ReactNode, number][] = [[<>Sewa {rentName(booking).toLowerCase()} {booking.quantity} {RENT_UNITS[booking.rentType]}<br /><span className="muted">{unitLine(booking)}</span></>, booking.subtotal]];
    if (booking.discount) lines.push(['Diskon', -booking.discount]);
    if (booking.additionalCharges) lines.push(['Biaya tambahan', booking.additionalCharges]);
    // Bila rincian tidak cocok dengan total invoice (mis. data lama), tampilkan satu baris agar total tetap benar.
    if (lines.reduce((sum, [, amount]) => sum + amount, 0) === invoice.total) return lines;
  }
  return [[<>{INVOICE_TYPES[invoice.type] ?? invoice.type}{invoice.description && <><br /><span className="muted">{invoice.description}</span></>}</>, invoice.total]];
}

export function InvoiceDocument({ booking, invoice, timeZone }: { booking: BookingDetail; invoice: DetailInvoice; timeZone: string }) {
  const payments = verified(invoice);
  const remaining = invoice.total - invoice.paidAmount - invoice.creditedAmount;
  const paid = invoice.status === 'PAID';
  return <article className="doc">
    <header className="head">
      <CompanyBlock company={booking.company} />
      <div className="right">
        <h1>INVOICE</h1>
        <p><b>{invoice.number}</b></p>
        <p className="muted">Terbit {docDate(invoice.createdAt, timeZone)}</p>
        <p className="muted">Jatuh tempo {docDate(invoice.dueDate, timeZone)}</p>
      </div>
    </header>
    <section className="cols">
      <div>
        <p className="label">Ditagihkan kepada</p>
        <p><b>{booking.guest.fullName}</b></p>
        <p>{booking.guest.phone}{booking.guest.email && ` · ${booking.guest.email}`}</p>
        {booking.guest.address && <p className="muted">{booking.guest.address}</p>}
      </div>
      <div>
        <p className="label">Booking</p>
        <p><b>{booking.code}</b></p>
        <p>{booking.unit.floor.tower.property.name}</p>
        <p>{unitLine(booking)}</p>
        <p className="muted">{period(booking, timeZone)}</p>
      </div>
    </section>
    <table>
      <thead><tr><th>Keterangan</th><th className="num">Jumlah</th></tr></thead>
      <tbody>{invoiceLines(booking, invoice).map(([label, amount], index) => <tr key={index}><td>{label}</td><td className="num">{amount < 0 ? `− ${rp(-amount)}` : rp(amount)}</td></tr>)}</tbody>
    </table>
    <table className="totals"><tbody>
      <tr className="grand"><td>Total</td><td className="num">{rp(invoice.total)}</td></tr>
      {invoice.creditedAmount > 0 && <tr><td>Pengurangan tagihan</td><td className="num">− {rp(invoice.creditedAmount)}</td></tr>}
      <tr><td>Sudah dibayar</td><td className="num">{rp(invoice.paidAmount)}</td></tr>
      <tr><td><b>Sisa tagihan</b></td><td className="num"><b>{rp(remaining)}</b></td></tr>
    </tbody></table>
    {payments.length > 0 && <>
      <p className="label">Riwayat pembayaran</p>
      <table>
        <thead><tr><th>Tanggal</th><th>No. kwitansi</th><th>Metode</th><th className="num">Jumlah</th></tr></thead>
        <tbody>{payments.map((payment) => <tr key={payment.id}>
          <td>{docDate(payment.verifiedAt ?? payment.createdAt, timeZone)}</td><td>{payment.receiptNumber ?? '—'}</td>
          <td>{PAYMENT_METHODS[payment.method] ?? payment.method} · {payment.reference}</td><td className="num">{rp(payment.amount)}</td>
        </tr>)}</tbody>
      </table>
    </>}
    {!paid && booking.company.paymentInstructions && <section className="pay-info">
      <p className="label">Cara pembayaran</p>
      <p className="whitespace-pre-line">{booking.company.paymentInstructions}</p>
    </section>}
    <div className="sign">
      <span className={`stamp ${paid ? 'paid' : 'due'}`}>{paid ? 'LUNAS' : (INVOICE_STATUS[invoice.status] ?? invoice.status).toUpperCase()}</span>
      <div className="who"><p className="muted">Hormat kami,</p><p className="line">{booking.company.name}</p></div>
    </div>
    <p className="foot">Dicetak {docDate(new Date().toISOString(), timeZone, true)} · Mohon cantumkan nomor invoice saat melakukan pembayaran. · Dibuat dengan MKASIR Living</p>
  </article>;
}

function receiptFacts(booking: BookingDetail, invoice: DetailInvoice, payment: DetailPayment) {
  const upTo = verified(invoice);
  const index = upTo.findIndex((row) => row.id === payment.id);
  const paidSoFar = upTo.slice(0, index + 1).reduce((sum, row) => sum + row.amount, 0);
  return {
    number: payment.receiptNumber ?? `${invoice.number} (ref. ${payment.reference})`,
    remaining: Math.max(0, invoice.total - invoice.creditedAmount - paidSoFar),
    // Keterangan invoice sudah memuat jenis dan kode booking (mis. "Sewa BK-… periode …"); tanpa keterangan, susun sendiri.
    purpose: invoice.description ?? `${INVOICE_TYPES[invoice.type] ?? invoice.type} ${booking.code}`,
    receivedBy: (payment.verifiedBy && booking.users[payment.verifiedBy]) ?? '',
  };
}

/** Kwitansi A5 (landscape) untuk pembayaran terverifikasi. */
export function ReceiptDocument({ booking, invoice, payment, timeZone }: { booking: BookingDetail; invoice: DetailInvoice; payment: DetailPayment; timeZone: string }) {
  const facts = receiptFacts(booking, invoice, payment);
  return <article className="doc">
    <header className="head">
      <CompanyBlock company={booking.company} />
      <div className="right"><h1>KWITANSI</h1><p><b>{facts.number}</b></p></div>
    </header>
    <dl className="kv">
      <dt>Telah terima dari</dt><dd>{booking.guest.fullName}</dd>
      <dt>Uang sejumlah</dt><dd><span className="words">{terbilang(payment.amount)}</span></dd>
      <dt>Untuk pembayaran</dt><dd>{facts.purpose}<br /><span className="muted">Invoice {invoice.number} · {unitLine(booking)} · {period(booking, timeZone)}</span></dd>
      <dt>Metode</dt><dd>{PAYMENT_METHODS[payment.method] ?? payment.method} · ref. {payment.reference}</dd>
      <dt>Sisa tagihan</dt><dd>{facts.remaining ? rp(facts.remaining) : 'Lunas'}</dd>
    </dl>
    <div className="sign">
      <span className="amount">{rp(payment.amount)}</span>
      <div className="who">
        <p className="muted">{[booking.company.city, docDate(payment.verifiedAt ?? payment.createdAt, timeZone)].filter(Boolean).join(', ')}</p>
        <p className="muted">Diterima oleh,</p>
        <p className="line">{facts.receivedBy || booking.company.name}</p>
      </div>
    </div>
  </article>;
}

/** Tulisan penutup struk dari Profil perusahaan; barisnya mengikuti yang diketik. */
export function SlipFooter({ text }: { text?: string }) {
  return <p className="center" style={{ whiteSpace: 'pre-line' }}>{text?.trim() || 'Terima kasih'}</p>;
}

/** Struk thermal 80mm untuk pembayaran terverifikasi. */
export function ThermalReceipt({ booking, invoice, payment, timeZone }: { booking: BookingDetail; invoice: DetailInvoice; payment: DetailPayment; timeZone: string }) {
  const facts = receiptFacts(booking, invoice, payment);
  const row = (label: string, value: ReactNode) => <div className="row"><span>{label}</span><span>{value}</span></div>;
  return <article className="doc thermal">
    <div className="center">
      <p className="big">{booking.company.name}</p>
      {booking.company.address && <p>{booking.company.address}</p>}
      {booking.company.phone && <p>{booking.company.phone}</p>}
    </div>
    <hr />
    <p className="center"><b>BUKTI PEMBAYARAN</b></p>
    <p className="center">{facts.number}</p>
    <p className="center">{docDate(payment.verifiedAt ?? payment.createdAt, timeZone, true)}</p>
    <hr />
    {row('Booking', booking.code)}
    {row('Unit', booking.unit.number)}
    {row('Penyewa', booking.guest.fullName)}
    {row('Invoice', invoice.number)}
    <p>{facts.purpose}</p>
    <hr />
    {row('Metode', PAYMENT_METHODS[payment.method] ?? payment.method)}
    {row('Ref.', payment.reference)}
    <div className="row big"><span>BAYAR</span><span>{rp(payment.amount)}</span></div>
    {row('Sisa tagihan', facts.remaining ? rp(facts.remaining) : 'LUNAS')}
    <hr />
    {facts.receivedBy && <p className="center">Diterima oleh {facts.receivedBy}</p>}
    <SlipFooter text={booking.company.receiptFooter} />
    <p className="center muted">MKASIR Living</p>
  </article>;
}

/** Bukti pengembalian deposit A5 (landscape), ditandatangani petugas dan penyewa. */
export function RefundDocument({ booking, entry, timeZone }: { booking: BookingDetail; entry: DepositEntry; timeZone: string }) {
  const posted = (booking.deposits?.entries ?? []).filter((row) => row.status === 'POSTED');
  const received = posted.filter((row) => row.type === 'RECEIVED').reduce((sum, row) => sum + row.amount, 0);
  const deductions = posted.filter((row) => row.type === 'DEDUCTION');
  const paidBy = entry.paidBy && booking.users[entry.paidBy];
  return <article className="doc">
    <header className="head">
      <CompanyBlock company={booking.company} />
      <div className="right"><h1>BUKTI PENGEMBALIAN</h1><p><b>Deposit {booking.code}</b></p></div>
    </header>
    <dl className="kv">
      <dt>Dikembalikan kepada</dt><dd>{booking.guest.fullName}</dd>
      <dt>Uang sejumlah</dt><dd><span className="words">{terbilang(entry.amount)}</span></dd>
      <dt>Untuk sewa</dt><dd>{unitLine(booking)}<br /><span className="muted">{period(booking, timeZone)}</span></dd>
      <dt>Rincian</dt><dd>Diterima {rp(received)}{deductions.map((row) => <span key={row.id}><br />Potongan {rp(row.amount)} <span className="muted">({row.reason})</span></span>)}</dd>
      <dt>Metode</dt><dd>{PAYMENT_METHODS[entry.method ?? ''] ?? entry.method ?? '—'}{entry.reference && ` · ${entry.reference}`}</dd>
    </dl>
    <div className="sign">
      <span className="amount">{rp(entry.amount)}</span>
      <div className="who"><p className="muted">&nbsp;</p><p className="muted">Diterima oleh,</p><p className="line">{booking.guest.fullName}</p></div>
      <div className="who">
        <p className="muted">{[booking.company.city, docDate(entry.paidAt ?? entry.createdAt, timeZone)].filter(Boolean).join(', ')}</p>
        <p className="muted">Diserahkan oleh,</p>
        <p className="line">{paidBy || booking.company.name}</p>
      </div>
    </div>
  </article>;
}

/** Satu baris isi kontrak: judul pasal, butir bernomor, atau paragraf biasa. */
function ContractLine({ text }: { text: string }) {
  if (/^Pasal\s+\d+/i.test(text)) {
    const [head, title] = text.split(/\s+[—–-]\s+/, 2);
    return <h3 className="pasal">{head}{title && <span>{title}</span>}</h3>;
  }
  const item = /^(\d+|[a-z])[.)]\s+(.*)$/.exec(text);
  if (item) return <p className="item"><span>{item[1]}.</span><span>{item[2]}</span></p>;
  return <p>{text}</p>;
}

/** Kontrak sewa A4: kop, isi perjanjian, kolom tanda tangan kedua pihak dengan tempat meterai. */
export function ContractDocument({ booking, content, timeZone, signedBy, signedAt }: {
  booking: BookingDetail; content: string; timeZone: string; signedBy?: string | null; signedAt?: string | null;
}) {
  const { company, guest } = booking;
  const lines = content.split('\n').map((line) => line.trim()).filter(Boolean);
  return <article className="doc contract">
    <header className="head">
      <CompanyBlock company={company} />
      <div className="right">
        <p className="muted">Nomor</p>
        <p><b>{booking.code}</b></p>
        <p className="muted">{unitLine(booking)}</p>
      </div>
    </header>
    <h1 className="contract-title">Surat Perjanjian Sewa Unit</h1>
    <div className="contract-body">{lines.map((line, index) => <ContractLine key={index} text={line} />)}</div>
    <div className="contract-sign">
      <p className="place">{[company.city, docDate(signedAt ?? new Date().toISOString(), timeZone)].filter(Boolean).join(', ')}</p>
      <div className="parties">
        <div>
          <p className="role">PIHAK PERTAMA</p>
          <p className="muted">{company.name}</p>
          <div className="space" />
          <p className="line">{company.picName ?? '(..................................)'}</p>
          <p className="muted">Pengelola</p>
        </div>
        <div>
          <p className="role">PIHAK KEDUA</p>
          <p className="muted">Penyewa</p>
          <div className="space"><span className="meterai">Meterai<br />10.000</span></div>
          <p className="line">{signedBy || guest.fullName}</p>
          <p className="muted">{guest.phone}</p>
        </div>
      </div>
    </div>
    <p className="foot">Kontrak {booking.code} · Dicetak {docDate(new Date().toISOString(), timeZone, true)}{signedAt && ` · Tanda tangan dicatat ${docDate(signedAt, timeZone, true)}`} · Dibuat dengan MKASIR Living</p>
  </article>;
}
