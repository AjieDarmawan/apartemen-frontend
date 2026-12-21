/** Halaman yang dituju sebuah notifikasi, dari kuncinya ("jenis:id:…"). Null bila tidak ada halamannya di web. */
export function notificationHref(key: string, message: string): string | null {
  const [kind = '', id = ''] = key.split(':');
  // Nomor dokumen di dalam pesan, mis. MT-2612-0001: dipakai untuk langsung menyaring daftarnya.
  const code = /\b[A-Z]{2,4}-\d{4}-\d{3,}\b/.exec(message)?.[0];
  const find = (path: string, q = code) => q ? `${path}${path.includes('?') ? '&' : '?'}q=${encodeURIComponent(q)}` : path;

  if (kind.startsWith('complaint-')) return find('/komplain');
  if (kind.startsWith('ticket-')) return find('/maintenance');
  if (kind.startsWith('hk-')) return '/tugas-kebersihan';
  if (kind === 'stay-checkin' || kind === 'stay-checkout') return `/booking/${id}`;
  switch (kind) {
    case 'reminder': case 'overstay': case 'rent-overdue': case 'no-show': case 'expired': case 'refund':
    case 'booking-approval': case 'booking-approved': case 'booking-rejected': return `/booking/${id}`;
    case 'payment-check': return find('/pembayaran', id);
    case 'transfer': return id === 'BUILDING' ? '/iuran?tab=bukti' : '/pembayaran';
    case 'unit-clean': return '/unit?status=CLEANING';
    case 'service-new': case 'asset-ticket': return find('/maintenance');
    case 'preventive': return '/maintenance';
    case 'part-low': return '/spare-part?tab=stok';
    case 'part-request': return '/spare-part';
    case 'part-decided': case 'part-issued': return '/maintenance';
    case 'incident':
    case 'incident-late': return find('/kejadian');
    case 'cctv': return '/patroli?tab=cctv';
    case 'patrol-missed': return '/patroli?tab=jadwal';
    case 'patrol-due': return '/patroli/scan';
    case 'shift-new': case 'shift-cancelled': return '/jadwal-shift';
    case 'parking-due': return find('/parkir?tab=langganan');
    case 'parcel-old': return find('/paket');
    case 'patrol-far': return '/patroli';
    case 'inspection': return '/aset?tab=inspeksi';
    case 'asset-audit': return '/aset?tab=opname';
    case 'warranty': return find('/aset', /\(([^()]+)\) berakhir/.exec(message)?.[1]);
    case 'facility': return key.endsWith(':overtime') ? '/fasilitas?tab=isi' : find('/fasilitas?tab=reservasi');
    default: return null;
  }
}
