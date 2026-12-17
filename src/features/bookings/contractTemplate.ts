import { terbilang } from '@/features/finance/labels';
import { docDate } from '@/features/print/documents';
import { todayIn } from '@/lib/period';
import { rp } from '@/lib/format';
import { RENT_UNITS, rentName, type BookingDetail } from './types';

const BLANK = '..............................';
const money = (amount: number) => `${rp(amount)} (${terbilang(amount)})`;

/**
 * Isi kontrak sewa bawaan, terisi dari data booking. Petugas boleh mengubahnya sebelum disimpan.
 * Baris "Pasal n — Judul" dicetak sebagai judul pasal (lihat ContractDocument).
 */
export function contractTemplate(booking: BookingDetail, timeZone: string) {
  const { company, guest, unit } = booking;
  const today = todayIn(timeZone);
  const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' });
  const property = unit.floor.tower.property;
  // Alamat sering sudah memuat nama kota; jangan diulang.
  const companyAddress = (company.city && company.address?.toLowerCase().includes(company.city.toLowerCase()) ? company.address
    : [company.address, company.city].filter(Boolean).join(', ')) || BLANK;
  const rent = booking.subtotal - booking.discount;
  const duration = `${booking.quantity} ${RENT_UNITS[booking.rentType] ?? ''}`.trim();

  const price = [
    booking.discount > 0
      ? `Harga sewa sebesar ${money(rent)}, yaitu harga ${rp(booking.subtotal)} dikurangi potongan ${rp(booking.discount)}.`
      : `Harga sewa sebesar ${money(rent)} untuk seluruh masa sewa.`,
    booking.additionalCharges > 0 && `Biaya tambahan yang disepakati sebesar ${money(booking.additionalCharges)}.`,
    `Pembayaran dilakukan sesuai invoice yang diterbitkan PIHAK PERTAMA${company.paymentInstructions ? `, melalui: ${company.paymentInstructions.trim().replace(/\s*\n\s*/g, '; ').replace(/[.;]+$/, '')}` : ''}.`,
    'Biaya listrik, air, dan iuran lain yang timbul selama masa sewa ditanggung PIHAK KEDUA sesuai tarif yang berlaku, kecuali disepakati lain secara tertulis.',
  ].filter(Boolean) as string[];

  const deposit = booking.depositAmount > 0 ? [
    `PIHAK KEDUA menyerahkan deposit sebesar ${money(booking.depositAmount)} sebagai jaminan.`,
    'Deposit dikembalikan setelah check-out, dikurangi denda, biaya kerusakan atau kehilangan, dan tagihan yang belum dibayar.',
    'Deposit tidak dapat diperhitungkan sebagai pembayaran sewa.',
  ] : ['Sewa ini tanpa deposit. Denda, biaya kerusakan atau kehilangan, dan tagihan yang belum dibayar wajib dilunasi PIHAK KEDUA paling lambat saat check-out.'];

  const list = (items: string[]) => items.map((item, index) => `${index + 1}. ${item}`).join('\n');

  return `Pada hari ini, ${weekday}, tanggal ${docDate(today, timeZone)}, bertempat di ${company.city ?? property.name}, kami yang bertanda tangan di bawah ini:

${list([
    `${company.name}, beralamat di ${companyAddress}, dalam hal ini diwakili oleh ${company.picName ?? BLANK} selaku pengelola, selanjutnya disebut PIHAK PERTAMA.`,
    `${guest.fullName}, pemegang ${guest.idType || 'kartu identitas'} nomor ${BLANK}, beralamat di ${guest.address ?? BLANK}, nomor telepon ${guest.phone}, selanjutnya disebut PIHAK KEDUA.`,
  ])}

PIHAK PERTAMA dan PIHAK KEDUA sepakat mengadakan perjanjian sewa-menyewa unit dengan ketentuan sebagai berikut.

Pasal 1 — Objek Sewa
PIHAK PERTAMA menyewakan kepada PIHAK KEDUA unit ${unit.number} tipe ${unit.unitType.name}, ${unit.floor.tower.name}, ${unit.floor.label}, ${property.name}${property.address ? `, ${property.address}` : ''}, beserta perabot dan fasilitas yang tercatat pada berita acara serah terima saat check-in.

Pasal 2 — Jangka Waktu
${list([
    `Sewa berlaku selama ${duration} (${rentName(booking).toLowerCase()}), mulai ${docDate(booking.startDate, timeZone)} sampai ${docDate(booking.endDate, timeZone)}.`,
    `Unit dihuni paling banyak ${booking.occupantsCount} orang. Penambahan penghuni wajib seizin PIHAK PERTAMA.`,
  ])}

Pasal 3 — Harga Sewa dan Pembayaran
${list(price)}

Pasal 4 — Deposit
${list(deposit)}

Pasal 5 — Kewajiban PIHAK KEDUA
${list([
    'Memakai unit hanya sebagai tempat tinggal, serta menjaga kebersihan dan keadaannya.',
    'Mematuhi tata tertib gedung dan peraturan pengelola.',
    'Segera melapor kepada pengelola bila terjadi kerusakan.',
    'Mengganti kerusakan atau kehilangan yang disebabkan oleh PIHAK KEDUA, penghuni, atau tamunya.',
  ])}

Pasal 6 — Larangan
${list([
    'Menyewakan kembali atau mengalihkan unit kepada pihak lain tanpa izin tertulis PIHAK PERTAMA.',
    'Mengubah bentuk, instalasi listrik, atau struktur unit.',
    'Menyimpan barang terlarang, mudah terbakar, atau berbahaya, serta melakukan kegiatan yang melanggar hukum dan kesusilaan.',
    'Memelihara hewan di dalam unit tanpa izin pengelola.',
  ])}

Pasal 7 — Perpanjangan dan Pengakhiran
${list([
    'Perpanjangan diajukan paling lambat 7 (tujuh) hari sebelum masa sewa berakhir dan berlaku setelah pembayarannya diterima.',
    'Bila PIHAK KEDUA mengakhiri sewa sebelum waktunya, uang sewa yang sudah dibayar tidak dikembalikan, kecuali disepakati lain secara tertulis.',
    'PIHAK PERTAMA berhak mengakhiri perjanjian bila PIHAK KEDUA melanggar Pasal 5 atau Pasal 6 dan tidak memperbaikinya setelah ditegur secara tertulis.',
  ])}

Pasal 8 — Serah Terima dan Pengosongan
${list([
    'Pada akhir masa sewa, PIHAK KEDUA mengosongkan unit serta menyerahkan kunci dan kartu akses dalam keadaan baik.',
    'Keterlambatan check-out dapat dikenakan biaya sesuai ketentuan pengelola.',
  ])}

Pasal 9 — Keadaan Memaksa
Para pihak dibebaskan dari tanggung jawab atas kerugian akibat bencana alam, kebakaran, huru-hara, atau keadaan lain di luar kemampuan para pihak.

Pasal 10 — Penyelesaian Perselisihan
Perselisihan yang timbul dari perjanjian ini diselesaikan secara musyawarah. Bila tidak tercapai kesepakatan, para pihak memilih penyelesaian melalui Pengadilan Negeri ${company.city ?? 'setempat'}.

Pasal 11 — Penutup
Perjanjian ini dibuat rangkap dua, masing-masing bermeterai cukup dan mempunyai kekuatan hukum yang sama, serta ditandatangani para pihak dalam keadaan sadar dan tanpa paksaan.`;
}
