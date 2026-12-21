import type { Metadata } from 'next';
import Link from 'next/link';
import { Contact, LegalPage } from '@/features/legal/LegalPage';

export const metadata: Metadata = { title: 'Kebijakan privasi' };

export default function Page() {
  return <LegalPage title="Kebijakan privasi">
    <p>MKASIR Living adalah aplikasi untuk mengelola persewaan (apartemen, kos, kios, ruko, dan sejenisnya): booking, tagihan, check-in, keamanan, dan layanan penghuni. Halaman ini menjelaskan data apa yang kami simpan, untuk apa, dan bagaimana menghapusnya.</p>

    <h2>Siapa yang bertanggung jawab</h2>
    <p>Setiap usaha persewaan yang memakai MKASIR Living (&quot;pengelola&quot;) menentukan data penyewa dan penghuni yang dicatat. MKASIR Living menyimpan dan memproses data itu atas nama pengelola. Untuk data akun pengelola sendiri, MKASIR Living yang bertanggung jawab.</p>

    <h2>Data yang disimpan</h2>
    <ul>
      <li><b>Akun:</b> nama, email, nomor HP, kata sandi (disimpan teracak, tidak bisa dibaca), peran, dan waktu masuk terakhir.</li>
      <li><b>Data penyewa dan penghuni</b> yang dicatat pengelola: nama, nomor HP, email, alamat, jenis dan sebagian nomor identitas, anggota keluarga, kendaraan, dan kontak darurat.</li>
      <li><b>Transaksi:</b> booking, tagihan, pembayaran, deposit, dan bukti transfer.</li>
      <li><b>Foto dan file</b> yang diunggah: bukti pembayaran, identitas, kondisi unit, laporan perbaikan, paket, dan kejadian.</li>
      <li><b>Lokasi</b> hanya saat petugas memindai titik patroli, untuk membuktikan patroli dilakukan di tempat. Tidak ada pelacakan di latar belakang.</li>
      <li><b>Perangkat:</b> pengenal perangkat dan token notifikasi, alamat IP, dan jenis peramban/aplikasi untuk keamanan dan catatan aktivitas.</li>
    </ul>

    <h2>Izin di HP</h2>
    <ul>
      <li><b>Kamera:</b> memindai QR dan memotret bukti atau kondisi unit.</li>
      <li><b>Foto:</b> memilih lampiran dari galeri.</li>
      <li><b>Bluetooth:</b> mencetak struk ke printer thermal.</li>
      <li><b>Lokasi:</b> saat memindai titik patroli.</li>
      <li><b>Face ID / sidik jari:</b> membuka aplikasi tanpa mengetik kata sandi. Data biometrik tetap di HP dan tidak pernah dikirim ke kami.</li>
      <li><b>Notifikasi:</b> kabar tagihan, paket, tamu, dan tugas.</li>
    </ul>

    <h2>Untuk apa data dipakai</h2>
    <p>Hanya untuk menjalankan layanan: mencatat sewa dan pembayaran, mencetak dokumen, mengirim notifikasi, menjaga keamanan akun, dan membantu saat ada masalah. Kami tidak menjual data, tidak menampilkan iklan, dan tidak memakai data untuk pelacakan lintas aplikasi.</p>

    <h2>Pihak lain</h2>
    <ul>
      <li><b>Penyedia server dan penyimpanan file</b> tempat data disimpan.</li>
      <li><b>Google Firebase Cloud Messaging</b> untuk mengirim notifikasi ke HP (hanya token perangkat dan isi notifikasi).</li>
      <li><b>WhatsApp</b> hanya dibuka bila Anda menekan tombol WhatsApp; pesannya Anda kirim sendiri.</li>
    </ul>

    <h2>Keamanan</h2>
    <p>Data dikirim lewat koneksi terenkripsi (HTTPS). Data setiap usaha dipisahkan di basis data sehingga satu usaha tidak bisa membaca data usaha lain. Sesi di HP terikat ke perangkatnya dan bisa dicabut.</p>

    <h2>Berapa lama disimpan</h2>
    <p>Data akun disimpan selama akun aktif. Catatan usaha seperti booking dan pembayaran disimpan selama dibutuhkan pengelola, termasuk untuk kewajiban pembukuan dan pajak. Bila sebuah usaha berhenti memakai MKASIR Living, datanya dihapus atas permintaan pengelola.</p>

    <h2>Hak Anda</h2>
    <p>Anda bisa melihat dan memperbarui data akun di aplikasi, dan <Link href="/hapus-akun">menghapus akun</Link> kapan saja. Untuk melihat, membetulkan, atau menghapus data penyewa yang dicatat pengelola, hubungi pengelola tempat Anda menyewa. Pertanyaan lain: <Contact />.</p>

    <h2>Anak-anak</h2>
    <p>MKASIR Living tidak ditujukan untuk anak di bawah 17 tahun. Data anak hanya dicatat pengelola sebagai anggota hunian.</p>

    <h2>Perubahan</h2>
    <p>Bila kebijakan ini berubah, tanggal di atas ikut diperbarui. Perubahan penting diberitahukan di aplikasi.</p>
  </LegalPage>;
}
