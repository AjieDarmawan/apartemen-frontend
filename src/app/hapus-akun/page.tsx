import type { Metadata } from 'next';
import { Contact, LegalPage } from '@/features/legal/LegalPage';

export const metadata: Metadata = { title: 'Hapus akun' };

export default function Page() {
  return <LegalPage title="Hapus akun MKASIR Living">
    <h2>Dari aplikasi</h2>
    <ol>
      <li>Buka aplikasi MKASIR Living dan masuk.</li>
      <li>Buka <b>Akun</b> (penghuni dan petugas) atau <b>Menu</b> (pengelola).</li>
      <li>Pilih <b>Hapus akun</b>, masukkan kata sandi, lalu konfirmasi.</li>
    </ol>
    <p>Akun langsung tidak bisa dipakai, dan sesi di semua HP berakhir.</p>

    <h2>Yang dihapus</h2>
    <ul>
      <li>Nama, email, nomor HP, kata sandi, dan foto profil di akun.</li>
      <li>Token notifikasi dan sesi masuk di semua perangkat.</li>
      <li>Hubungan akun dengan unit yang Anda sewa atau miliki.</li>
    </ul>

    <h2>Yang tetap disimpan pengelola</h2>
    <p>Catatan sewa dan pembayaran (booking, tagihan, kwitansi, deposit) adalah catatan usaha pengelola dan tetap disimpan untuk pembukuan dan kewajiban hukum. Untuk menghapusnya, hubungi pengelola tempat Anda menyewa.</p>

    <h2>Admin usaha</h2>
    <p>Bila Anda satu-satunya admin, menghapus akun juga <b>menutup usaha</b>: semua akun petugas di usaha itu dinonaktifkan. Data usaha dihapus seluruhnya atas permintaan.</p>

    <h2>Tidak bisa masuk lagi?</h2>
    <p>Minta penghapusan lewat <Contact />. Sebutkan email atau nomor HP akun Anda.</p>
  </LegalPage>;
}
