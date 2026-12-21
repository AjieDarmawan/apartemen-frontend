import type { Icon3DName } from '@/components/Icon3D';

/**
 * Materi alur kerja. Satu sumber untuk dua tampilan: per modul (diagram) dan per peran (tugas harian).
 * `path` harus ada di menu dan bisa dibuka peran yang mengerjakannya. Teks dalam [kurung siku] = nama tombol atau isian di layar.
 */
export type Actor = 'admin' | 'property_manager' | 'receptionist' | 'finance' | 'maintenance' | 'security' | 'parking_attendant' | 'owner' | 'resident';

export interface FlowStep { actor: Actor; title: string; icon: Icon3DName; detail: string; path?: string; optional?: boolean }
export interface Flow {
  key: string; title: string; icon: Icon3DName; goal: string; steps: FlowStep[];
  /** Keadaan di luar jalur biasa. */
  cases: [when: string, then: string][];
}
/** `short` = nama di layar HP. */
export interface Phase { title: string; short: string; icon: Icon3DName; flows: Flow[] }

/** Peran yang belum ditampilkan, beserta siapa yang mengerjakan tugasnya. Kosongkan untuk menampilkannya lagi. */
const COVERED_BY: Partial<Record<Actor, Actor>> = { finance: 'admin' };

const ALL_PHASES: Phase[] = [
  { title: 'Siapkan data', short: 'Siapkan', icon: 'office-building', flows: [
    { key: 'persiapan', title: 'Persiapan awal', icon: 'gear', goal: 'Dikerjakan sekali sebelum aplikasi dipakai. Urutannya penting karena data berikutnya membutuhkan data sebelumnya.', steps: [
      { actor: 'admin', title: 'Isi profil perusahaan', icon: 'classical-building', detail: 'Nama, alamat, logo, dan nomor rekening. Semuanya tercetak di invoice dan kwitansi.', path: '/perusahaan' },
      { actor: 'admin', title: 'Atur aturan sewa', icon: 'gear', detail: 'Batas waktu menahan unit, DP, syarat bayar untuk check-in, dan batas diskon.', path: '/pengaturan' },
      { actor: 'admin', title: 'Masukkan gedung & unit', icon: 'office-building', detail: 'Properti, lalu tower dan lantai, tipe unit, dan terakhir unitnya.', path: '/properti' },
      { actor: 'admin', title: 'Isi harga sewa', icon: 'money-bag', detail: 'Harga dan deposit tiap jenis sewa. Bisa dibedakan per tower, lantai, atau unit. Jenis sewa baru ditambahkan di [Jenis sewa].', path: '/harga' },
      { actor: 'admin', title: 'Buat akun petugas', icon: 'people-hugging', detail: 'Satu orang satu akun, dengan role sesuai tugasnya. Satpam ditambahkan di [Data satpam].', path: '/pengguna' },
      { actor: 'property_manager', title: 'Siapkan patroli', icon: 'shield', detail: 'Cek [Kategori aktivitas] (keamanan, kebersihan), buat lokasi patroli per kategori, cetak QR-nya, tempel di lokasi, lalu isi [Jadwal patroli].', path: '/patroli?tab=titik' },
      { actor: 'finance', title: 'Isi pemilik & tarif', icon: 'receipt', detail: 'Pemilik tiap unit dulu, lalu tarif iuran, listrik, air, dan parkir.', path: '/pemilik' },
    ], cases: [
      ['Tombol [Tambah unit] belum aktif', 'Buat dulu minimal satu lantai dan satu tipe unit.'],
      ['Harga satu unit berbeda dari tipenya', 'Buka menu Harga sewa, pilih towernya, lalu klik [Bedakan harga] di baris unitnya.'],
    ] },
  ] },
  { title: 'Sewakan unit', short: 'Sewakan', icon: 'key', flows: [
    { key: 'sewa', title: 'Booking sampai check-in', icon: 'key', goal: 'Dari calon penyewa datang sampai menerima kunci.', steps: [
      { actor: 'receptionist', title: 'Buat booking', icon: 'calendar', detail: 'Pilih unit dan tanggal, klik [Cek ketersediaan dan tarif], pilih penyewa, lalu [Buat booking]. Tagihan langsung terbit.', path: '/booking/baru' },
      { actor: 'property_manager', title: 'Setujui diskon', icon: 'bar-chart', detail: 'Hanya bila diskonnya di atas batas. Sistem memberi tahu SPV; buka booking-nya, lalu klik [Setujui diskon].', path: '/booking', optional: true },
      { actor: 'receptionist', title: 'Terima pembayaran', icon: 'credit-card', detail: 'Catat pembayaran dan lampirkan buktinya. Pastikan uangnya sudah masuk sebelum mencatat.', path: '/pembayaran' },
      { actor: 'finance', title: 'Verifikasi uang masuk', icon: 'magnifying-glass-tilted-left', detail: 'Cocokkan dengan mutasi rekening, lalu [Verifikasi] atau [Tolak]. Diperlukan bila Pengaturan mewajibkan petugas kedua, atau penghuni mengirim bukti transfer dari aplikasi.', path: '/pembayaran', optional: true },
      { actor: 'receptionist', title: 'Proses check-in', icon: 'key', detail: 'Cek identitas, catat kunci, kartu akses, dan kondisi barang, lalu [Selesaikan check-in].', path: '/check-in' },
      { actor: 'receptionist', title: 'Undang ke aplikasi', icon: 'house', detail: 'Buka detail unit, klik [Undang ke aplikasi], lalu kirim kodenya lewat WhatsApp.', path: '/penghuni' },
    ], cases: [
      ['Belum dibayar sampai batas waktu', 'Booking menjadi kedaluwarsa dan unitnya bisa disewakan lagi.'],
      ['Diskon belum disetujui dalam sehari', 'Booking menjadi kedaluwarsa, unitnya dilepas, dan pembuatnya diberi tahu.'],
      ['Penyewa minta ganti tanggal sebelum check-in', 'Klik [Ubah jadwal] di booking. Durasi dan harganya tetap.'],
      ['Unit belum siap huni atau syarat belum lengkap', 'SPV atau Admin bisa meneruskan check-in dengan menulis alasannya.'],
      ['Sudah bayar tapi tidak datang', 'Sehari dan tiga hari setelah tanggal mulai, Resepsionis diingatkan untuk menghubungi penyewanya. Lewat masa sewa, booking perlu dibatalkan supaya uangnya diputuskan.'],
      ['Penyewa sebelumnya belum keluar', 'Selesaikan dulu check-out penyewa lama.'],
    ] },
    { key: 'perpanjang', title: 'Perpanjangan sewa', icon: 'spiral-calendar', goal: 'Menawarkan perpanjangan sebelum unit kosong.', steps: [
      { actor: 'receptionist', title: 'Baca pengingat', icon: 'bell', detail: 'Sistem mengingatkan 30, 7, 3, dan 1 hari sebelum sewa berakhir, serta pada hari terakhirnya.', path: '/booking' },
      { actor: 'receptionist', title: 'Hubungi & perpanjang', icon: 'spiral-calendar', detail: 'Kalau penyewa setuju, klik [Perpanjang], hitung biayanya, lalu simpan. Tagihannya terbit otomatis.', path: '/booking' },
      { actor: 'receptionist', title: 'Terima pembayaran', icon: 'credit-card', detail: 'Catat pembayaran tagihan perpanjangan.', path: '/pembayaran' },
    ], cases: [
      ['Sewa sudah lewat tapi penyewa belum keluar', 'Sistem mengingatkan tiap hari sampai check-out diproses atau sewanya diperpanjang.'],
      ['Penyewa tidak memperpanjang', 'Jadwalkan pemeriksaan unit dan lanjut ke alur check-out.'],
    ] },
    { key: 'check-out', title: 'Check-out & deposit', icon: 'luggage', goal: 'Penyewa keluar, deposit selesai, dan unit siap disewakan lagi.', steps: [
      { actor: 'receptionist', title: 'Periksa unit', icon: 'magnifying-glass-tilted-left', detail: 'Bersama penyewa, bandingkan kondisi barang dengan catatan saat check-in. Catat kerusakan dan kunci yang kembali.', path: '/check-out' },
      { actor: 'receptionist', title: 'Hitung & selesaikan', icon: 'receipt', detail: 'Klik [Hitung settlement], jelaskan hasilnya, lalu [Selesaikan check-out]. Tagihan sewa harus sudah lunas.', path: '/check-out' },
      { actor: 'finance', title: 'Setujui deposit', icon: 'shield', detail: 'Sistem memberi tahu saat ada yang menunggu. Periksa potongannya, lalu klik [Setujui] atau [Tolak].', path: '/deposit' },
      { actor: 'finance', title: 'Kirim uangnya', icon: 'money-bag', detail: 'Transfer lewat bank, lalu klik [Catat sudah dibayar]. Aplikasi tidak mengirim uang.', path: '/deposit' },
      { actor: 'maintenance', title: 'Perbaiki kerusakan', icon: 'hammer-and-wrench', detail: 'Bila unit ditandai Sedang diperbaiki saat check-out, tiketnya dibuat otomatis.', path: '/maintenance', optional: true },
      { actor: 'receptionist', title: 'Tandai siap huni', icon: 'door', detail: 'Setelah bersih dan dicek, klik [Tandai siap huni] di menu Status unit. Status ini tidak berubah sendiri.', path: '/unit' },
    ], cases: [
      ['Denda lebih besar dari deposit', 'Kekurangannya menjadi invoice denda.'],
      ['Pengembalian deposit ditolak', 'Ajukan lagi dari halaman booking dengan jumlah yang benar.'],
    ] },
  ] },
  { title: 'Layani penghuni', short: 'Layani', icon: 'people-hugging', flows: [
    { key: 'komplain', title: 'Komplain', icon: 'bell', goal: 'Keluhan ditangani sebelum batas waktu, sampai pelapor puas.', steps: [
      { actor: 'resident', title: 'Kirim keluhan', icon: 'bell', detail: 'Lewat aplikasi HP, telepon, atau datang langsung. Yang tidak lewat aplikasi dicatat Resepsionis.' },
      { actor: 'receptionist', title: 'Tangani komplain', icon: 'people-hugging', detail: 'Klik [Tindak lanjut], lalu [Saya tangani] atau [Tugaskan] ke petugas lain.', path: '/komplain' },
      { actor: 'maintenance', title: 'Perbaiki', icon: 'hammer-and-wrench', detail: 'Bila butuh teknisi, Resepsionis klik [Jadikan tiket maintenance]. Hasil kerja teknisi tercatat di komplainnya.', path: '/maintenance', optional: true },
      { actor: 'receptionist', title: 'Konfirmasi & tutup', icon: 'identification-card', detail: 'Pastikan ke pelapor bahwa masalahnya beres, lalu klik [Selesaikan].', path: '/komplain' },
      { actor: 'resident', title: 'Beri nilai', icon: 'chart-increasing', detail: 'Pelapor memberi 1 sampai 5 bintang, atau minta dibuka ulang bila belum beres.' },
    ], cases: [
      ['Lewat batas waktu', 'Sistem memberi tahu SPV dan Admin.'],
      ['Prioritas Mendesak', 'SPV dan Admin langsung diberi tahu saat komplain dicatat.'],
    ] },
    { key: 'tamu', title: 'Tamu berkunjung', icon: 'identification-card', goal: 'Setiap tamu tercatat masuk dan keluar.', steps: [
      { actor: 'resident', title: 'Undang tamu', icon: 'bell', detail: 'Penghuni membuat undangan di aplikasi HP dan mengirim QR-nya ke tamu.', optional: true },
      { actor: 'security', title: 'Catat tamu masuk', icon: 'identification-card', detail: 'Pindai QR undangan di aplikasi HP. Tamu tanpa undangan dicatat di [Buku tamu], lalu diberi kartu tamu.', path: '/tamu' },
      { actor: 'security', title: 'Catat tamu keluar', icon: 'door', detail: 'Pindai kartu tamu di [Pos jaga] saat tamu pulang.', path: '/pos-jaga' },
    ], cases: [
      ['Pos satpam kosong', 'Resepsionis juga bisa mencatat tamu masuk dan keluar.'],
      ['Orang yang mau menyewa unit', 'Jangan dicatat sebagai tamu. Gunakan [Buat booking].'],
    ] },
    { key: 'paket', title: 'Paket titipan', icon: 'package', goal: 'Paket sampai ke orang yang benar, dan jelas siapa yang mengambil.', steps: [
      { actor: 'receptionist', title: 'Terima dari kurir', icon: 'package', detail: 'Pilih unit tujuan, isi kurir, resi, dan tempat simpannya, lalu [Simpan paket]. Satpam juga bisa mencatatnya.', path: '/paket' },
      { actor: 'resident', title: 'Datang mengambil', icon: 'people-hugging', detail: 'Penghuni melihat paketnya di aplikasi HP, lalu mengambilnya di meja resepsionis.' },
      { actor: 'receptionist', title: 'Serahkan paket', icon: 'identification-card', detail: 'Cocokkan identitas, klik [Serahkan], dan tulis nama yang mengambil.', path: '/paket' },
    ], cases: [
      ['Salah alamat atau penerima tidak dikenal', 'Klik [Kembalikan] dan tulis alasannya.'],
      ['Paket lama tidak diambil', 'Penghuni diingatkan otomatis. Setelah seminggu, petugas diminta menghubungi atau mengembalikannya.'],
    ] },
    { key: 'fasilitas', title: 'Pesan fasilitas', icon: 'calendar', goal: 'Jadwal kolam, gym, atau ruang rapat tidak bentrok.', steps: [
      { actor: 'resident', title: 'Pesan jadwal', icon: 'calendar', detail: 'Lewat aplikasi HP, atau minta Resepsionis memesankan dari [Jadwal harian].' },
      { actor: 'property_manager', title: 'Setujui', icon: 'shield', detail: 'Hanya untuk fasilitas yang perlu persetujuan. Pesanan batal otomatis bila belum disetujui saat waktunya tiba.', path: '/fasilitas', optional: true },
      { actor: 'receptionist', title: 'Terima pembayaran', icon: 'credit-card', detail: 'Untuk fasilitas berbayar, klik [Catat pembayaran]. Kwitansinya bernomor otomatis.', path: '/fasilitas', optional: true },
      { actor: 'receptionist', title: 'Catat keluar masuk', icon: 'door', detail: 'Klik [Masuk] saat orangnya datang dan [Keluar] saat selesai. Sisa tempat dihitung otomatis.', path: '/fasilitas?tab=isi' },
    ], cases: [
      ['Jam habis tapi orangnya belum keluar', 'Petugas dan pemesan mendapat notifikasi, dan reservasinya bertanda merah di [Keluar masuk].'],
      ['Fasilitas sedang diperbaiki', 'SPV atau Admin menutupnya sementara di [Daftar fasilitas].'],
    ] },
  ] },
  { title: 'Rawat & jaga gedung', short: 'Rawat', icon: 'hammer-and-wrench', flows: [
    { key: 'perbaikan', title: 'Perbaikan & perawatan', icon: 'hammer-and-wrench', goal: 'Kerusakan dikerjakan teknisi dan hasilnya diperiksa atasan.', steps: [
      { actor: 'receptionist', title: 'Buat tiket', icon: 'bell', detail: 'Pilih unit, aset, atau area bersama, lalu tulis masalahnya. Petugas lain yang punya akses juga bisa membuatnya.', path: '/maintenance' },
      { actor: 'property_manager', title: 'Tugaskan teknisi', icon: 'people-hugging', detail: 'Buka [Detail] tiket dan pilih teknisinya. Teknisi juga bisa mengambil tiketnya sendiri.', path: '/maintenance' },
      { actor: 'maintenance', title: 'Kerjakan', icon: 'hammer-and-wrench', detail: 'Mulai tiket, foto sebelum dan sesudah, centang checklist, dan catat biayanya.', path: '/maintenance' },
      { actor: 'receptionist', title: 'Serahkan suku cadang', icon: 'package', detail: 'Bila teknisi minta barang lewat aplikasi HP, SPV atau Resepsionis menyetujui lalu menyerahkannya.', path: '/spare-part', optional: true },
      { actor: 'maintenance', title: 'Tandai selesai', icon: 'receipt', detail: 'Semua checklist harus dicentang dulu. SPV otomatis diberi tahu.', path: '/maintenance' },
      { actor: 'property_manager', title: 'Periksa hasilnya', icon: 'magnifying-glass-tilted-left', detail: 'Klik [Verifikasi], atau [Kembalikan ke teknisi] dengan alasannya.', path: '/maintenance' },
    ], cases: [
      ['Perawatan rutin, misalnya servis AC tiap 3 bulan', 'Isi sekali di [Jadwal perawatan rutin]. Tiketnya terbit sendiri setiap jatuh tempo.'],
      ['Teknisi menolak tiket', 'Teknisi wajib menulis alasan, lalu SPV menugaskan orang lain.'],
      ['Unit sedang diperbaiki', 'Ubah status unitnya ke Sedang diperbaiki di menu Status unit. Setelah tiketnya diverifikasi, unit otomatis pindah ke Sedang dibersihkan.'],
    ] },
    { key: 'patroli', title: 'Patroli', icon: 'shield', goal: 'Satpam benar-benar mendatangi setiap lokasi.', steps: [
      { actor: 'property_manager', title: 'Buat jadwal', icon: 'spiral-calendar', detail: 'Isi jam, hari, batas toleransi, dan petugasnya.', path: '/patroli?tab=jadwal' },
      { actor: 'security', title: 'Pindai setiap lokasi', icon: 'identification-card', detail: 'Datangi lokasinya, pindai QR, lalu pilih [Aman] atau [Ada masalah]. Temuan bisa difoto.', path: '/patroli/scan' },
      { actor: 'security', title: 'Selesaikan ronde', icon: 'shield', detail: 'Klik [Selesaikan ronde]. Lokasi yang terlewat wajib diberi alasan.', path: '/patroli/scan' },
      { actor: 'property_manager', title: 'Tindak lanjuti temuan', icon: 'bell', detail: 'Buka [Detail] ronde. Temuan yang perlu diurus dijadikan laporan kejadian.', path: '/patroli' },
      { actor: 'property_manager', title: 'Cek laporan', icon: 'bar-chart', detail: 'Lihat lokasi yang sering bermasalah dan jadwal yang terlewat.', path: '/patroli?tab=laporan' },
    ], cases: [
      ['Patroli tidak dimulai sampai batas toleransi', 'Jadwalnya tercatat terlewat dan SPV diberi tahu.'],
      ['Satpam memindai jauh dari lokasinya', 'Tetap tercatat, tetapi ditandai dan SPV diberi tahu.'],
      ['Kamera CCTV mati', 'Catat lewat [Cek] di menu Cek CCTV. Tiket perbaikannya dibuat otomatis.'],
    ] },
    { key: 'kejadian', title: 'Kejadian & darurat', icon: 'bell', goal: 'Semua kejadian tercatat dan ada penyelesaiannya.', steps: [
      { actor: 'security', title: 'Laporkan', icon: 'bell', detail: 'Klik [Lapor kejadian]. Untuk kebakaran atau darurat medis, klik [Darurat].', path: '/kejadian' },
      { actor: 'property_manager', title: 'Tindak lanjuti', icon: 'people-hugging', detail: 'Hubungi pihak terkait dan catat setiap langkah di [Tambah tindak lanjut].', path: '/kejadian' },
      { actor: 'property_manager', title: 'Tutup kejadian', icon: 'receipt', detail: 'Tulis penyelesaiannya, lalu klik [Tutup kejadian].', path: '/kejadian' },
    ], cases: [
      ['Tombol [Darurat] ditekan', 'Semua petugas keamanan, SPV, dan Admin langsung mendapat notifikasi. Nomor darurat resmi tetap harus ditelepon sendiri.'],
      ['Penghuni perlu tahu', 'SPV menerbitkan [Pengumuman] jenis darurat, lalu mengakhirinya setelah aman.'],
    ] },
    { key: 'parkir', title: 'Parkir', icon: 'receipt', goal: 'Kendaraan tercatat dan uang parkir sesuai tarif.', steps: [
      { actor: 'finance', title: 'Atur area & tarif', icon: 'gear', detail: 'Isi area, kapasitas, tarif per jam, dan harga langganan per bulan.', path: '/parkir?tab=area' },
      { actor: 'receptionist', title: 'Daftarkan & tagih member', icon: 'identification-card', detail: 'Daftarkan kendaraan penghuni, klik [Langganan], lalu terima bayarannya. Member tidak membayar lagi di gerbang.', path: '/parkir?tab=kendaraan' },
      { actor: 'parking_attendant', title: 'Catat kendaraan masuk', icon: 'receipt', detail: 'Pilih jenis, ketik plat, lalu cetak tiketnya. Penghuni yang berlangganan tidak perlu tiket.', path: '/parkir' },
      { actor: 'parking_attendant', title: 'Terima bayaran & keluar', icon: 'money-bag', detail: 'Pindai tiketnya, cek biayanya, terima uang dari yang bukan member, lalu catat keluar.', path: '/parkir' },
    ], cases: [
      ['Langganan hampir habis', 'Sistem memberi tahu Resepsionis dan penghuninya. Lewat tanggal, kendaraannya dikenai tarif biasa.'],
      ['Tiket hilang', 'Cari dengan plat, centang [Tiket hilang], lalu tagih dendanya.'],
    ] },
    { key: 'aset', title: 'Aset gedung', icon: 'desktop-computer', goal: 'Tahu barang apa saja yang dimiliki, di mana, dan kondisinya.', steps: [
      { actor: 'property_manager', title: 'Daftarkan & tempel label', icon: 'identification-card', detail: 'Klik [Tambah aset], cetak label QR, lalu tempel di barangnya.', path: '/aset' },
      { actor: 'maintenance', title: 'Cek kondisi', icon: 'magnifying-glass-tilted-left', detail: 'Pindai labelnya, lalu klik [Cek kondisi].', path: '/aset' },
      { actor: 'maintenance', title: 'Buat tiket bila rusak', icon: 'hammer-and-wrench', detail: 'Kondisi kurang atau rusak bisa langsung dibuatkan tiket perbaikan.', path: '/maintenance', optional: true },
      { actor: 'property_manager', title: 'Hitung fisik berkala', icon: 'spiral-calendar', detail: 'Klik [Mulai hitung fisik], pindai semua aset, lalu [Tutup hitung fisik].', path: '/aset?tab=opname' },
    ], cases: [
      ['Barang dijual, dibuang, atau hilang', 'Klik [Hapuskan] di detail aset. Riwayatnya tetap tersimpan.'],
    ] },
  ] },
  { title: 'Tagih & tutup buku', short: 'Tagih', icon: 'money-bag', flows: [
    { key: 'iuran', title: 'Iuran bulanan gedung', icon: 'classical-building', goal: 'Menagih IPL, listrik, dan air ke pemilik unit. Ini berbeda dari tagihan sewa, yang ditagih ke penyewa.', steps: [
      { actor: 'maintenance', title: 'Catat meteran', icon: 'desktop-computer', detail: 'Isi angka akhir listrik dan air tiap unit setiap bulan.', path: '/iuran?tab=meteran' },
      { actor: 'finance', title: 'Terbitkan tagihan', icon: 'receipt', detail: 'Klik [Terbitkan tagihan bulanan], periksa rinciannya, lalu terbitkan.', path: '/iuran' },
      { actor: 'resident', title: 'Pemilik membayar', icon: 'credit-card', detail: 'Transfer ke rekening pengelola. Buktinya bisa dikirim lewat aplikasi HP.' },
      { actor: 'finance', title: 'Cocokkan & catat', icon: 'magnifying-glass-tilted-left', detail: 'Cek uangnya di rekening, lalu catat pembayarannya. Bukti dari aplikasi ada di menu [Cek bukti transfer].', path: '/iuran' },
    ], cases: [
      ['Salah tarif atau angka meteran', 'Batalkan tagihannya selama belum dibayar, perbaiki, lalu terbitkan lagi.'],
      ['Unit tanpa pemilik', 'Dianggap milik pengelola dan tidak ditagih.'],
    ] },
    { key: 'shift', title: 'Ganti shift', icon: 'money-bag', goal: 'Uang tunai dan pekerjaan yang belum selesai berpindah tangan dengan jelas.', steps: [
      { actor: 'receptionist', title: 'Hitung kas', icon: 'money-bag', detail: 'Hitung uang di laci dan isi [Kas tunai dihitung]. Selisihnya langsung terlihat.', path: '/serah-terima' },
      { actor: 'receptionist', title: 'Kirim serah terima', icon: 'receipt', detail: 'Tulis catatan untuk shift berikutnya, lalu klik [Kirim serah terima].', path: '/serah-terima' },
      { actor: 'receptionist', title: 'Shift berikutnya menerima', icon: 'people-hugging', detail: 'Petugas pengganti memeriksa isinya, lalu klik [Terima] dari akunnya sendiri.', path: '/serah-terima' },
    ], cases: [
      ['Petugas parkir ganti shift', 'Alurnya sama, termasuk uang parkir tunai yang diterima.'],
      ['Satpam ganti shift', 'Alurnya sama tanpa hitung kas, karena satpam tidak menerima pembayaran.'],
      ['Ada selisih kas', 'Tulis penyebabnya di catatan sebelum mengirim.'],
    ] },
    { key: 'laporan', title: 'Pengeluaran & laporan', icon: 'bar-chart', goal: 'Uang masuk dan keluar lengkap, lalu hasilnya dibaca pengambil keputusan.', steps: [
      { actor: 'finance', title: 'Catat pengeluaran', icon: 'receipt', detail: 'Isi kategori, jumlah, dan tanggal, lalu lampirkan notanya.', path: '/pengeluaran' },
      { actor: 'finance', title: 'Periksa tagihan', icon: 'magnifying-glass-tilted-left', detail: 'Lihat tagihan yang belum dibayar dan deposit yang belum dikembalikan.', path: '/pembayaran?tab=laporan' },
      { actor: 'finance', title: 'Periksa arus kas', icon: 'money-bag', detail: 'Cocokkan uang masuk dan keluar dengan rekening, lalu unduh ke Excel bila perlu.', path: '/iuran?tab=laporan' },
      { actor: 'owner', title: 'Baca hasilnya', icon: 'chart-increasing', detail: 'Buka Dashboard, pilih periode, baca [Analisa], lalu klik grafiknya untuk melihat rincian.', path: '/dasbor' },
    ], cases: [
      ['Salah catat pengeluaran', 'Klik [Batalkan] dan tulis alasannya. Jejaknya tetap tersimpan.'],
    ] },
  ] },
];

export const PHASES: Phase[] = ALL_PHASES.map((phase) => ({ ...phase, flows: phase.flows.map((flow) => ({ ...flow, steps: flow.steps.map((step) => ({ ...step, actor: COVERED_BY[step.actor] ?? step.actor })) })) }));

type Task = [text: string, path?: string];
export interface ActorGuide { name: string; role: string;
  /** Warna tetap peran ini di diagram, kartu, dan daftar. */
  color: string; summary: string; app: string; daily: { when: string; tasks: Task[] }[]; limits: string[] }

/** `role` = nama role di akun, seperti yang tampil di menu Pengguna & hak akses. */
export const ACTORS: Record<Actor, ActorGuide> = {
  admin: { name: 'Admin', color: '--vio', role: 'Tenant Administrator', app: 'Web dan aplikasi HP', summary: 'Menyiapkan data, akun, dan aturan. Bisa membuka semua menu.', daily: [
    { when: 'Awal hari', tasks: [['Baca bagian Analisa, dahulukan yang merah', '/dasbor'], ['Cek komplain yang lewat batas waktu', '/komplain'], ['Verifikasi pembayaran yang menunggu', '/pembayaran'], ['Proses pengembalian deposit', '/deposit']] },
    { when: 'Saat dibutuhkan', tasks: [['Tambah atau nonaktifkan akun petugas', '/pengguna'], ['Ubah data gedung atau unit', '/properti'], ['Ubah harga atau deposit', '/harga'], ['Ubah aturan sewa', '/pengaturan']] },
    { when: 'Berkala', tasks: [['Periksa jejak kerja petugas', '/aktivitas'], ['Terbitkan tagihan iuran bulanan', '/iuran'], ['Catat pengeluaran', '/pengeluaran'], ['Baca laporan pendapatan', '/pembayaran?tab=pendapatan']] },
  ], limits: ['Tidak bisa mengganti role atau menonaktifkan akunnya sendiri.'] },
  property_manager: { name: 'Supervisor', color: '--blu', role: 'Supervisor (SPV)', app: 'Web dan aplikasi HP', summary: 'Mengawasi operasional: menyetujui, menugaskan, dan memeriksa hasil kerja.', daily: [
    { when: 'Awal hari', tasks: [['Baca Analisa dan pekerjaan yang belum selesai', '/dasbor'], ['Lihat patroli semalam', '/patroli'], ['Pastikan jadwal jaga terisi', '/jadwal-shift']] },
    { when: 'Selama bekerja', tasks: [['Setujui diskon di booking', '/booking'], ['Tugaskan teknisi dan periksa hasilnya', '/maintenance'], ['Tindak lanjuti kejadian', '/kejadian'], ['Setujui pesanan fasilitas', '/fasilitas'], ['Terbitkan pengumuman', '/pengumuman']] },
    { when: 'Berkala', tasks: [['Periksa kinerja petugas', '/laporan/kinerja'], ['Perbarui jadwal perawatan', '/maintenance?tab=jadwal']] },
  ], limits: ['Tidak memverifikasi pembayaran. Itu tugas Admin.', 'Tidak bisa membuka laporan keuangan, mengelola akun, dan mengubah aturan perusahaan.'] },
  receptionist: { name: 'Resepsionis', color: '--grn', role: 'Receptionist', app: 'Web dan aplikasi HP', summary: 'Melayani penyewa dari booking sampai keluar, serta komplain dan paket.', daily: [
    { when: 'Awal shift', tasks: [['Terima serah terima dari shift sebelumnya', '/serah-terima'], ['Lihat penyewa yang masuk hari ini', '/check-in'], ['Lihat penyewa yang keluar hari ini', '/check-out']] },
    { when: 'Selama shift', tasks: [['Buat booking dan terima pembayaran', '/booking/baru'], ['Tangani komplain', '/komplain'], ['Catat dan serahkan paket', '/paket'], ['Terima bayaran langganan parkir', '/parkir?tab=langganan'], ['Tandai unit yang sudah siap huni', '/unit']] },
    { when: 'Akhir shift', tasks: [['Pastikan tamu yang pulang sudah dicatat keluar', '/tamu'], ['Hitung kas dan kirim serah terima', '/serah-terima']] },
  ], limits: ['Diskon di atas batas harus disetujui SPV atau Admin.', 'Tidak bisa menyetujui pengembalian deposit.'] },
  finance: { name: 'Finance', color: '--amb', role: 'Finance', app: 'Web dan aplikasi HP', summary: 'Memastikan uang masuk dan keluar benar, serta menagih iuran gedung.', daily: [
    { when: 'Setiap hari', tasks: [['Verifikasi pembayaran yang menunggu', '/pembayaran'], ['Proses pengembalian deposit', '/deposit'], ['Catat pengeluaran', '/pengeluaran']] },
    { when: 'Setiap bulan', tasks: [['Terbitkan tagihan iuran setelah meteran lengkap', '/iuran'], ['Tagih yang lewat jatuh tempo', '/pembayaran?tab=laporan'], ['Perpanjang langganan parkir', '/parkir'], ['Periksa arus kas', '/iuran?tab=laporan']] },
  ], limits: ['Tidak membuat booking dan tidak memproses check-in atau check-out.'] },
  maintenance: { name: 'Teknisi', color: '--cya', role: 'Maintenance', app: 'Aplikasi HP dan web', summary: 'Mengerjakan perbaikan, perawatan rutin, dan mencatat meteran.', daily: [
    { when: 'Awal hari', tasks: [['Lihat tiket yang ditugaskan', '/maintenance']] },
    { when: 'Selama bekerja', tasks: [['Mulai tiket, foto hasilnya, lalu tandai selesai', '/maintenance'], ['Minta suku cadang lewat aplikasi HP'], ['Cek kondisi aset', '/aset']] },
    { when: 'Setiap bulan', tasks: [['Catat meteran listrik dan air', '/iuran?tab=meteran']] },
  ], limits: ['Barang gudang diserahkan SPV atau Resepsionis setelah permintaan disetujui.'] },
  security: { name: 'Satpam', color: '--pnk', role: 'Security / Satpam', app: 'Aplikasi HP dan web', summary: 'Menjaga gerbang, berpatroli, dan melaporkan kejadian.', daily: [
    { when: 'Awal shift', tasks: [['Terima serah terima dari shift sebelumnya', '/serah-terima'], ['Lihat jadwal patroli', '/patroli']] },
    { when: 'Selama shift', tasks: [['Catat tamu masuk', '/tamu'], ['Catat orang dan kendaraan keluar masuk', '/pos-jaga'], ['Patroli sesuai jadwal', '/patroli/scan'], ['Laporkan kejadian', '/kejadian'], ['Catat barang temuan', '/barang-temuan']] },
    { when: 'Akhir shift', tasks: [['Kirim serah terima', '/serah-terima']] },
  ], limits: ['Tidak menerima pembayaran apa pun, termasuk parkir.', 'Kejadian yang dilaporkan ditutup oleh SPV atau Admin.'] },
  parking_attendant: { name: 'Petugas parkir', color: '--amb', role: 'Petugas parkir', app: 'Web', summary: 'Mencatat kendaraan di gerbang parkir dan menerima bayaran dari yang bukan member.', daily: [
    { when: 'Awal shift', tasks: [['Terima serah terima dari shift sebelumnya', '/serah-terima']] },
    { when: 'Selama shift', tasks: [['Catat kendaraan masuk dan cetak tiketnya', '/parkir'], ['Terima bayaran saat kendaraan keluar', '/parkir']] },
    { when: 'Akhir shift', tasks: [['Hitung kas parkir dan kirim serah terima', '/serah-terima']] },
  ], limits: ['Langganan member dibayar ke Resepsionis, bukan di gerbang.'] },
  owner: { name: 'Manajemen', color: '--gry', role: 'Owner / Management', app: 'Web dan aplikasi HP', summary: 'Memantau hasil usaha dan kondisi gedung. Hanya melihat, tidak mengubah data.', daily: [
    { when: 'Kapan saja', tasks: [['Baca Analisa dan grafik', '/dasbor'], ['Lihat tingkat hunian', '/unit?tab=laporan'], ['Lihat pendapatan sewa', '/pembayaran?tab=pendapatan']] },
  ], limits: ['Tidak bisa mencatat atau menyetujui apa pun.'] },
  resident: { name: 'Penghuni', color: '--brn', role: 'Penghuni', app: 'Aplikasi HP', summary: 'Penyewa atau pemilik unit. Masuk ke aplikasi HP dengan kode aktivasi dari Resepsionis.', daily: [
    { when: 'Yang bisa dilakukan', tasks: [['Melihat tagihan dan mengirim bukti transfer'], ['Mengundang tamu dengan QR'], ['Mengirim komplain atau memanggil teknisi'], ['Memesan fasilitas'], ['Melihat paket dan pengumuman']] },
  ], limits: ['Bukti transfer belum mengubah tagihan sampai dicocokkan petugas.'] },
};

export const ACTOR_KEYS = (Object.keys(ACTORS) as Actor[]).filter((key) => !COVERED_BY[key]);
export const FLOWS = PHASES.flatMap((phase) => phase.flows);
