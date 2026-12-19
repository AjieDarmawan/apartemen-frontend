import type { Icon3DName } from '@/components/Icon3D';
import { allItems, TENANT_MENU } from '@/components/menu';

export interface Feature { name: string; icon: Icon3DName; does: string }
export interface FeatureGroup { title: string; icon: Icon3DName; features: Feature[] }

const MENU = new Map(allItems(TENANT_MENU).map((item) => [item.path, item]));
/** Nama dan ikon diambil dari menu, jadi selalu sama dengan yang terlihat di aplikasi. */
const menu = (title: string, icon: Icon3DName, items: Record<string, string>): FeatureGroup => ({
  title, icon, features: Object.entries(items).map(([path, does]) => ({ name: MENU.get(path)?.label ?? path, icon: MENU.get(path)?.icon ?? icon, does })),
});

export const FEATURES: FeatureGroup[] = [
  menu('Dashboard & master data', 'office-building', {
    '/dasbor': 'Melihat kondisi gedung hari ini, analisa otomatis, dan grafik semua laporan.',
    '/properti': 'Mendata gedung, tower, lantai, tipe unit, dan unit.',
    '/jenis-sewa': 'Menentukan pilihan lama sewa, misalnya harian, bulanan, atau tahunan.',
    '/harga': 'Mengatur harga dan deposit tiap jenis sewa per tipe unit, tower, lantai, atau unit.',
    '/iuran?tab=tarif': 'Mengatur tarif IPL, listrik, dan air.',
    '/fasilitas?tab=data': 'Mengatur jam buka, kapasitas, dan tarif fasilitas.',
    '/parkir?tab=area': 'Mengatur area, kapasitas, dan tarif parkir.',
    '/patroli?tab=jenis': 'Mengatur kategori aktivitas (keamanan, kebersihan, dan lainnya), checklist bawaannya, dan siapa yang menjalankannya.',
    '/patroli?tab=titik': 'Mendata lokasi yang harus didatangi petugas patroli, checklist-nya, dan mencetak QR-nya.',
    '/pengguna': 'Menambah, mengubah, menonaktifkan, dan menghapus akun, serta menentukan hak aksesnya.',
  }),
  menu('Sewa & penghuni', 'key', {
    '/unit': 'Melihat unit yang kosong, terisi, dibersihkan, atau diperbaiki.',
    '/booking': 'Melihat semua booking dalam daftar atau kalender, dari draft sampai selesai.',
    '/booking/baru': 'Memesan unit: cek ketersediaan, hitung biaya, dan terbitkan tagihan.',
    '/check-in': 'Memproses penyewa masuk: cek identitas, serahkan kunci, dan catat kondisi barang.',
    '/check-out': 'Memproses penyewa keluar: periksa unit, hitung denda, dan ajukan pengembalian deposit.',
    '/penyewa': 'Menyimpan data dan foto identitas penyewa.',
    '/pemilik': 'Mendata pemilik tiap unit dan riwayat kepemilikannya.',
    '/penghuni': 'Melihat siapa yang tinggal di tiap unit, anggota keluarganya, dan kartu aksesnya.',
    '/penghuni?tab=kartu': 'Mencatat pemegang kartu akses dan memblokir kartu yang hilang.',
  }),
  menu('Keuangan', 'money-bag', {
    '/pembayaran': 'Mencatat pembayaran sewa, memeriksa bukti, dan mencetak kwitansi.',
    '/deposit': 'Memproses potongan dan pengembalian uang deposit penyewa.',
    '/iuran': 'Menagih IPL, listrik, dan air ke pemilik unit tiap bulan.',
    '/iuran?tab=meteran': 'Mencatat angka meteran listrik dan air tiap unit.',
    '/iuran?tab=bukti': 'Memeriksa bukti transfer iuran dari aplikasi HP pemilik.',
    '/pengeluaran': 'Mencatat biaya operasional gedung beserta notanya.',
    '/pembelian?tab=permintaan': 'Meminta barang yang perlu dibeli dan menyetujuinya.',
    '/pembelian': 'Memesan ke vendor, menyetujui PO, dan mencatat barang datang atau diretur.',
    '/pembelian?tab=tagihan': 'Mencatat tagihan vendor, potongan PPh dan retensi, lalu membayarnya.',
    '/pembelian?tab=vendor': 'Mendata pemasok dan kontraktor beserta utangnya.',
    '/kasbon': 'Mengatur kasbon karyawan, nota belanja, dan reimburse.',
    '/akuntansi': 'Jurnal, kas & bank, bagan akun, buku besar, dan tutup buku bulanan.',
    '/laporan-keuangan': 'Laba rugi, neraca, dan neraca saldo dari jurnal.',
  }),
  menu('Resepsionis & fasilitas', 'bell', {
    '/tamu': 'Mencatat tamu yang berkunjung dan mencetak kartu tamu.',
    '/komplain': 'Menangani keluhan dengan batas waktu, sampai pelapor memberi nilai.',
    '/pengumuman': 'Mengirim kabar ke aplikasi HP penghuni.',
    '/paket': 'Mencatat paket yang datang dan siapa yang mengambilnya.',
    '/serah-terima': 'Menyerahkan kas dan pekerjaan ke petugas shift berikutnya.',
    '/fasilitas': 'Memesan kolam renang, gym, ruang rapat, dan fasilitas lain.',
  }),
  menu('Perbaikan & aset', 'hammer-and-wrench', {
    '/maintenance': 'Mencatat kerusakan, menugaskan teknisi, dan memeriksa hasilnya.',
    '/maintenance?tab=jadwal': 'Mengatur perawatan rutin. Tiketnya terbit otomatis saat jatuh tempo.',
    '/spare-part': 'Menyetujui dan menyerahkan barang yang diminta teknisi.',
    '/spare-part?tab=stok': 'Mengelola stok dan nilai barang gudang: suku cadang, material, dan amenities.',
    '/maintenance?tab=laporan': 'Tiket perbaikan, lama pengerjaan, dan biayanya.',
    '/aset': 'Mendata barang gedung, kondisi, nilai, dan label QR-nya.',
    '/aset?tab=inspeksi': 'Melihat hasil pemeriksaan aset dari teknisi.',
    '/aset?tab=opname': 'Menghitung fisik aset dan menemukan yang hilang.',
    '/aset?tab=laporan': 'Nilai, kondisi, dan biaya perbaikan aset.',
  }),
  menu('Keamanan & parkir', 'shield', {
    '/pos-jaga': 'Mencatat orang dan kendaraan yang keluar masuk, serta tombol darurat.',
    '/jadwal-shift': 'Mengatur siapa yang jaga, jam berapa, dan di pos mana.',
    '/kejadian': 'Melaporkan kejadian dan mencatat penanganannya sampai selesai.',
    '/kejadian?tab=laporan': 'Rekap kejadian menurut jenis dan penyelesaiannya.',
    '/patroli': 'Memantau ronde satpam dan temuannya.',
    '/patroli?tab=laporan': 'Lokasi yang aman, bermasalah, atau terlewat, dan kepatuhan jadwal.',
    '/patroli?tab=jadwal': 'Mengatur jam patroli, hari, dan petugasnya.',
    '/patroli/scan': 'Dipakai satpam di HP untuk memindai QR di setiap lokasi.',
    '/patroli?tab=cctv': 'Mendata kamera CCTV dan mencatat kondisinya.',
    '/barang-temuan': 'Mencatat barang temuan dan laporan kehilangan.',
    '/parkir': 'Mencatat kendaraan, menghitung biaya parkir, dan mengelola langganan.',
  }),
  menu('Laporan', 'bar-chart', {
    '/pembayaran?tab=pendapatan': 'Uang sewa yang diterima dan unit yang paling banyak dipesan.',
    '/pembayaran?tab=laporan': 'Tagihan yang belum dibayar, deposit, dan denda.',
    '/iuran?tab=laporan': 'Uang masuk, uang keluar, dan iuran gedung.',
    '/booking?tab=laporan': 'Booking baru, check-in, check-out, dan sewa yang akan berakhir.',
    '/unit?tab=laporan': 'Tingkat hunian dan pendapatan tiap unit.',
    '/penyewa?tab=laporan': 'Daftar penyewa beserta sewa dan kontaknya.',
    '/tamu?tab=laporan': 'Riwayat kunjungan tamu.',
    '/laporan/kinerja': 'Jumlah pekerjaan yang dicatat tiap petugas.',
    '/komplain?tab=laporan': 'Jumlah komplain, ketepatan waktu, dan kepuasan pelapor.',
    '/fasilitas?tab=laporan': 'Fasilitas yang paling sering dipakai.',
    '/parkir?tab=laporan': 'Jumlah kendaraan dan pendapatan parkir.',
  }),
  menu('Petugas & pengaturan', 'gear', {
    '/satpam': 'Menambah, mengubah, menonaktifkan, dan menghapus data satpam.',
    '/teknisi': 'Menambah, mengubah, menonaktifkan, dan menghapus data teknisi.',
    '/kebersihan': 'Menambah, mengubah, menonaktifkan, dan menghapus data petugas kebersihan.',
    '/aktivitas': 'Melihat siapa melakukan apa dan kapan.',
    '/perusahaan': 'Mengatur nama, logo, dan rekening yang tercetak di invoice.',
    '/pengaturan': 'Mengatur tampilan akun dan aturan sewa.',
  }),
  { title: 'Aplikasi HP penghuni', icon: 'house', features: [
    { name: 'Tagihan', icon: 'receipt', does: 'Melihat tagihan dan mengirim bukti transfer.' },
    { name: 'Undang tamu', icon: 'identification-card', does: 'Membuat QR undangan supaya tamu cepat masuk.' },
    { name: 'Komplain', icon: 'bell', does: 'Mengirim keluhan dan memantau penanganannya.' },
    { name: 'Panggil teknisi', icon: 'hammer-and-wrench', does: 'Meminta teknisi datang di hari dan jam yang dipilih.' },
    { name: 'Pesan fasilitas', icon: 'calendar', does: 'Melihat jadwal kosong dan memesannya.' },
    { name: 'Paket', icon: 'package', does: 'Melihat paket yang sudah datang.' },
    { name: 'Pengumuman', icon: 'spiral-calendar', does: 'Membaca kabar dari pengelola gedung.' },
  ] },
];
