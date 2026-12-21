import { BOOKING_COLORS, BOOKING_STATUS } from '@/features/bookings/types';
import { DEPOSIT_STATUS, FINANCE_COLORS, INVOICE_STATUS, PAYMENT_STATUS } from '@/features/finance/labels';
import { COMPANY_STATUS, UNIT_STATUS } from '@/lib/format';
import { TICKET_COLORS, TICKET_STATUS } from '@/features/operations/labels';

/** Teks di dalam [kurung siku] ditampilkan tebal: pakai untuk nama tombol, isian, atau status persis seperti di layar. */
export interface GuideStep {
  text: string;
  /** Hanya tampil bila user punya salah satu permission ini. Kosong = semua yang bisa membuka halaman. */
  need?: string[];
}
export interface Guide {
  title: string;
  purpose: string;
  steps: GuideStep[];
  statuses?: { label: string; color: string; meaning: string }[];
  tips?: GuideStep[];
  /** Path menu lanjutan; yang tidak bisa diakses user disembunyikan. */
  next?: string[];
}

const explain = (labels: Record<string, string>, colors: Record<string, string>, meanings: Record<string, string>) =>
  Object.entries(meanings).map(([key, meaning]) => ({ label: labels[key] ?? key, color: colors[key] ?? '--gry', meaning }));
const explainMeta = (meta: Record<string, { label: string; color: string }>, meanings: Record<string, string>) =>
  Object.entries(meanings).map(([key, meaning]) => ({ label: meta[key]?.label ?? key, color: meta[key]?.color ?? '--gry', meaning }));

const bookingStatuses = explain(BOOKING_STATUS, BOOKING_COLORS, {
  DRAFT: 'Baru disimpan, unit belum ditahan.',
  PENDING: 'Diskon di atas batas, menunggu disetujui. Unit ditahan sehari; kalau belum diputuskan, booking kedaluwarsa.',
  AWAITING_PAYMENT: 'Unit ditahan sampai batas hold, tagihan sudah terbit.',
  CONFIRMED: 'Syarat pembayaran terpenuhi, siap check-in.',
  CHECKED_IN: 'Penyewa sedang menempati unit.',
  CHECKED_OUT: 'Sudah keluar, masih ada tagihan atau deposit yang belum selesai.',
  COMPLETED: 'Tagihan lunas dan deposit sudah selesai.',
  CANCELLED: 'Dibatalkan petugas.',
  EXPIRED: 'Batas waktu lewat tanpa pembayaran atau persetujuan diskon.',
});

const appearance: GuideStep[] = [
  { text: 'Pilih [Mode tampilan] terang atau gelap. Perubahan langsung tersimpan untuk akun Anda.' },
  { text: 'Pilih [Sidebar desktop]: ikon dan teks, atau ikon saja.' },
  { text: 'Pilih [Warna aksen], atau isi kode HEX lalu klik [Simpan warna].' },
];

export const GUIDES: Record<string, Guide> = {
  '/dasbor': {
    title: 'Dashboard',
    purpose: 'Melihat kondisi gedung hari ini, analisa, dan grafik semua laporan di satu tempat. Angka hari ini diperbarui otomatis setiap menit; bagian yang tampil mengikuti hak akses Anda.',
    steps: [
      { text: 'Tombol di kartu sapaan membuka pekerjaan yang paling sering: [Buat booking], [Registrasi tamu], [Catat komplain], [Tiket maintenance].' },
      { text: 'Baris angka utama: unit dihuni, unit kosong, jumlah penghuni, uang masuk dan biaya operasional bulan ini, serta iuran gedung yang belum dibayar. Klik kartunya untuk membuka detail.' },
      { text: 'Isi [Dari tanggal] dan [Sampai tanggal], lalu baca [Analisa]: hal yang perlu segera ditindak ada di atas. Klik barisnya untuk membuka laporannya.', need: ['report.financial', 'report.operational'] },
      { text: '[Grafik semua laporan] berisi satu grafik untuk tiap menu Laporan. Klik grafiknya, atau klik baris di [Analisa], untuk membuka rincian: grafik lengkap, tabel, pencarian, dan unduh Excel.', need: ['report.financial', 'report.operational'] },
      { text: 'Tab [Keuangan], [Sewa & unit], [Penyewa & layanan], [Maintenance & aset], [Keamanan & parkir], dan [Petugas] menampilkan grafik setiap laporan. Klik [Lihat tabel] untuk rinciannya.', need: ['report.financial', 'report.operational'] },
      { text: 'Grafik [Uang masuk dan keluar, 6 bulan terakhir] dan [Asal uang masuk] merangkum uang masuk dan keluar.', need: ['report.financial'] },
      { text: 'Kartu [Resepsionis], [Keamanan & parkir], dan [Perbaikan] menunjukkan pekerjaan yang belum selesai: tamu belum keluar, paket, komplain lewat batas waktu, kejadian, dan maintenance.' },
      { text: '[Kinerja petugas] menampilkan petugas paling aktif 30 hari terakhir; klik [Laporan lengkap] untuk angkanya per orang.', need: ['report.operational'] },
    ],
    tips: [
      { text: 'Alur kerja utama: data penyewa → booking → pembayaran → check-in → check-out → pengembalian deposit.' },
      { text: 'Tingkat hunian dihitung dari unit aktif. Unit nonaktif tidak ikut dihitung.' },
    ],
    next: ['/booking', '/check-in', '/check-out', '/unit'],
  },
  '/booking': {
    title: 'Daftar booking',
    purpose: 'Mengelola reservasi dari draft sampai selesai.',
    steps: [
      { text: 'Pilih tab [Daftar booking] untuk tabel, atau [Kalender] untuk melihat unit yang terisi per tanggal (paling banyak 31 hari).' },
      { text: 'Cari booking lewat kode, nama penyewa, atau nomor unit. Persempit dengan [Status] dan [Tanggal mulai sewa].' },
      { text: 'Klik [Buat booking] untuk membuat reservasi.', need: ['booking.create'] },
      { text: 'Klik kode booking untuk melihat tagihan, pembayaran, dan riwayatnya.' },
      { text: 'Booking berstatus Draft: klik [Ajukan] supaya unit ditahan dan diproses.', need: ['booking.update'] },
      { text: 'Booking berstatus Butuh persetujuan: periksa diskonnya, lalu klik [Setujui].', need: ['booking.discount'] },
      { text: 'Klik [Kontrak] untuk melihat isi perjanjian, dan [Cetak] untuk mencetak bukti booking.' },
      { text: 'Klik [Perpanjang] bila penyewa menambah masa sewa. Hitung dulu, lalu simpan; tagihan perpanjangan terbit otomatis.', need: ['booking.update'] },
      { text: 'Penyewa minta mundur atau maju tanggal sebelum check-in? Klik [Ubah jadwal]. Durasi dan harga tetap; jatuh tempo tagihan ikut pindah.', need: ['booking.update'] },
      { text: 'Klik [Batalkan] dan isi alasannya. Nasib uang yang sudah dibayar mengikuti aturan di Pengaturan.', need: ['booking.cancel'] },
    ],
    statuses: bookingStatuses,
    tips: [
      { text: 'Booking tidak bisa dibatalkan selama ada pembayaran yang menunggu verifikasi, atau setelah penyewa check-in.' },
      { text: 'Tombol di kolom [Aksi] berbeda-beda karena mengikuti status booking dan hak akses Anda.' },
    ],
    next: ['/pembayaran', '/check-in', '/penyewa'],
  },
  '/booking/baru': {
    title: 'Buat booking',
    purpose: 'Membuat reservasi: pilih unit dan periode, cek tarif, lalu pilih penyewa.',
    steps: [
      { text: 'Penyewa belum terdaftar? Klik [Penyewa baru] di form ini. Foto KTP bisa sekalian diunggah (opsional).', need: ['guest.manage'] },
      { text: 'Pilih [Unit], [Jenis sewa], tanggal [Mulai], dan [Durasi]. Untuk periode khusus, isi tanggal selesai.' },
      { text: 'Isi [Diskon] atau [Biaya tambahan] bila ada.' },
      { text: 'Klik [Cek ketersediaan dan tarif]. Ringkasan biaya muncul di samping.' },
      { text: 'Cari dan pilih penyewa, lalu isi [Jumlah penghuni].' },
      { text: 'Klik [Buat booking]. Halaman tagihan langsung terbuka untuk menerima pembayaran. Atau klik [Simpan draft] bila belum pasti.' },
    ],
    tips: [
      { text: 'Mengubah unit, tanggal, atau diskon menghapus hitungan lama. Klik cek tarif lagi.' },
      { text: 'Draft tidak menahan unit, jadi unitnya masih bisa dibooking orang lain.' },
      { text: 'Diskon di atas batas perusahaan perlu disetujui dulu sebelum tagihan terbit.' },
      { text: 'Penyewa dalam daftar hitam tidak bisa dipilih, dan jumlah penghuni tidak boleh melebihi kapasitas unit.' },
    ],
    next: ['/penyewa', '/booking', '/pembayaran'],
  },
  '/booking/:id': {
    title: 'Detail booking',
    purpose: 'Semua informasi satu booking: sewa, penyewa, tagihan, deposit, dan riwayat tinggal.',
    steps: [
      { text: 'Periksa periode, rincian biaya, dan status booking di bagian atas.' },
      { text: 'Klik [Bayar sekarang] untuk menerima sewa dan deposit sekaligus, atau [Bayar] pada satu tagihan.', need: ['payment.record'] },
      { text: 'Klik [Bukti] pada pembayaran untuk melihat bukti transfernya.', need: ['invoice.view'] },
      { text: 'Klik [Cetak invoice] untuk tagihan. Setelah pembayaran diterima, cetak [Kwitansi] atau [Struk 80mm].', need: ['invoice.view'] },
      { text: 'Klik [Kontrak] untuk mengisi perjanjian dan mencatat tanda tangan.', need: ['booking.update'] },
      { text: 'Gunakan [Perpanjang] untuk menambah masa sewa.', need: ['booking.update'] },
      { text: 'Gunakan [Denda / biaya] untuk menagih biaya di luar sewa.', need: ['penalty.create'] },
    ],
    statuses: bookingStatuses,
    tips: [{ text: 'Kontrak yang sudah ditandatangani tidak bisa diubah lagi. Periksa isinya sebelum mencatat tanda tangan.' }],
    next: ['/booking', '/pembayaran', '/check-in'],
  },
  '/unit': {
    title: 'Status unit',
    purpose: 'Melihat status semua unit dan mengubah kondisi fisiknya.',
    steps: [
      { text: 'Pilih tampilan [Papan] per lantai atau [Daftar] berbentuk tabel.' },
      { text: 'Cari nomor unit, atau saring menurut tower, tipe, dan status. Klik nama status untuk menyaring, klik lagi untuk melepas.' },
      { text: 'Klik unit untuk melihat harga, penghuni, booking berikutnya, foto, dan riwayat sewa.' },
      { text: 'Unit yang selesai dibersihkan: klik [Tandai siap huni] di kotak paling atas. Untuk perubahan lain, buka unitnya, pilih [Ubah status operasional…], lalu [Simpan].', need: ['unit.status.update'] },
      { text: 'Untuk menutup unit sementara, isi tanggal dan alasan di [Blok ketersediaan], lalu klik [Blok periode].', need: ['unit.manage'] },
    ],
    statuses: explainMeta(UNIT_STATUS, {
      AVAILABLE: 'Kosong dan siap disewakan.',
      RESERVED: 'Ada booking yang belum selesai dibayar.',
      BOOKED: 'Sudah ada booking terkonfirmasi dalam waktu dekat.',
      OCCUPIED: 'Sedang ditempati penyewa.',
      CLEANING: 'Menunggu dibersihkan, belum bisa dipakai check-in.',
      MAINTENANCE: 'Sedang diperbaiki, belum bisa dipakai check-in.',
      INACTIVE: 'Tidak disewakan.',
    }),
    tips: [
      { text: 'Unit tidak pernah siap huni sendiri. Setelah check-out atau perbaikan, petugas diberi tahu dan diingatkan tiap hari sampai unitnya ditandai.' },
      { text: 'Tekan tombol / di keyboard untuk langsung mencari nomor unit dari halaman mana pun.' },
    ],
    next: ['/maintenance', '/booking', '/properti'],
  },
  '/penyewa': {
    title: 'Penyewa',
    purpose: 'Menyimpan identitas penyewa yang dipakai saat membuat booking.',
    steps: [
      { text: 'Cari nama atau nomor telepon dulu supaya data tidak dobel.' },
      { text: 'Klik [Tambah penyewa], isi nama lengkap dan telepon, lalu [Simpan].', need: ['guest.manage'] },
      { text: 'Setelah tersimpan, unggah foto KTP, paspor, atau identitas lain di dialog yang sama.', need: ['guest.manage'] },
      { text: 'Klik [Ubah] untuk memperbaiki data atau mengganti status.', need: ['guest.manage'] },
      { text: 'Klik [Perjalanan] untuk melihat riwayat lengkapnya, dari booking pertama sampai sekarang.', need: ['booking.view'] },
    ],
    statuses: [
      { label: 'Calon penyewa', color: '--blu', meaning: 'Terdaftar, belum pernah check-in.' },
      { label: 'Aktif', color: '--grn', meaning: 'Terisi otomatis saat check-in.' },
      { label: 'Tidak aktif', color: '--gry', meaning: 'Sudah tidak menyewa.' },
      { label: 'Daftar hitam', color: '--red', meaning: 'Tidak bisa dibuatkan booking baru.' },
    ],
    tips: [
      { text: 'Bila muncul pesan nomor telepon dipakai penyewa lain, periksa apakah orangnya sama.', need: ['guest.manage'] },
      { text: 'Tulis alasannya di [Catatan] saat memasukkan penyewa ke daftar hitam.', need: ['guest.manage'] },
      { text: 'Ukuran file maksimal 10 MB.', need: ['guest.manage'] },
    ],
    next: ['/booking/baru', '/booking'],
  },
  '/penyewa/:id': {
    title: 'Perjalanan penyewa',
    purpose: 'Melihat semua yang terjadi pada satu penyewa, dan unit mana saja yang pernah ditempatinya.',
    steps: [
      { text: 'Bagian [Unit dan masa sewa] berisi semua bookingnya. Klik nomor unit untuk melihat siapa saja yang pernah tinggal di sana.' },
      { text: 'Bagian [Perjalanan] mengurutkan kejadian dari yang terbaru. Klik nama kelompok di atasnya untuk menyaring.' },
      { text: 'Klik kode booking untuk membuka tagihan, deposit, dan kontraknya.' },
    ],
    tips: [
      { text: 'Tamu dan tiket perbaikan dicatat per unit, jadi yang tampil hanya yang terjadi selama orang ini tinggal di unit itu.' },
      { text: 'Kelompok yang tampil mengikuti izin akun Anda.' },
    ],
    next: ['/penyewa', '/booking'],
  },
  '/properti': {
    title: 'Gedung & unit',
    purpose: 'Menyiapkan gedung, lantai, tipe unit, dan unit. Biasanya dikerjakan sekali di awal.',
    steps: [
      { text: 'Klik [Tambah properti], isi nama, kode, dan alamat.' },
      { text: 'Klik [Tambah tower], lalu [Tambah lantai] di dalam tower itu.' },
      { text: 'Klik [Tambah tipe unit] untuk jenis unit seperti Studio atau 1BR, lengkap dengan luas dan kapasitas.' },
      { text: 'Klik [Tambah unit], isi nomor, lalu pilih lantai dan tipenya.' },
      { text: 'Simpan surat dan gambar gedung lewat [Dokumen & foto].' },
    ],
    tips: [
      { text: 'Tombol [Tambah unit] baru aktif setelah ada minimal satu lantai dan satu tipe unit.' },
      { text: 'Harga tidak diisi di sini. Setelah unitnya ada, isi harganya di menu Harga sewa.' },
      { text: 'Jumlah unit dibatasi kuota paket langganan perusahaan.' },
    ],
    next: ['/unit', '/booking/baru'],
  },
  '/jenis-sewa': {
    title: 'Jenis sewa',
    purpose: 'Menentukan pilihan lama sewa yang ditawarkan, misalnya harian, bulanan, atau tahunan.',
    steps: [
      { text: 'Klik [Tambah jenis sewa], isi nama dan lama satu periodenya. Contoh: Tahunan diisi 12 bulan.' },
      { text: 'Isi harga dan depositnya di menu Harga sewa. Tanpa harga, jenis ini belum bisa dipilih saat booking.' },
      { text: 'Klik [Nonaktifkan] untuk jenis sewa yang tidak ditawarkan lagi.' },
    ],
    tips: [
      { text: 'Lama periode tidak bisa diubah setelah dipakai booking. Buat jenis sewa baru.' },
      { text: 'Periode khusus selalu tersedia saat booking dan dihitung per malam, jadi unitnya harus punya harga harian.' },
    ],
    next: ['/harga', '/booking/baru'],
  },
  '/harga': {
    title: 'Harga sewa',
    purpose: 'Mengisi harga dan deposit untuk tiap jenis sewa, per tipe unit, tower, lantai, atau unit.',
    steps: [
      { text: 'Di tab [Harga dasar], isi harga dan deposit tiap tipe unit. Harga ini berlaku di semua tower.' },
      { text: 'Bila satu tower harganya beda, buka tab tower itu, lalu klik [Bedakan harga] di kartu paling atas.' },
      { text: 'Untuk satu lantai atau satu unit, klik [Bedakan harga] di baris lantai atau unitnya.' },
      { text: 'Klik [Hapus] untuk membuang harga khusus, sehingga kembali mengikuti harga di atasnya.' },
    ],
    tips: [
      { text: 'Yang dipakai adalah harga paling khusus: unit dulu, lalu lantai, tower, dan terakhir harga dasar.' },
      { text: 'Periode khusus memakai deposit dari jenis sewa terpanjang yang tercapai. Contoh: sewa 10 malam memakai deposit Mingguan.' },
      { text: 'Booking yang sudah dibuat tetap memakai harga lama.' },
    ],
    next: ['/jenis-sewa', '/booking/baru'],
  },
  '/perusahaan': {
    title: 'Profil perusahaan',
    purpose: 'Mengatur identitas yang tercetak di invoice, kwitansi, dan struk.',
    steps: [
      { text: 'Isi nama, alamat, kota, telepon, email, dan NPWP.' },
      { text: 'Isi [Instruksi pembayaran] dengan nomor rekening dan nama pemiliknya. Teks ini tercetak di invoice.' },
      { text: 'Periksa hasilnya di [Pratinjau kop], lalu klik [Simpan profil].' },
      { text: 'Unggah logo di kartu [Logo]. Pakai gambar berlatar terang.' },
    ],
    tips: [
      { text: 'Periksa ulang nomor rekening sebelum menyimpan, karena penyewa akan mentransfer ke sana.' },
      { text: 'Mengunggah logo baru menghapus logo lama. Kode perusahaan hanya bisa diubah pihak platform.' },
    ],
    next: ['/pengaturan', '/pembayaran'],
  },
  '/pengguna': {
    title: 'Pengguna & hak akses',
    purpose: 'Membuat akun petugas dan menentukan apa yang boleh mereka kerjakan.',
    steps: [
      { text: 'Buka tab [Hak akses per role] untuk memilih peran yang paling sesuai.' },
      { text: 'Klik [Tambah pengguna], isi nama, email, role, dan password awal minimal 10 karakter.' },
      { text: 'Berikan email dan password awal itu langsung ke orangnya.' },
      { text: 'Klik tombol titik tiga di baris pengguna, lalu [Edit], untuk mengubah nama, email, nomor HP, atau role-nya.' },
      { text: 'Pengguna lupa password? Dari tombol yang sama klik [Reset password], lalu berikan password sementara yang muncul langsung ke orangnya.' },
      { text: 'Petugas berhenti bekerja? Klik [Nonaktifkan]. Ia tidak bisa login lagi, dan data yang pernah ia catat tetap tersimpan.' },
      { text: 'Salah input? Klik [Hapus]. Hanya akun yang belum punya catatan kerja, jadwal, atau notifikasi yang bisa dihapus.' },
    ],
    tips: [
      { text: 'Buat satu akun untuk satu orang, supaya jelas siapa yang mencatat setiap pembayaran.' },
      { text: 'Anda tidak bisa menonaktifkan atau mengganti role akun sendiri. Ganti password sendiri di menu Pengaturan aplikasi.' },
      { text: 'Jumlah pengguna dibatasi kuota paket langganan perusahaan.' },
      { text: 'Akun penghuni ikut tampil di daftar ini, tapi dibuat dari data penyewa atau pemilik lewat [Undang ke aplikasi].' },
    ],
    next: ['/pengaturan'],
  },
  '/jadwal-shift': {
    title: 'Jadwal shift satpam',
    purpose: 'Mengatur jam jaga satpam. Jadwalnya langsung muncul di aplikasi HP masing-masing.',
    steps: [
      { text: 'Klik [Atur shift], centang satpamnya, pilih tanggal, hari, dan jamnya, lalu [Simpan jadwal]. Sekali simpan bisa untuk 2 bulan.', need: ['security.manage'] },
      { text: 'Untuk satu hari saja, klik kotak kosong di baris satpam dan tanggalnya.', need: ['security.manage'] },
      { text: 'Klik shift yang sudah ada untuk membatalkannya. Mau ganti jam? Batalkan dulu, lalu isi lagi.', need: ['security.manage'] },
      { text: 'Pakai tombol panah untuk melihat minggu lain.' },
    ],
    tips: [
      { text: 'Jam selesai yang lebih kecil dari jam mulai dianggap besok paginya, misalnya 19:00 sampai 07:00.' },
      { text: 'Tanggal bertulisan Belum ada (merah) berarti belum ada yang jaga di hari itu.', need: ['security.manage'] },
      { text: 'Satpam diberi tahu setiap ada jadwal baru atau shift yang dibatalkan.' },
      { text: 'Jam patroli diatur terpisah di menu Jadwal patroli.' },
    ],
    next: ['/satpam', '/patroli'],
  },
  '/satpam': {
    title: 'Data satpam',
    purpose: 'Menambah, mengubah, menonaktifkan, dan menghapus data satpam.',
    steps: [
      { text: 'Klik [Tambah satpam], isi nama, email untuk login, dan password awal. Nomor HP, ID karyawan, dan atasan boleh menyusul.' },
      { text: 'Berikan email dan password awal itu langsung ke satpamnya.' },
      { text: 'Klik [Edit] untuk mengubah datanya.' },
      { text: 'Satpam berhenti bekerja? Klik [Nonaktifkan]. Ia tidak bisa login lagi, dan catatan patrolinya tetap ada di laporan.' },
      { text: 'Salah input? Klik [Hapus]. Hanya akun yang belum punya catatan kerja, jadwal, atau notifikasi yang bisa dihapus.' },
    ],
    tips: [
      { text: 'Satpam yang dinonaktifkan tapi masih ditunjuk di [Jadwal patroli] perlu diganti petugasnya di sana.' },
      { text: 'Satpam lupa password? Reset lewat menu Pengguna & hak akses.' },
    ],
    next: ['/pengguna', '/patroli'],
  },
  '/teknisi': {
    title: 'Data teknisi',
    purpose: 'Menambah, mengubah, menonaktifkan, dan menghapus data teknisi.',
    steps: [
      { text: 'Klik [Tambah teknisi], isi nama, email untuk login, dan password awal. Nomor HP, ID karyawan, dan atasan boleh menyusul.' },
      { text: 'Berikan email dan password awal itu langsung ke teknisinya. Setelah login di aplikasi Teknisi, HP-nya menerima notifikasi tugas.' },
      { text: 'Klik [Edit] untuk mengubah datanya.' },
      { text: 'Teknisi berhenti bekerja? Klik [Nonaktifkan]. Ia tidak bisa login lagi, dan riwayat perbaikannya tetap ada di laporan.' },
      { text: 'Salah input? Klik [Hapus]. Hanya akun yang belum punya catatan kerja, jadwal, atau notifikasi yang bisa dihapus.' },
    ],
    tips: [
      { text: 'Teknisi yang dinonaktifkan tapi masih ditunjuk di [Jadwal perawatan rutin] perlu diganti petugasnya di sana.' },
      { text: 'Teknisi lupa password? Reset lewat menu Pengguna & hak akses.' },
    ],
    next: ['/pengguna', '/maintenance'],
  },
  '/kebersihan': {
    title: 'Data petugas kebersihan',
    purpose: 'Menambah, mengubah, menonaktifkan, dan menghapus data petugas kebersihan.',
    steps: [
      { text: 'Klik [Tambah petugas kebersihan], isi nama, email untuk login, dan password awal. Nomor HP, ID karyawan, dan atasan boleh menyusul.' },
      { text: 'Berikan email dan password awal itu langsung ke petugasnya. Di aplikasi HP ia langsung masuk ke menu Patroli kebersihan.' },
      { text: 'Klik [Edit] untuk mengubah datanya, atau [Nonaktifkan] bila petugas berhenti bekerja.' },
    ],
    tips: [
      { text: 'Lokasi dan checklist kebersihan diatur di menu Lokasi patroli dengan kategori Kebersihan.' },
      { text: 'Petugas yang dinonaktifkan tapi masih ditunjuk di [Jadwal patroli] perlu diganti petugasnya di sana.' },
    ],
    next: ['/patroli?tab=titik', '/patroli'],
  },
  '/check-in': {
    title: 'Check-in',
    purpose: 'Memproses penyewa yang datang dan menyerahkan kunci.',
    steps: [
      { text: 'Daftar awal berisi booking yang belum check-in. Persempit dengan [Jadwal check-in] bila perlu.' },
      { text: 'Klik [Proses] pada booking penyewa yang datang.' },
      { text: 'Cocokkan identitas asli dengan data penyewa. Unggah fotonya bila belum ada.' },
      { text: 'Isi [Jumlah kunci] dan [Nomor kartu akses]. Kartunya otomatis masuk daftar Kartu akses; pisahkan dengan koma bila lebih dari satu.' },
      { text: 'Catat kondisi barang di unit sebagai pembanding saat check-out.' },
      { text: 'Centang [Identitas sudah diverifikasi], lalu klik [Selesaikan check-in].' },
      { text: 'Setelah selesai, klik [Undang ke aplikasi], isi email penyewa, lalu [Cetak kode]. Penyewa memasukkan kode itu di aplikasi MKASIR Living dan membuat kata sandi sendiri.', need: ['resident.manage'] },
    ],
    tips: [
      { text: 'Check-in ditolak bila tanggal sewa belum mulai, syarat pembayaran belum terpenuhi, unit belum siap huni, atau unit masih ditempati.' },
      { text: 'Bila perusahaan mewajibkan kontrak, kontrak harus ditandatangani lebih dulu.' },
      { text: 'Tamu datang lebih awal, kontrak atau pembayaran belum lengkap, atau unit belum ditandai siap? SPV/admin bisa meneruskan check-in dengan [Alasan pengecualian]; alasannya tercatat di audit log.', need: ['checkin.override'] },
      { text: 'Unit masih Sedang dibersihkan? Ubah ke Siap huni di menu Status unit setelah dicek.', need: ['unit.status.update'] },
    ],
    next: ['/unit', '/pembayaran', '/check-out'],
  },
  '/check-out': {
    title: 'Check-out',
    purpose: 'Memeriksa unit, menghitung denda, dan menyelesaikan deposit saat penyewa keluar.',
    steps: [
      { text: 'Klik [Proses] pada booking penyewa yang akan keluar.' },
      { text: 'Periksa unit bersama penyewa. Catat barang yang rusak atau hilang beserta biayanya.' },
      { text: 'Isi keterlambatan dan [Biaya cleaning] bila ada, lalu centang kunci dan kartu yang dikembalikan.' },
      { text: 'Pilih [Status unit] berikutnya: Sedang dibersihkan, atau Sedang diperbaiki bila ada kerusakan.' },
      { text: 'Klik [Hitung settlement] dan jelaskan hasilnya ke penyewa.' },
      { text: 'Klik [Selesaikan check-out].' },
    ],
    tips: [
      { text: 'Tombol selesai terkunci selama [Tagihan belum dibayar] belum nol. Catat pelunasannya dulu.' },
      { text: 'Denda dipotong dari deposit. Bila deposit kurang, sisanya menjadi invoice denda.' },
      { text: 'Sisa deposit diajukan untuk dikembalikan dan menunggu persetujuan di menu Deposit & denda.' },
      { text: 'Memilih Maintenance otomatis membuat tiket perbaikan untuk unit itu.' },
      { text: 'Hitungan hilang bila isian diubah. Klik hitung lagi.' },
    ],
    next: ['/pembayaran', '/deposit', '/unit', '/maintenance'],
  },
  '/tamu': {
    title: 'Buku tamu',
    purpose: 'Mencatat tamu yang berkunjung ke unit penyewa dan kapan keluar. Bukan untuk orang yang mau menyewa; itu lewat menu Buat booking.',
    steps: [
      { text: 'Pilih [Unit] tujuan, lalu isi nama tamu dan keperluannya.' },
      { text: 'Isi [Nomor kendaraan], [No. HP], dan identitas bila perlu. Dari nomor identitas hanya 4 digit terakhir yang disimpan.' },
      { text: 'Klik [Catat kedatangan]. Jam masuk tercatat otomatis dan tamu mendapat kode kartu tamu 6 huruf.' },
      { text: 'Klik [Cetak kartu] untuk mencetak kartu tamu ber-QR di printer thermal, lalu berikan ke tamu.' },
      { text: 'Saat tamu pulang, pindai kartunya di [Pos jaga], atau klik [Catat keluar] di daftar kunjungan.' },
    ],
    statuses: [
      { label: 'Masih di dalam', color: '--grn', meaning: 'Tamu belum dicatat keluar.' },
      { label: 'Sudah keluar', color: '--gry', meaning: 'Kunjungan selesai.' },
    ],
    tips: [
      { text: 'Sebelum ganti shift, saring status [Masih di dalam] untuk melihat tamu yang belum dicatat keluar.' },
      { text: 'Kedatangan dan kepergian tamu otomatis masuk ke log keluar-masuk di Pos jaga.' },
    ],
    next: ['/pos-jaga', '/komplain', '/paket', '/serah-terima'],
  },
  '/komplain': {
    title: 'Komplain & helpdesk',
    purpose: 'Mencatat keluhan penghuni atau tamu dan menanganinya sebelum batas waktunya, sampai pelapor puas.',
    steps: [
      { text: 'Pilih [Unit]. Nama pelapor terisi otomatis dari penghuni unit; isi sendiri bila pelapor orang lain atau keluhan di area umum.' },
      { text: 'Pilih kategori, prioritas, dan dari mana keluhan diterima, lalu klik [Simpan komplain]. Target respons dan selesai dihitung otomatis dari prioritas.' },
      { text: 'Klik [Tindak lanjut] pada komplain. Di sana: [Saya tangani], [Tugaskan] ke petugas lain, [Tambah catatan], dan unggah foto.' },
      { text: 'Butuh perbaikan teknisi? Klik [Jadikan tiket maintenance]. Saat teknisi selesai, riwayat komplain mencatatnya dan penanggung jawab diberi notifikasi.', need: ['maintenance.create'] },
      { text: 'Setelah beres dan dikonfirmasi ke pelapor, klik [Selesaikan], lalu [Catat kepuasan] 1–5 bintang.' },
      { text: 'Pelapor belum puas? Klik [Buka ulang] dengan alasannya; target selesai dihitung ulang.' },
    ],
    statuses: [
      { label: 'Baru', color: '--red', meaning: 'Belum ada yang menangani.' },
      { label: 'Ditangani', color: '--blu', meaning: 'Sedang ditindaklanjuti petugas atau teknisi.' },
      { label: 'Selesai', color: '--grn', meaning: 'Sudah ditangani dan dicatat penyelesaiannya.' },
      { label: 'Lewat batas waktu', color: '--red', meaning: 'Melewati target respons atau target selesai.' },
      { label: 'Eskalasi', color: '--red', meaning: 'Sistem sudah memberi tahu SPV dan admin karena lewat target.' },
    ],
    tips: [
      { text: 'Komplain prioritas Mendesak langsung diberitahukan ke SPV dan admin saat dicatat.' },
      { text: 'Pakai tombol [Lewat batas waktu] dan [Tugas saya] di atas daftar untuk menyaring cepat.' },
      { text: 'Target waktu per prioritas diatur di Pengaturan.', need: ['settings.manage'] },
    ],
    next: ['/maintenance', '/serah-terima', '/komplain?tab=laporan'],
  },
  '/pengumuman': {
    title: 'Pengumuman',
    purpose: 'Mengirim kabar ke aplikasi Penghuni: gangguan, maintenance, kegiatan, atau keadaan darurat.',
    steps: [
      { text: 'Klik [Buat pengumuman], pilih jenis dan penerima: semua penghuni, satu properti, atau tower tertentu.' },
      { text: 'Terbitkan sekarang, atau isi [Terbit pada] untuk menjadwalkannya. Penghuni yang dituju mendapat notifikasi sekali.' },
      { text: 'Untuk keadaan darurat, klik [Akhiri] setelah aman. Tanda darurat di beranda penghuni hilang.' },
    ],
    statuses: [
      { label: 'Terjadwal', color: '--blu', meaning: 'Belum terbit, penghuni belum melihatnya.' },
      { label: 'Tayang', color: '--grn', meaning: 'Terlihat di aplikasi Penghuni.' },
      { label: 'Berakhir', color: '--gry', meaning: 'Lewat waktu berakhir, masih bisa dibaca di daftar.' },
      { label: 'Ditarik', color: '--red', meaning: 'Dihapus dari aplikasi.' },
    ],
    tips: [{ text: 'Salah tulis? [Tarik] pengumumannya lalu buat yang baru. Notifikasi yang sudah terkirim tidak bisa ditarik.' }],
    next: ['/komplain', '/penghuni'],
  },
  '/paket': {
    title: 'Paket titipan',
    purpose: 'Mencatat titipan kurir untuk penghuni dan siapa yang mengambilnya.',
    steps: [
      { text: 'Pilih [Unit tujuan]. Nama penerima terisi otomatis dari penghuni unit; isi sendiri bila berbeda.' },
      { text: 'Isi kurir, nomor resi, isi barang, dan tempat penyimpanan, lalu klik [Simpan paket].' },
      { text: 'Saat diambil, klik [Serahkan] dan tulis nama orang yang mengambil.' },
      { text: 'Salah alamat atau penerima tidak dikenal? Klik [Kembalikan] dan tulis alasannya.' },
    ],
    statuses: [
      { label: 'Menunggu diambil', color: '--amb', meaning: 'Paket masih di meja resepsionis.' },
      { label: 'Sudah diambil', color: '--grn', meaning: 'Sudah diserahkan ke penerima.' },
      { label: 'Dikembalikan', color: '--gry', meaning: 'Dikembalikan ke kurir atau pengirim.' },
    ],
    tips: [
      { text: 'Cocokkan identitas pengambil bila diwakilkan, dan catat di kolom Catatan.' },
      { text: 'Penghuni diingatkan lewat aplikasi di hari ke-2 dan ke-5. Di hari ke-7 dan ke-14 petugas diminta menghubungi penerimanya atau mengembalikan paketnya.' },
    ],
    next: ['/serah-terima'],
  },
  '/serah-terima': {
    title: 'Serah terima shift',
    purpose: 'Menutup shift dengan ringkasan kerja dan kas tunai, lalu diterima petugas berikutnya.',
    steps: [
      { text: 'Periksa [Mulai shift]. Otomatis dari serah terima Anda sebelumnya; ubah bila tidak sesuai.' },
      { text: 'Lihat ringkasan: apa yang Anda kerjakan, uang yang Anda terima per metode (sewa dan iuran), pengeluaran tunai, dan pekerjaan yang masih terbuka.' },
      { text: 'Hitung uang tunai di laci, isi [Kas tunai dihitung]. Selisih dengan kas seharusnya langsung terlihat.' },
      { text: 'Tulis catatan untuk shift berikutnya, lalu klik [Kirim serah terima].' },
      { text: 'Petugas berikutnya membuka riwayat, klik [Terima], dan bisa menambah catatan.' },
    ],
    tips: [
      { text: 'Kas seharusnya = pembayaran tunai yang Anda catat dikurangi pengembalian deposit tunai yang Anda bayarkan selama shift.' },
      { text: 'Serah terima tidak bisa diterima oleh pembuatnya sendiri.' },
    ],
    next: ['/komplain', '/paket', '/tamu'],
  },
  '/aktivitas': {
    title: 'Riwayat aktivitas',
    purpose: 'Melihat jejak kerja petugas: siapa melakukan apa dan kapan.',
    steps: [
      { text: 'Pilih [Petugas] untuk melihat aktivitas satu orang.' },
      { text: 'Saring jenis data (booking, pembayaran, komplain, dan lainnya) dan periode.' },
      { text: 'Klik Booking di kolom Data untuk membuka booking yang bersangkutan.' },
    ],
    tips: [{ text: 'Log dicatat otomatis oleh sistem dan tidak bisa diubah atau dihapus siapa pun.' }],
    next: ['/pengguna', '/serah-terima'],
  },
  '/maintenance': {
    title: 'Perbaikan',
    purpose: 'Mencatat perbaikan unit dan area bersama, serta perawatan berkala yang membuat tiket otomatis.',
    steps: [
      { text: 'Tab [Daftar perbaikan]: pilih unit, aset terdaftar, atau area bersama, isi kategori dan masalahnya, lalu klik [Buat tiket].', need: ['maintenance.create'] },
      { text: 'Klik [Detail] pada tiket untuk menugaskan teknisi, mengubah status, mencentang checklist, mencatat biaya, dan mengunggah foto sebelum/sesudah.' },
      { text: 'Teknisi yang menolak tiket wajib menulis alasan, lalu tiketnya kembali ke Baru. Tiket yang belum dimulai bisa dipindah lewat [Alihkan].', need: ['maintenance.manage'] },
      { text: 'Pekerjaan selesai diperiksa dulu: klik [Verifikasi], atau [Kembalikan ke teknisi] dengan alasan.', need: ['maintenance.manage'] },
      { text: 'Tab [Jadwal perawatan rutin]: klik [Tambah jadwal], isi pekerjaan, unit atau aset, frekuensi (mis. tiap 3 bulan), jatuh tempo pertama, dan checklist.', need: ['maintenance.manage'] },
      { text: 'Saat jatuh tempo (atau H-lead time), sistem membuat tiket untuk setiap unit dan memberi tahu teknisi. Jadwal maju otomatis ke periode berikutnya.' },
      { text: 'Tiket dengan checklist hanya bisa ditandai Selesai dikerjakan setelah semua item dicentang.' },
    ],
    statuses: explain(TICKET_STATUS, TICKET_COLORS, {
      OPEN: 'Belum ada teknisi.', ASSIGNED: 'Sudah ada teknisi, belum mulai.', IN_PROGRESS: 'Sedang dikerjakan.', WAITING_PARTS: 'Menunggu suku cadang.',
      COMPLETED: 'Selesai dikerjakan, menunggu diperiksa.', VERIFIED: 'Hasil sudah diperiksa.', CLOSED: 'Tiket ditutup.',
    }),
    tips: [
      { text: 'Tombol [Perawatan rutin] / [Perbaikan] di atas daftar menyaring sumber tiket.' },
      { text: '[Buat tiket sekarang] di jadwal menerbitkan tiket jatuh tempo berikutnya lebih awal.', need: ['maintenance.manage'] },
      { text: 'Membuat tiket tidak mengubah status unit. Kalau unitnya tidak bisa dihuni, ubah ke Sedang diperbaiki di menu Status unit. Setelah semua tiketnya diverifikasi, unit otomatis pindah ke Sedang dibersihkan.', need: ['unit.status.update'] },
    ],
    next: ['/unit', '/komplain', '/maintenance?tab=laporan'],
  },

  '/spare-part': {
    title: 'Gudang',
    purpose: 'Menyetujui permintaan barang dari teknisi dan menjaga stok beserta nilainya.',
    steps: [
      { text: 'Daftarkan barang di tab [Stok] lewat [Tambah barang], lengkap dengan stok sekarang dan batas minimalnya.' },
      { text: 'Permintaan dari aplikasi Teknisi masuk ke tab [Permintaan teknisi]. Klik [Periksa], ubah jumlah kalau perlu, lalu [Setujui] atau [Tolak].' },
      { text: 'Saat teknisi mengambil barang, klik [Serahkan] lalu [Barang sudah diserahkan]. Stok berkurang di langkah ini.' },
      { text: 'Setelah selesai, teknisi mencatat yang dipakai. Sisanya kembali ke stok otomatis.' },
    ],
    tips: [
      { text: 'Jumlah fisik berbeda dengan catatan? Pakai [Ubah stok], pilih Koreksi hitung fisik, dan tulis alasannya.' },
      { text: 'Barang yang dibeli lewat PO masuk stok otomatis saat barang datang dicatat; tidak perlu dimasukkan lagi di sini.' },
      { text: 'Barang dipakai tanpa permintaan teknisi? Pakai [Ubah stok], pilih Dipakai di unit / area.' },
    ],
    next: ['/pembelian', '/maintenance', '/aset'],
  },
  '/aset': {
    title: 'Aset gedung',
    purpose: 'Mendata semua barang dan peralatan gedung: lokasi, kondisi, nilai, garansi, dan riwayat perbaikannya.',
    steps: [
      { text: 'Klik [Tambah aset], isi nama, kategori, lokasi, dan data pembeliannya. Nomor aset dan QR dibuat otomatis.', need: ['asset.manage'] },
      { text: 'Klik [Cetak label halaman ini], lalu tempel label QR di setiap aset.' },
      { text: 'Klik [Pindai label] (atau pindai dengan kamera HP) untuk langsung membuka detail aset.' },
      { text: 'Di detail aset, klik [Cek kondisi]. Kondisi kurang atau rusak bisa langsung dibuatkan tiket maintenance.', need: ['asset.check'] },
      { text: 'Pakai [Pindah lokasi] saat aset dipindahkan dan [Hapuskan] saat dijual, dibuang, hilang, atau dihibahkan. Uang penjualan dan laba ruginya dijurnal otomatis.', need: ['asset.manage'] },
      { text: 'Tab [Hasil pemeriksaan] berisi laporan dari aplikasi Teknisi. Buka temuan, lalu klik [Buat tiket perbaikan]. Pertanyaannya diubah lewat [Atur pertanyaan].' },
      { text: 'Di tab [Hitung fisik aset], klik [Mulai hitung fisik], pindai label setiap aset, lalu [Tutup hitung fisik]. Aset yang tidak dipindai tercatat tidak ditemukan.', need: ['asset.check'] },
    ],
    statuses: [
      { label: 'Baik', color: '--grn', meaning: 'Berfungsi normal.' },
      { label: 'Cukup', color: '--blu', meaning: 'Berfungsi, mulai aus.' },
      { label: 'Kurang', color: '--amb', meaning: 'Berfungsi tetapi perlu perbaikan.' },
      { label: 'Rusak', color: '--red', meaning: 'Tidak berfungsi.' },
    ],
    tips: [
      { text: 'Aset yang dibeli lewat PO, kasbon, pengeluaran, atau proyek sudah punya kartu otomatis; tidak perlu ditambahkan lagi di sini.' },
      { text: 'Isi standar unit diatur di tab [Isi unit]. Daftarnya langsung muncul saat pemeriksaan check-in dan check-out.', need: ['unit.manage'] },
      { text: 'Nilai buku turun rata tiap bulan dari harga beli ke nilai sisa selama masa manfaat. Kosongkan masa manfaat bila tidak ingin disusutkan.' },
      { text: 'Pilih Aset terdaftar saat membuat tiket atau jadwal perawatan rutin, supaya riwayat dan biayanya masuk ke aset itu.' },
      { text: 'Sistem mengingatkan garansi yang akan habis dalam 30 hari.' },
    ],
    next: ['/maintenance', '/aset?tab=laporan'],
  },

  '/fasilitas': {
    title: 'Pesan fasilitas',
    purpose: 'Memesan kolam renang, gym, meeting room, ballroom, lapangan, dan fasilitas lain untuk penghuni atau tamu.',
    steps: [
      { text: 'Di [Jadwal harian], pilih tanggal lalu klik jam kosong pada fasilitas, atau klik [Pesan].' },
      { text: 'Pilih jam mulai dan selesai, unit penghuni (nama terisi otomatis dari penghuni), dan jumlah orang, lalu simpan.' },
      { text: 'Fasilitas yang perlu persetujuan masuk status Menunggu; SPV/admin mendapat notifikasi dan menyetujui dari [Detail].' },
      { text: 'Fasilitas berbayar: setelah terkonfirmasi, klik [Catat pembayaran]. Kwitansi bernomor otomatis.' },
      { text: 'Saat orangnya datang, buka [Keluar masuk] lalu klik [Masuk] dan isi jumlahnya (paling cepat 15 menit sebelum jamnya). Klik [Keluar] saat mereka selesai.', need: ['facility.book'] },
      { text: 'Admin mengatur jam buka, slot, kapasitas, tarif, dan penutupan sementara di tab [Daftar fasilitas].' },
    ],
    statuses: [
      { label: 'Menunggu persetujuan', color: '--amb', meaning: 'Belum disetujui; batal otomatis bila belum disetujui saat waktunya tiba.' },
      { label: 'Terkonfirmasi', color: '--blu', meaning: 'Slot sudah dipegang.' },
      { label: 'Selesai', color: '--grn', meaning: 'Waktu pemakaian sudah lewat.' },
      { label: 'Dibatalkan / Ditolak', color: '--gry', meaning: 'Slot kembali kosong.' },
    ],
    tips: [
      { text: 'Fasilitas eksklusif (meeting room, ballroom) hanya satu pemesan per waktu; fasilitas bersama (kolam, gym) dibatasi total orang.' },
      { text: 'Jam habis tapi masih ada yang di dalam: petugas dan pemesannya mendapat notifikasi, dan barisnya bertanda merah [Lewat] di [Keluar masuk].' },
      { text: 'Membatalkan reservasi yang sudah dibayar: uang bisa hangus, atau dikembalikan oleh SPV/admin.' },
    ],
    next: ['/pembayaran?tab=pendapatan'],
  },
  '/pos-jaga': {
    title: 'Pos jaga',
    purpose: 'Mencatat keluar-masuk orang dan kendaraan, memeriksa kartu tamu, dan mengirim tanda darurat.',
    steps: [
      { text: 'Di [Catat keluar / masuk], pilih arah dan siapa (penghuni, kontraktor, kurir, staf, kendaraan), isi nama atau plat nomor, lalu klik [Catat].' },
      { text: 'Tamu dicatat lewat Buku tamu agar mendapat kartu. Saat tamu keluar, pindai QR kartunya atau ketik kodenya di [Kartu tamu], lalu klik [Catat keluar].' },
      { text: '[Masih di dalam] menunjukkan tamu yang belum keluar dan kendaraan yang catatan terakhirnya masuk (30 hari terakhir). Klik [Keluar] untuk mencatat kendaraan keluar.' },
      { text: 'Ada kebakaran, darurat medis, atau kejadian serius? Klik [Darurat]: semua petugas keamanan, SPV, dan admin langsung mendapat notifikasi.', need: ['incident.report'] },
    ],
    tips: [
      { text: '[Pindai kamera] memakai kamera HP (Chrome di Android). Scanner QR USB juga bisa: arahkan ke kolom kode, hasilnya langsung terketik.' },
      { text: 'Plat nomor disimpan dengan huruf besar dan spasi seragam, jadi pencarian "b1234" tetap menemukan "B 1234 XY".' },
    ],
    next: ['/tamu', '/kejadian', '/patroli', '/serah-terima'],
  },
  '/kejadian': {
    title: 'Kejadian & darurat',
    purpose: 'Mencatat kejadian keamanan (pencurian, keributan, kebakaran, kecelakaan, dan lainnya) beserta tindak lanjut sampai selesai.',
    steps: [
      { text: 'Klik [Lapor kejadian], pilih jenis dan tingkat, isi lokasi, waktu, dan apa yang terjadi, lalu simpan.' },
      { text: 'Untuk keadaan darurat klik [Darurat]: cukup isi jenis, lokasi, dan uraian singkat.' },
      { text: 'Buka [Detail] untuk menambah foto atau dokumen kejadian.' },
      { text: 'Buka tab [Laporan] untuk rekap kejadian per periode: jenis, tingkat, lokasi, dan penyelesaiannya.', need: ['report.operational'] },
      { text: 'Kepala keamanan, SPV, atau admin mencatat [Tambah tindak lanjut] lalu [Tutup kejadian] dengan penyelesaiannya.', need: ['security.manage'] },
    ],
    statuses: [
      { label: 'Baru', color: '--red', meaning: 'Belum ada tindak lanjut.' },
      { label: 'Ditangani', color: '--amb', meaning: 'Sudah ada tindak lanjut, belum selesai.' },
      { label: 'Selesai', color: '--grn', meaning: 'Ditutup dengan penyelesaian; lampiran tidak bisa diubah lagi.' },
    ],
    tips: [
      { text: 'Kejadian darurat atau Kritis langsung diberitahukan ke semua petugas keamanan, SPV, dan admin; tingkat Tinggi ke kepala keamanan, SPV, dan admin.' },
      { text: 'Temuan patroli bisa langsung dijadikan laporan kejadian saat memindai lokasi.' },
    ],
    next: ['/pos-jaga', '/patroli', '/kejadian?tab=laporan'],
  },
  '/patroli': {
    title: 'Patroli & CCTV',
    purpose: 'Memastikan ronde patroli benar-benar melewati semua lokasi, dan memeriksa kondisi kamera CCTV.',
    steps: [
      { text: 'Di tab [Kategori aktivitas], atur kategori seperti Keamanan dan Kebersihan: checklist bawaannya dan role yang menjalankannya. Tambah kategori baru bila perlu, mis. Taman atau Kolam renang.', need: ['security.manage'] },
      { text: 'Admin/SPV menambah lokasi patroli di tab [Lokasi patroli]: pilih kategorinya, dan checklist bawaan kategori itu langsung terisi. Ubah checklist-nya bila lokasi ini perlu dicek berbeda. Lalu klik [Cetak semua QR] dan tempel QR di setiap lokasi.', need: ['security.manage'] },
      { text: 'Di [Lokasi patroli], klik [Atur lokasi] untuk menyimpan koordinat dan radius lokasi. Petugas yang memindai dari luar radius akan ditandai dan atasannya diberi tahu.', need: ['security.manage'] },
      { text: 'Di tab [Jadwal patroli], klik [Tambah jadwal]: pilih kategori aktivitas, isi jam patroli, hari, toleransi, dan petugasnya. Jam yang lewat batas tanpa ronde tercatat terlewat.', need: ['security.manage'] },
      { text: 'Petugas memilih properti dan kategori aktivitas, lalu klik [Mulai patroli]. Petugas hanya melihat kategori aktivitas untuk role-nya.', need: ['security.patrol'] },
      { text: 'Di setiap lokasi, pindai QR (atau ketik kodenya), centang checklist lokasi itu, lalu klik [Catat lokasi]. Item yang tidak dicentang berarti ada masalah dan wajib diberi catatan.', need: ['security.patrol'] },
      { text: 'Setelah semua lokasi, klik [Selesaikan ronde]. Lokasi yang terlewat wajib dijelaskan di catatan.', need: ['security.patrol'] },
      { text: 'Buka [Detail] ronde untuk melihat foto temuan. Temuan yang belum dilaporkan bisa dijadikan kejadian dengan [Buat laporan kejadian].', need: ['security.manage'] },
      { text: 'Di tab [Cek CCTV], klik [Cek] pada kamera dan catat kondisinya.' },
      { text: 'Buka tab [Laporan] untuk melihat lokasi mana yang aman, bermasalah, atau terlewat.', need: ['report.operational'] },
    ],
    tips: [
      { text: 'Ronde memenuhi jadwal bila dimulai antara 15 menit sebelum jamnya sampai batas toleransi.' },
      { text: 'Satu petugas hanya bisa menjalankan satu ronde pada satu waktu.' },
      { text: 'Kamera yang dicatat mati atau rusak otomatis dibuatkan tiket maintenance berprioritas tinggi, sekali selama tiketnya masih terbuka.' },
    ],
    next: ['/kejadian', '/maintenance', '/patroli?tab=laporan'],
  },
  '/patroli/scan': {
    title: 'Mulai patroli',
    purpose: 'Mode patroli untuk HP petugas (satpam, kebersihan, dan lainnya): pindai QR di setiap lokasi, centang checklist-nya, dan selesaikan ronde.',
    steps: [
      { text: 'Datangi lokasi pertama, klik [Pindai QR lokasi], dan arahkan kamera ke QR yang tertempel. Bisa juga memakai aplikasi kamera HP biasa: tautan di QR langsung membuka halaman ini.' },
      { text: 'Centang setiap item yang sudah dicek dan beres. Item yang tidak dicentang berarti ada masalah: wajib diberi catatan, bisa ditambah [Foto temuan], dan bisa langsung dibuatkan laporan kejadian.' },
      { text: 'Klik [Mulai ronde & catat lokasi] di lokasi pertama; lokasi berikutnya cukup [Catat lokasi].' },
      { text: 'Setelah semua lokasi, klik [Selesaikan ronde]. Lokasi yang terlewat wajib diberi alasan.' },
    ],
    tips: [
      { text: 'Izinkan akses kamera dan lokasi saat diminta browser. Lokasi GPS ikut tercatat sebagai bukti petugas berada di lokasi.' },
      { text: 'Bila muncul peringatan posisi jauh dari lokasi, lokasinya tetap tercatat tetapi atasan diberi tahu. Pindai sambil berdiri di lokasinya.' },
      { text: 'Kamera di dalam aplikasi butuh alamat HTTPS. Bila tidak bisa dibuka, pindai QR dengan aplikasi kamera HP, atau ketik kode di bawah QR.' },
      { text: 'Tambahkan halaman ini ke layar utama HP (menu browser › Tambahkan ke Layar Utama) supaya terbuka seperti aplikasi.' },
    ],
    next: ['/patroli', '/kejadian'],
  },
  '/parkir': {
    title: 'Parkir',
    purpose: 'Mencatat kendaraan masuk-keluar dengan tiket ber-QR, menagih biaya parkir otomatis, dan mengelola kendaraan serta langganan bulanan penghuni.',
    steps: [
      { text: 'Kendaraan masuk: di tab [Gerbang parkir] pilih [Mobil] atau [Motor], ketik plat, lalu klik [Catat masuk & cetak tiket]. Tiket ber-QR tercetak di printer thermal.', need: ['parking.operate'] },
      { text: 'Kendaraan penghuni yang langganannya masih berlaku otomatis tercatat sebagai member: gratis dan tidak perlu tiket. Member membayar langganannya ke resepsionis, bukan di gerbang.', need: ['parking.operate'] },
      { text: 'Kendaraan keluar: pindai QR tiket atau ketik kode/plat, cek lama parkir dan biayanya, pilih metode bayar, lalu klik [Terima … & catat keluar]. Struk tercetak otomatis.', need: ['parking.operate'] },
      { text: 'Tiket hilang: cari dengan plat, centang [Tiket hilang]; denda ditambahkan ke biaya.', need: ['parking.operate'] },
      { text: 'Daftarkan kendaraan penghuni beserta nomor stikernya di tab [Kendaraan penghuni], lalu klik [Langganan] untuk mengaktifkan langganan bulanan.', need: ['parking.member'] },
      { text: 'Perpanjang atau akhiri langganan di tab [Langganan bulanan]. Petugas dan penghuninya dikabari 7 hari sebelum habis, sehari sebelumnya, dan saat sudah lewat.', need: ['parking.member'] },
      { text: 'Atur area, kapasitas, dan tarif di tab [Area & tarif].', need: ['parking.manage'] },
    ],
    tips: [
      { text: 'Tarif: jam pertama + tiap jam berikutnya (dibulatkan ke atas), maksimal per 24 jam; parkir di bawah masa bebas gratis.' },
      { text: 'Plat ditulis apa saja ("b1234xyz", "B-1234-XYZ") tetap dianggap plat yang sama "B 1234 XYZ".' },
      { text: 'Masuk dan keluar parkir otomatis tercatat di log Pos jaga. Uang parkir masuk ke arus kas dan kas serah terima shift petugas.' },
    ],
    next: ['/pos-jaga', '/serah-terima', '/parkir?tab=laporan'],
  },
  '/barang-temuan': {
    title: 'Barang hilang & temuan',
    purpose: 'Mencatat barang yang ditemukan di gedung dan laporan kehilangan dari penghuni atau tamu, sampai barang kembali ke pemiliknya.',
    steps: [
      { text: 'Pilih [Barang temuan] atau [Laporan kehilangan], isi kategori, ciri-ciri, lokasi, dan waktu, lalu simpan.' },
      { text: 'Barang temuan: catat tempat penyimpanannya dan tambahkan foto di [Detail].' },
      { text: 'Saat pemilik datang, buka [Detail], pilih [Diserahkan ke pemilik], isi nama penerima dan bukti kepemilikan yang dicek.' },
    ],
    statuses: [
      { label: 'Terbuka', color: '--amb', meaning: 'Barang masih disimpan, atau laporan kehilangan belum selesai.' },
      { label: 'Dikembalikan', color: '--grn', meaning: 'Barang sudah diterima pemiliknya.' },
      { label: 'Dimusnahkan / disumbangkan', color: '--gry', meaning: 'Tidak diambil dalam batas waktu yang ditetapkan pengelola.' },
      { label: 'Ditutup', color: '--gry', meaning: 'Laporan selesai tanpa penyerahan.' },
    ],
    tips: [{ text: 'Daftar menandai barang temuan yang punya laporan kehilangan terbuka dengan kategori sama (dan sebaliknya) supaya mudah dicocokkan.' }],
    next: ['/pos-jaga', '/kejadian'],
  },
  '/pemilik': {
    title: 'Pemilik unit',
    purpose: 'Data pemilik unit dan riwayat kepemilikannya. Pemilik adalah pihak yang menerima tagihan iuran gedung.',
    steps: [
      { text: 'Di tab Pemilik, isi nama dan telepon pemilik, lalu klik [Simpan pemilik].' },
      { text: 'Buka tab [Kepemilikan per unit], pilih properti, lalu klik [Catat pemilik] di baris unit.' },
      { text: 'Unit dijual? Klik [Ganti pemilik] dan isi tanggal mulai. Kepemilikan lama otomatis berakhir sehari sebelumnya.' },
      { text: 'Klik [Detail] pada pemilik untuk melihat riwayat unit, tagihan iuran, dan mengunggah bukti kepemilikan (AJB/SHM).' },
    ],
    tips: [
      { text: 'Unit tanpa pemilik dianggap milik pengelola dan tidak ditagih iuran.' },
      { text: 'Unit milik perusahaan sendiri? Centang [Ini perusahaan sendiri] di data pemiliknya. Iurannya langsung jadi beban operator.' },
      { text: 'Pemilik yang masih memiliki unit tidak bisa dinonaktifkan; akhiri dulu kepemilikannya.' },
    ],
    next: ['/iuran'],
  },
  '/iuran': {
    title: 'Iuran gedung',
    purpose: 'Menagih IPL, service charge, sinking fund, listrik, dan air ke pemilik unit setiap bulan.',
    steps: [
      { text: 'Atur tarif sekali di tab [Tarif]: iuran per m² atau per unit; listrik/air per kWh/m³ plus abonemen.' },
      { text: 'Tiap bulan, catat angka meteran di tab [Catat meteran]. Angka awal terisi dari angka akhir bulan lalu.' },
      { text: 'Di tab [Tagihan iuran], klik [Terbitkan tagihan bulanan], pilih properti dan periode, periksa rinciannya, lalu terbitkan.' },
      { text: 'Saat pemilik membayar, klik [Bayar / detail] dan catat pembayarannya. Kwitansi bernomor otomatis.' },
      { text: 'Pemilik yang memakai aplikasi bisa mengirim bukti transfer. Cek di tab [Cek bukti transfer], lalu catat pembayarannya atau tolak dengan alasan.' },
      { text: 'Biaya lain ke pemilik (mis. perbaikan yang dibebankan) lewat [Tagihan manual].' },
    ],
    statuses: [
      { label: 'Belum dibayar', color: '--amb', meaning: 'Tagihan terbit, belum ada pembayaran.' },
      { label: 'Dibayar sebagian', color: '--blu', meaning: 'Sudah dicicil, masih ada sisa.' },
      { label: 'Lewat jatuh tempo', color: '--red', meaning: 'Belum lunas setelah jatuh tempo; denda ditambahkan sekali bila diatur di Pengaturan.' },
      { label: 'Lunas', color: '--grn', meaning: 'Sudah dibayar penuh.' },
    ],
    tips: [
      { text: 'Tagihan tiap unit hanya terbit sekali per periode; menerbitkan ulang hanya menagih unit yang belum.' },
      { text: 'Salah tarif atau meteran? Batalkan tagihannya (selama belum ada pembayaran), perbaiki, lalu terbitkan lagi.' },
    ],
    next: ['/pemilik', '/pengeluaran'],
  },
  '/pembelian': {
    title: 'Pembelian',
    purpose: 'Belanja lewat vendor dengan persetujuan, dari permintaan barang sampai tagihannya lunas.',
    steps: [
      { text: 'Pertama kali: daftarkan pemasok di tab [Vendor] dan atur [Batas persetujuan].', need: ['vendor.manage', 'settings.manage'] },
      { text: 'Butuh barang? Buka tab [Permintaan], klik [Ajukan permintaan], dan tulis alasannya.', need: ['purchase.request'] },
      { text: 'Permintaan yang disetujui dijadikan PO lewat [Buat PO]. PO di atas batas menunggu disetujui orang lain.', need: ['purchase.order'] },
      { text: 'Barang datang? Buka PO-nya, klik [Barang datang], isi jumlah yang benar-benar diterima, dan lampirkan foto.', need: ['purchase.receive'] },
      { text: 'Tagihan vendor dicatat dari PO lewat [Catat tagihan]. Jasa dan utilitas tanpa PO dicatat di tab [Tagihan vendor].', need: ['bill.manage'] },
      { text: 'Di tab [Tagihan vendor], centang tagihan dari vendor yang sama lalu klik [Bayar].', need: ['bill.pay'] },
    ],
    tips: [
      { text: 'Barang cacat? Buka PO-nya dan klik [Retur] pada penerimaannya. Yang sudah ditagih menjadi nota kredit, centang bersama tagihan lain saat membayar.' },
      { text: 'Harga PO ditulis termasuk PPN, sesuai uang yang dibayar.' },
      { text: 'Tagihan yang lebih mahal dari PO melewati toleransi harus disetujui dulu sebelum bisa dibayar.' },
      { text: 'Salah catat dibatalkan dari belakang: pembayaran dulu, lalu tagihan, lalu penerimaan barang.' },
    ],
    next: ['/spare-part', '/kasbon', '/aset'],
  },
  '/proyek': {
    title: 'Proyek & renovasi',
    purpose: 'Mengatur renovasi dan perbaikan besar, dari anggaran sampai menjadi aset.',
    steps: [
      { text: 'Klik [Buat proyek], isi lokasi, jadwal, dan rincian anggarannya, lalu klik [Ajukan persetujuan].', need: ['project.manage'] },
      { text: 'Orang lain membuka proyeknya dan klik [Setujui]. Unit yang ditutup selama pengerjaan langsung tidak bisa dipesan.', need: ['project.approve'] },
      { text: 'Klik [Mulai dikerjakan]. Catat perkembangan lewat [Catat progres] dan lampirkan fotonya.', need: ['project.manage'] },
      { text: 'Semua belanja memilih proyek ini: di baris PO, tagihan vendor, nota kasbon, pengeluaran, atau barang keluar gudang.' },
      { text: 'Biaya hampir melewati anggaran? Klik [Ubah anggaran]. Belanja yang melebihi anggaran ditolak sampai perubahannya disetujui.', need: ['project.manage'] },
      { text: 'Pekerjaan beres: klik [Selesai]. Unitnya masuk antrean dibersihkan.', need: ['project.manage'] },
      { text: 'Finance klik [Jadikan aset] supaya biayanya mulai disusutkan.', need: ['accounting.journal'] },
    ],
    tips: [
      { text: 'Furnitur yang dibeli untuk proyek: pilih jenis Aset lalu pilih proyeknya, supaya tiap barang punya kartu sendiri.' },
      { text: 'Tagihan yang datang setelah proyek menjadi aset otomatis menambah nilai asetnya.' },
      { text: 'Retensi kontraktor dihitung dari persentase di proyek dan baru bisa dicairkan setelah masa pemeliharaan.' },
    ],
    next: ['/pembelian', '/aset'],
  },
  '/kasbon': {
    title: 'Kasbon & reimburse',
    purpose: 'Mengatur uang belanja yang dipegang karyawan dan mengganti belanja memakai uang sendiri.',
    steps: [
      { text: 'Klik [Ajukan kasbon], isi keperluan dan jumlahnya.', need: ['advance.request'] },
      { text: 'Atasan membuka [Periksa], lalu [Setujui] atau [Tolak]. Kasbon sendiri tidak bisa disetujui sendiri.', need: ['advance.approve'] },
      { text: 'Finance klik [Cairkan] dan pilih rekening atau kas kecilnya.', need: ['advance.disburse'] },
      { text: 'Setelah belanja, klik [Kirim nota], isi barangnya, dan lampirkan foto nota.', need: ['advance.request'] },
      { text: 'Nota diperiksa di tab [Nota & reimburse]. Kelebihan belanja dibayar lewat [Bayar]; sisa uang dicatat lewat [Terima sisa uang].', need: ['advance.approve', 'advance.disburse'] },
    ],
    tips: [
      { text: 'Belanja memakai uang sendiri? Pakai [Ajukan reimburse] di tab [Nota & reimburse].' },
      { text: 'Kasbon yang lewat batas menahan pengajuan kasbon berikutnya.' },
    ],
    next: ['/pembelian', '/pengeluaran'],
  },
  '/pengeluaran': {
    title: 'Pengeluaran gedung',
    purpose: 'Mencatat uang keluar operasional gedung supaya arus kas dan laporan pengeluaran lengkap.',
    steps: [
      { text: 'Beli barang tahan lama atau belanja proyek? Ubah [Dicatat sebagai] supaya masuk aset atau biaya proyek.' },
      { text: 'Pilih kategori dan properti (atau Umum), isi keterangan, jumlah, tanggal, dan cara bayar. Untuk belanja dari kas kecil, pilih rekeningnya di [Dibayar dari].' },
      { text: 'Lampirkan foto nota bila ada, lalu klik [Simpan pengeluaran].' },
      { text: 'Salah catat? Klik [Batalkan] dan tulis alasannya. Nomornya tetap tercatat untuk jejak audit.' },
    ],
    tips: [
      { text: 'Bayar sekaligus untuk beberapa bulan, misalnya asuransi setahun? Isi [Untuk berapa bulan], lalu bebannya dibagi rata tiap bulan.' },
      { text: 'Pengeluaran di sini langsung lunas. Untuk barang yang dibayar belakangan atau perlu persetujuan, pakai menu Pembelian.' },
      { text: 'Pengeluaran tunai ikut mengurangi kas tunai seharusnya di serah terima shift petugas yang mencatatnya, kecuali yang dibayar dari kas kecil.' },
      { text: 'Lihat ringkasannya di Laporan › Arus kas & iuran.' },
    ],
    next: ['/pembayaran?tab=pendapatan'],
  },
  '/akuntansi': {
    title: 'Akuntansi',
    purpose: 'Pembukuan gedung dalam jurnal debit-kredit. Transaksi harian dijurnal otomatis; di sini Anda memeriksa, mengoreksi, dan menutup bulan.',
    steps: [
      { text: 'Pertama kali: buka [Pengaturan & saldo awal], pilih tanggal mulai dan mode pembukuan, lalu klik [Aktifkan akuntansi]. Transaksi sejak tanggal itu langsung dijurnal, dan tanggalnya tidak bisa diubah lagi.', need: ['accounting.settings'] },
      { text: 'Klik [Isi saldo awal], lalu [Isi dari data yang ada] untuk piutang dan deposit. Isi kas, bank, aset, dan modal sesuai saldo pada tanggal mulai.', need: ['accounting.close'] },
      { text: 'Di [Kas & bank], klik [Transfer] untuk setoran kas ke bank atau pindah rekening. Untuk kas kecil klik [Isi ulang]; jumlahnya terisi sampai plafon.', need: ['accounting.journal'] },
      { text: 'Di [Pemetaan akun], atur rekening untuk tiap cara bayar dan akun untuk tiap kategori pengeluaran bila bawaannya tidak cocok.', need: ['accounting.settings'] },
      { text: 'Di tab [Jurnal], klik [Detail] untuk melihat baris debit-kredit. Pakai [Jurnal manual] hanya untuk koreksi di luar transaksi harian.', need: ['accounting.journal'] },
      { text: 'Jurnal manual bernilai besar menunggu persetujuan orang lain: buka [Detail], lalu [Setujui & posting] atau [Tolak].', need: ['accounting.approve'] },
      { text: 'Biaya bersama dibagi ke unit di tab [Alokasi biaya]: buat aturannya sekali, lalu klik [Hitung bulan] tiap bulan berakhir.', need: ['accounting.journal'] },
      { text: 'Tiap bulan, di [Rekonsiliasi bank], klik [Impor mutasi] dan pilih berkas CSV dari internet banking. Sisanya klik [Cocokkan], atau buat jurnalnya bila memang belum dicatat.', need: ['accounting.journal'] },
      { text: 'Biaya tetap dibuat sekali di [Jurnal berulang], lalu dijurnal otomatis pada tanggalnya.', need: ['accounting.journal'] },
      { text: 'Akhir bulan: di tab [Tutup buku], klik [Tutup bulan]. Bereskan yang merah di daftar ceknya, lalu tutup. Untuk Desember tombolnya [Tutup tahun buku], dan laba setahun pindah ke laba ditahan.', need: ['accounting.close'] },
    ],
    tips: [
      { text: 'Jurnal dari tagihan, pembayaran, atau pengeluaran dikoreksi lewat dokumen asalnya. Batalkan di sana, jurnal pembaliknya dibuat otomatis.' },
      { text: 'Selisih kas dicatat otomatis saat serah terima shift diterima petugas berikutnya.' },
      { text: 'Tarif pajak bawaan belum aktif. Cocokkan dengan konsultan pajak, lalu aktifkan di [Pajak & cadangan].', need: ['accounting.settings'] },
      { text: 'Pembukuan dipisah: uang yang diterima atau dibayar lewat rekening buku lain tercatat sebagai utang-piutang antar-buku. Selesaikan dengan [Transfer] antar rekening kedua buku.' },
      { text: 'Notifikasi "Cek buku besar" muncul bila data operasional tidak sama dengan buku besar.', need: ['accounting.close'] },
    ],
    next: ['/piutang', '/laporan-keuangan', '/pengeluaran'],
  },
  '/piutang': {
    title: 'Piutang',
    purpose: 'Memantau tagihan sewa dan iuran yang belum dibayar, dan mengurangi tagihan dengan cara yang tercatat.',
    steps: [
      { text: 'Di [Umur piutang], klik nama untuk melihat tagihannya. Klik nomor HP untuk menagih lewat WhatsApp.' },
      { text: 'Klik [Kurangi tagihan] dan pilih [Nota kredit] untuk kompensasi atau salah tagih. Sisa tagihan langsung berkurang.', need: ['ar.adjust'] },
      { text: 'Piutang yang tidak bisa ditagih lagi: pilih [Hapus piutang]. Tagihan ditutup setelah disetujui orang lain.', need: ['ar.adjust'] },
      { text: 'Setujui atau tolak pengajuan di [Nota kredit & penghapusan].', need: ['ar.writeoff'] },
      { text: 'Saat tutup buku, buka [Cadangan piutang], periksa angkanya, lalu klik [Jurnalkan].', need: ['accounting.journal'] },
    ],
    tips: [
      { text: 'Nota yang keliru bisa dibatalkan. Sisa tagihannya terbuka lagi dan jurnalnya dibalik.', need: ['ar.adjust'] },
      { text: 'Deposit tidak bisa dikurangi dengan nota kredit. Batalkan atau ubah lewat bookingnya.' },
    ],
    next: ['/pembayaran', '/iuran'],
  },
  '/bagi-hasil': {
    title: 'Bagi hasil pemilik',
    purpose: 'Menghitung dan membayar bagian pemilik dari unit yang Anda sewakan.',
    steps: [
      { text: 'Di tab [Perjanjian], klik [Buat perjanjian], pilih unit dan skemanya. Simulasi memperlihatkan hasilnya bila dipakai di bulan-bulan terakhir.', need: ['owner.share.manage'] },
      { text: 'Buka drafnya, periksa, lalu klik [Aktifkan].', need: ['owner.share.approve'] },
      { text: 'Draf laporan dibuat otomatis tiap awal bulan. Buka tiap laporan, klik barisnya untuk melihat jurnal asalnya, lalu klik [Sudah diperiksa].', need: ['owner.share.manage'] },
      { text: 'Periksa laporan yang menunggu persetujuan, lalu klik [Setujui]. Pemilik langsung bisa melihatnya.', need: ['owner.share.approve'] },
      { text: 'Di tab [Pembayaran], unduh [Daftar transfer (CSV)], transfer dari bank, lalu klik [Bayar] di tiap pemilik.', need: ['owner.share.pay'] },
      { text: 'Biaya yang ditanggung pemilik: centang [Ditanggung pemilik unit] saat mencatat pengeluaran, tagihan vendor, nota kasbon, atau barang keluar gudang.' },
    ],
    statuses: [
      { label: 'Draf', color: '--gry', meaning: 'Baru dihitung. Masih bisa dihitung ulang atau diberi penyesuaian.' },
      { label: 'Menunggu persetujuan', color: '--amb', meaning: 'Sudah diperiksa, menunggu orang lain menyetujui.' },
      { label: 'Siap dibayar', color: '--blu', meaning: 'Sudah disetujui, uangnya belum ditransfer.' },
      { label: 'Selesai', color: '--grn', meaning: 'Sudah dibayar, atau tidak ada yang perlu dibayar.' },
    ],
    tips: [
      { text: 'Yang memeriksa tidak bisa menyetujui laporan yang sama.' },
      { text: 'Biaya bulan lalu yang baru dicatat setelah laporannya disetujui otomatis masuk sebagai koreksi di laporan berikutnya.' },
      { text: 'Laporan yang salah dan sudah disetujui bisa dibatalkan selama belum dibayar, mulai dari bulan terakhir.', need: ['owner.share.approve'] },
    ],
    next: ['/pemilik', '/iuran'],
  },
  '/anggaran': {
    title: 'Anggaran',
    purpose: 'Rencana pendapatan dan beban setahun, supaya biaya yang melewati rencana cepat terlihat.',
    steps: [
      { text: 'Klik [Susun anggaran], pilih tahun dan properti. Centang [Mulai dari realisasi tahun sebelumnya] supaya angkanya terisi.', need: ['budget.manage'] },
      { text: 'Tambah akun, lalu isi per bulan atau isi kolom [Setahun] untuk dibagi rata. Klik [Simpan], lalu [Minta persetujuan].', need: ['budget.manage'] },
      { text: 'Periksa anggarannya, lalu klik [Setujui]. Yang menyusun tidak bisa menyetujui sendiri.', need: ['budget.approve'] },
      { text: 'Klik [Lihat realisasi] untuk membandingkannya dengan angka sebenarnya.' },
    ],
    statuses: [
      { label: 'Draf', color: '--amb', meaning: 'Masih bisa diubah dan belum dipakai di laporan.' },
      { label: 'Berlaku', color: '--grn', meaning: 'Sudah disetujui dan tampil di realisasi anggaran.' },
      { label: 'Dikunci', color: '--gry', meaning: 'Final, tidak bisa dibuka lagi.' },
    ],
    tips: [{ text: 'Satu anggaran berlaku untuk satu tahun dan satu properti. Untuk merevisi, klik [Buka kembali] lalu setujui ulang.', need: ['budget.approve'] }],
    next: ['/laporan-keuangan?tab=anggaran'],
  },
  '/pembayaran': {
    title: 'Tagihan & pembayaran',
    purpose: 'Mencatat uang masuk dan memastikan setiap pembayaran benar-benar diterima.',
    steps: [
      { text: 'Cari tagihan di kartu [Invoice] lewat nomor invoice, kode booking, atau nama penyewa.' },
      { text: 'Klik [Catat pembayaran], isi jumlah dan metode. Nomor referensi boleh dikosongkan, nanti dibuat otomatis. Lampirkan bukti bila ada.', need: ['payment.record'] },
      { text: 'Invoice langsung lunas bila jumlahnya pas. Bila Pengaturan mewajibkan pemeriksaan petugas kedua, saring status Menunggu verifikasi di [Pembayaran tercatat].', need: ['payment.verify'] },
      { text: 'Untuk pembayaran yang menunggu, cocokkan bukti dan referensi dengan mutasi rekening, lalu klik [Verifikasi]. Bila tidak cocok, klik [Tolak] dan isi alasannya.', need: ['payment.verify'] },
      { text: 'Gunakan [Tagihan manual] untuk denda atau biaya tambahan di luar sewa.', need: ['penalty.create'] },
      { text: 'Klik nomor invoice di daftar pembayaran untuk membuka booking dan mencetak kwitansi.' },
      { text: 'Salah catat? Klik [Batalkan] pada pembayaran yang sudah diterima dan isi alasannya. Sisa tagihan kembali terbuka dan kwitansinya tidak berlaku.', need: ['payment.verify'] },
    ],
    statuses: [
      ...explain(INVOICE_STATUS, FINANCE_COLORS, {
        UNPAID: 'Invoice belum dibayar.', PARTIALLY_PAID: 'Baru dibayar sebagian.', PAID: 'Invoice lunas.', OVERDUE: 'Lewat tanggal jatuh tempo.',
      }),
      ...explain(PAYMENT_STATUS, FINANCE_COLORS, {
        PENDING_VERIFICATION: 'Pembayaran dicatat, belum dihitung.', VERIFIED: 'Uang diterima, kwitansi bisa dicetak.', REJECTED: 'Tidak sah, tagihan tetap terbuka.', VOIDED: 'Dibatalkan karena salah catat, tidak dihitung.',
      }),
    ],
    tips: [
      { text: 'Cek dulu uangnya sudah masuk sebelum mencatat. Pembayaran yang sudah diterima tidak bisa dibatalkan dari sini.' },
      { text: 'Bila pemeriksaan petugas kedua aktif, pembayaran yang Anda catat sendiri diverifikasi petugas lain.', need: ['payment.verify'] },
      { text: 'Booking otomatis terkonfirmasi setelah pembayaran yang diterima memenuhi syarat DP atau lunas.' },
    ],
    next: ['/booking', '/deposit', '/pembayaran?tab=pendapatan'],
  },
  '/deposit': {
    title: 'Deposit & denda',
    purpose: 'Memeriksa deposit yang diterima dan dipotong, serta menyetujui pengembaliannya.',
    steps: [
      { text: 'Saring [Jenis] Pengembalian dan [Status] Menunggu persetujuan untuk melihat yang harus diproses.' },
      { text: 'Klik kode booking untuk memeriksa hasil check-out dan potongannya. Semua langkah di bawah juga bisa dari halaman booking itu.' },
      { text: 'Klik [Setujui], atau [Tolak] disertai alasan.' },
      { text: 'Transfer uangnya ke penyewa. Aplikasi ini tidak mengirim uang.' },
      { text: 'Klik [Catat sudah dibayar], pilih transfer atau tunai, lalu isi referensinya. Bukti pengembalian bisa dicetak dari halaman booking.' },
    ],
    statuses: explain(DEPOSIT_STATUS, FINANCE_COLORS, {
      POSTED: 'Deposit diterima atau dipotong.', PENDING_APPROVAL: 'Pengembalian menunggu keputusan.',
      APPROVED: 'Pengembalian disetujui, uang belum dikirim.', PAID: 'Uang sudah dikirim ke penyewa.', REJECTED: 'Pengembalian tidak disetujui.',
    }),
    tips: [
      { text: 'Catat sudah dibayar hanya setelah uangnya diterima penyewa.' },
      { text: 'Bila pengembalian ditolak, ajukan lagi dari halaman booking dengan jumlah yang benar. Selisihnya menjadi potongan.' },
      { text: 'Booking menjadi Selesai setelah saldo deposit nol dan semua tagihan lunas.' },
    ],
    next: ['/pembayaran', '/check-out'],
  },
  '/penghuni': {
    title: 'Penghuni & kartu akses',
    purpose: 'Melihat siapa yang tinggal di tiap unit (penyewa atau pemilik), anggota keluarganya, kendaraan, kartu akses, dan riwayat penghuni unit.',
    steps: [
      { text: 'Daftar hunian terisi otomatis dari penyewa yang sudah check-in. Untuk unit yang ditempati pemiliknya sendiri, klik [Catat pemilik tinggal].' },
      { text: 'Klik [Detail] pada unit untuk menambah anggota hunian (suami/istri, anak, ART) dan melihat kendaraan serta riwayat unit.', need: ['resident.manage'] },
      { text: 'Di detail unit, klik [Undang ke aplikasi] untuk membuat kode aktivasi aplikasi Penghuni, lalu cetak kodenya atau kirim lewat WhatsApp.', need: ['resident.manage'] },
      { text: 'Terbitkan kartu akses dari detail unit (untuk penyewa atau anggota), atau dari tab [Kartu akses] untuk staf dan pihak lain.', need: ['access.card.manage'] },
      { text: 'Kartu yang hilang tandai [Hilang] dengan alasannya; kartu yang diserahkan kembali tandai [Dikembalikan].', need: ['access.card.manage'] },
    ],
    tips: [
      { text: 'Saat penyewa check-out, kartu dari check-in yang dicentang kembali dicatat Dikembalikan dan bisa dipakai lagi. Kartu lainnya otomatis diblokir, dan anggotanya dicatat pindah.' },
      { text: 'Kartu penyewa berlaku sampai akhir masa sewa bila tanggal berlaku dikosongkan.' },
      { text: 'Nomor identitas anggota hanya disimpan 4 digit terakhir.' },
    ],
    next: ['/penyewa', '/parkir', '/check-out'],
  },
  '/laporan': {
    title: 'Laporan',
    purpose: 'Setiap laporan ada di menu kerjanya masing-masing, dengan nama Laporan …: misalnya Laporan booking di menu Booking dan Laporan parkir di menu Parkir.',
    steps: [
      { text: 'Uang sewa: [Laporan pendapatan sewa] (uang diterima, booking baru, hunian) dan [Laporan tagihan & deposit].', need: ['report.financial'] },
      { text: 'Iuran gedung: [Laporan arus kas & iuran]. Parkir: [Laporan parkir].', need: ['report.financial'] },
      { text: 'Unit: [Laporan hunian unit]. Booking: [Laporan booking].' },
      { text: 'Penghuni & pemilik: [Laporan penyewa]. Resepsionis: [Laporan tamu] dan [Laporan komplain]. Fasilitas: [Laporan fasilitas].', need: ['report.operational'] },
      { text: 'Perbaikan, Aset gedung, dan Keamanan: [Laporan perbaikan], [Laporan aset], [Laporan patroli], dan [Laporan kejadian].', need: ['report.operational'] },
      { text: 'Petugas: [Kinerja petugas], yaitu check-in/out, pembayaran, tamu, paket, komplain selesai, tiket selesai, patroli, dan log pos jaga per petugas.', need: ['report.operational'] },
      { text: 'Atur periode atau properti, lalu klik [Unduh CSV (Excel)] untuk mengolahnya. Grafik mengikuti periode, filter, dan pencarian yang dipilih.' },
    ],
    tips: [
      { text: 'Pendapatan hanya menghitung pembayaran yang sudah diterima. Deposit tidak ikut dihitung karena titipan.', need: ['report.financial'] },
      { text: 'Sewa akan berakhir memakai tanggal ke depan; awalnya hari ini sampai 30 hari lagi. Hubungi penyewanya untuk perpanjangan.' },
      { text: 'Laporan status unit dan daftar penyewa menunjukkan data saat ini, jadi tidak ada pilihan tanggal.' },
    ],
    next: ['/dasbor', '/aktivitas'],
  },
  '/notifikasi': {
    title: 'Notifikasi',
    purpose: 'Membaca pengingat otomatis dari sistem.',
    steps: [
      { text: 'Pesan yang belum dibaca ditulis tebal. Saring dengan status [Belum dibaca] bila daftarnya panjang.' },
      { text: 'Klik pesannya untuk membuka halaman yang dimaksud. Pesan itu langsung tercatat sudah dibaca.' },
      { text: 'Klik [Tandai semua dibaca] bila semuanya sudah diperiksa.' },
    ],
    tips: [
      { text: 'Admin dan Receptionist diingatkan 30, 7, 3, dan 1 hari sebelum sewa berakhir, serta pada hari terakhirnya. Kalau lewat dan belum check-out, diingatkan lagi tiap hari.' },
      { text: 'Pembuat booking diberi tahu bila diskonnya disetujui atau batas waktu booking-nya lewat.' },
      { text: 'Tagihan sewa yang lewat jatuh tempo dikabarkan ke petugas kasir di hari ke-1, 3, 7, 14, dan 30. Penyewa yang belum datang setelah tanggal mulai juga dikabarkan.' },
      { text: 'Persetujuan diskon, pengembalian deposit, pembayaran yang perlu diperiksa, dan tiket tanpa teknisi dikirim ke petugas yang berwenang.' },
    ],
    next: ['/booking', '/check-out'],
  },
  '/pengaturan': {
    title: 'Pengaturan',
    purpose: 'Mengatur tampilan akun Anda dan, untuk Admin, aturan booking perusahaan.',
    steps: [
      ...appearance,
      { text: 'Atur [Batas hold]: berapa menit unit ditahan sambil menunggu pembayaran.', need: ['settings.manage'] },
      { text: 'Atur [Diskon sebelum approval], tarif terlambat per jam, dan kewajiban kontrak.', need: ['settings.manage'] },
      { text: 'Centang [Pembayaran harus diperiksa petugas kedua] bila invoice tidak boleh langsung lunas saat pembayaran dicatat.', need: ['settings.manage'] },
      { text: 'Pilih [Jenis DP] dan syarat bayar untuk check-in.', need: ['settings.manage'] },
      { text: 'Tentukan nasib uang saat booking yang sudah dibayar dibatalkan, lalu klik [Simpan pengaturan].', need: ['settings.manage'] },
    ],
    tips: [
      { text: 'Tampilan hanya berlaku untuk akun Anda. Untuk mengganti foto profil, klik nama Anda di kanan atas.' },
      { text: 'Perubahan besar DP hanya berlaku untuk booking berikutnya.', need: ['settings.manage'] },
    ],
    next: ['/perusahaan', '/pengguna'],
  },

  '/platform': {
    title: 'Dashboard platform',
    purpose: 'Memantau jumlah pelanggan, unit terdaftar, dan pendapatan langganan.',
    steps: [
      { text: 'Lihat jumlah tenant aktif, trial, dan yang dihentikan.' },
      { text: 'Periksa [MRR], yaitu pendapatan bulanan dari langganan aktif.' },
      { text: 'Hubungi tenant di daftar [Subscription akan berakhir] sebelum masa langganannya habis.' },
    ],
    next: ['/platform/perusahaan', '/platform/billing'],
  },
  '/platform/perusahaan': {
    title: 'Company / tenant',
    purpose: 'Mendaftarkan perusahaan pelanggan dan mengelola langganannya.',
    steps: [
      { text: 'Klik [Tenant baru], isi data perusahaan, paket, dan akun admin pertamanya.' },
      { text: 'Salin password sementara yang muncul dan berikan ke admin tenant.' },
      { text: 'Klik [Kelola] untuk mengubah data, memperpanjang langganan, atau mengganti paket.' },
      { text: 'Isi alasan sebelum mengubah status tenant, supaya tercatat di audit log.' },
    ],
    statuses: explainMeta(COMPANY_STATUS, {
      TRIAL: 'Masa percobaan.', ACTIVE: 'Berlangganan.', SUSPENDED: 'Dihentikan sementara.', INACTIVE: 'Tidak lagi berlangganan.',
    }),
    tips: [
      { text: 'Password sementara hanya tampil sekali. Salin sebelum menutup dialog.' },
      { text: 'Ganti paket ditolak bila pemakaian tenant melebihi kuota paket baru.' },
    ],
    next: ['/platform/paket', '/platform/billing', '/platform/audit'],
  },
  '/platform/paket': {
    title: 'Paket & subscription',
    purpose: 'Mengatur harga dan batas pemakaian setiap paket langganan.',
    steps: [
      { text: 'Klik [Tambah paket], isi nama, harga per bulan, serta kuota unit dan user.' },
      { text: 'Kosongkan kuota bila tanpa batas. Tulis fitur satu per baris.' },
      { text: 'Klik [Ubah] untuk memperbarui paket yang sudah ada.' },
      { text: 'Hilangkan centang [Aktif] agar paket tidak bisa dipilih tenant baru.' },
    ],
    tips: [
      { text: 'Perubahan kuota berlaku untuk semua tenant yang memakai paket itu. Harga baru dipakai di invoice berikutnya.' },
      { text: 'Untuk mengganti paket satu tenant, buka menu Company / tenant lalu klik Kelola.' },
    ],
    next: ['/platform/perusahaan', '/platform/billing'],
  },
  '/platform/billing': {
    title: 'Billing',
    purpose: 'Menerbitkan tagihan langganan dan mencatat pelunasannya.',
    steps: [
      { text: 'Pilih [Subscription] dan [Periode] bulan, lalu klik [Terbitkan invoice].' },
      { text: 'Setelah pembayaran masuk rekening, klik [Tandai lunas].' },
      { text: 'Isi [Referensi pembayaran], misalnya nomor transfer.' },
    ],
    tips: [{ text: 'Cek mutasi rekening dulu. Pelunasan dicatat manual, tidak terhubung ke bank.' }],
    next: ['/platform/perusahaan', '/platform/paket'],
  },
  '/platform/usage': {
    title: 'Usage monitoring',
    purpose: 'Memantau pemakaian unit dan user setiap tenant dibandingkan kuotanya.',
    steps: [
      { text: 'Cari perusahaan, atau saring menurut status.' },
      { text: 'Bandingkan kolom [Unit / kuota]. Tenant yang hampir penuh bisa ditawari paket lebih besar.' },
      { text: 'Periksa [Login terakhir] untuk menemukan tenant yang jarang memakai aplikasi.' },
    ],
    tips: [{ text: 'Halaman ini hanya berisi angka pemakaian. Identitas penghuni dan transaksi tenant tidak ditampilkan.' }],
    next: ['/platform/perusahaan', '/platform/paket'],
  },
  '/platform/audit': {
    title: 'Audit log',
    purpose: 'Menelusuri siapa melakukan apa di level platform.',
    steps: [
      { text: 'Baca kolom [Waktu] dan [Aksi] untuk menemukan kejadian yang dicari.' },
      { text: 'Lihat [Detail] dan [Alasan] untuk mengetahui apa yang berubah dan mengapa.' },
    ],
    tips: [{ text: 'Catatan tidak bisa diubah. Karena itu, isi alasan dengan jelas setiap kali mengubah tenant.' }],
    next: ['/platform/perusahaan'],
  },
  '/platform/pengaturan': {
    title: 'Pengaturan',
    purpose: 'Mengatur tampilan aplikasi untuk akun Anda.',
    steps: appearance,
    tips: [{ text: 'Untuk mengganti foto profil, klik nama Anda di kanan atas.' }],
  },
};

export function guideFor(pathname: string): Guide | undefined {
  return GUIDES[pathname] ?? (/^\/(booking|penyewa)\/[^/]+$/.test(pathname) ? GUIDES[pathname.replace(/[^/]+$/, ':id')] : pathname.startsWith('/laporan/') ? GUIDES['/laporan'] : undefined);
}
