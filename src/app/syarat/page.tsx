import type { Metadata } from 'next';
import Link from 'next/link';
import { Contact, LegalPage } from '@/features/legal/LegalPage';

export const metadata: Metadata = { title: 'Syarat penggunaan' };

export default function Page() {
  return <LegalPage title="Syarat penggunaan">
    <p>Dengan mendaftar atau memakai MKASIR Living, Anda setuju dengan syarat berikut dan dengan <Link href="/privasi">kebijakan privasi</Link>.</p>

    <h2>Akun</h2>
    <ul>
      <li>Data pendaftaran harus benar, dan kata sandi dijaga sendiri. Semua yang dilakukan dengan akun Anda dianggap dilakukan oleh Anda.</li>
      <li>Akun petugas dibuat oleh pengelola usaha; hak aksesnya ditentukan pengelola.</li>
      <li>Akun penghuni dibuat dari kode aktivasi yang diberikan pengelola dan hanya untuk unit yang Anda sewa atau miliki.</li>
    </ul>

    <h2>Pengelola usaha</h2>
    <ul>
      <li>Pengelola bertanggung jawab atas data penyewa dan penghuni yang dicatatnya, termasuk izin dari orang yang datanya dicatat.</li>
      <li>Harga sewa, tagihan, deposit, denda, dan aturan hunian adalah kesepakatan antara pengelola dan penyewa. MKASIR Living hanya alat pencatat dan tidak menjadi pihak dalam perjanjian sewa.</li>
      <li>MKASIR Living tidak menerima atau menyimpan uang sewa. Pembayaran dilakukan langsung ke pengelola.</li>
    </ul>

    <h2>Pemakaian yang dilarang</h2>
    <ul>
      <li>Mencoba masuk ke akun atau data usaha lain, atau mengganggu kerja layanan.</li>
      <li>Mengunggah konten yang melanggar hukum atau hak orang lain.</li>
      <li>Memakai layanan untuk penipuan atau menagih orang yang tidak berutang.</li>
    </ul>
    <p>Akun yang melanggar dapat dinonaktifkan.</p>

    <h2>Masa coba dan layanan</h2>
    <p>Usaha baru mendapat masa coba gratis. Fitur dapat bertambah atau berubah. Kami berusaha agar layanan selalu tersedia, tetapi gangguan sesekali bisa terjadi; simpan cadangan dokumen penting bila diperlukan.</p>

    <h2>Batas tanggung jawab</h2>
    <p>MKASIR Living tidak bertanggung jawab atas sengketa antara pengelola dan penyewa, atau kerugian akibat data yang salah dicatat, akun yang dipakai orang lain karena kata sandi bocor, atau gangguan di luar kendali kami.</p>

    <h2>Berhenti memakai</h2>
    <p>Anda bisa berhenti kapan saja dan <Link href="/hapus-akun">menghapus akun</Link> dari aplikasi.</p>

    <h2>Kontak</h2>
    <p><Contact />.</p>
  </LegalPage>;
}
