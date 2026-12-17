export const COMPLAINT_STATUS: Record<string, string> = { OPEN: 'Baru', IN_PROGRESS: 'Ditangani', RESOLVED: 'Selesai', CLOSED: 'Ditutup', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan' };
export const COMPLAINT_COLORS: Record<string, string> = { OPEN: '--red', IN_PROGRESS: '--blu', RESOLVED: '--grn', CLOSED: '--grn', REJECTED: '--gry', CANCELLED: '--gry' };
export const COMPLAINT_CATEGORIES: Record<string, string> = {
  FACILITY: 'Fasilitas / kerusakan', CLEANLINESS: 'Kebersihan', NOISE: 'Kebisingan', SECURITY: 'Keamanan',
  BILLING: 'Tagihan', SERVICE: 'Pelayanan', ELECTRICAL: 'Listrik', WATER: 'Air', AC: 'AC', PLUMBING: 'Plumbing', LIFT: 'Lift', OTHER: 'Lainnya',
};
export const CHANNELS: Record<string, string> = { WALK_IN: 'Datang langsung', PHONE: 'Telepon', WHATSAPP: 'WhatsApp', MOBILE: 'Aplikasi Penghuni', OTHER: 'Lainnya' };
export const PARCEL_STATUS: Record<string, string> = { RECEIVED: 'Menunggu diambil', PICKED_UP: 'Sudah diambil', RETURNED: 'Dikembalikan' };
export const PARCEL_COLORS: Record<string, string> = { RECEIVED: '--amb', PICKED_UP: '--grn', RETURNED: '--gry' };
export const HANDOVER_STATUS: Record<string, string> = { SUBMITTED: 'Menunggu diterima', ACKNOWLEDGED: 'Diterima' };

/** Nama aksi audit dalam bahasa petugas. Aksi yang belum dipetakan ditampilkan apa adanya. */
export const ACTIONS: Record<string, string> = {
  USER_LOGIN: 'Login', PASSWORD_CHANGED: 'Ganti password', USER_CREATED: 'Tambah pengguna', USER_STATUS_CHANGED: 'Ubah status pengguna',
  USER_ROLE_CHANGED: 'Ubah role pengguna', USER_PASSWORD_RESET: 'Reset password pengguna',
  BOOKING_CREATED: 'Buat booking', BOOKING_UPDATED: 'Ubah booking', BOOKING_RESCHEDULED: 'Pindah jadwal booking', BOOKING_SUBMIT: 'Ajukan booking',
  BOOKING_APPROVE: 'Setujui diskon booking', BOOKING_CANCEL: 'Batalkan booking', BOOKING_CONFIRMED: 'Booking terkonfirmasi', BOOKING_EXPIRED: 'Booking kedaluwarsa',
  BOOKING_REOPENED: 'Booking kembali menunggu bayar', BOOKING_EXTENDED: 'Perpanjang sewa', BOOKING_CHECKED_IN: 'Check-in', BOOKING_CHECKED_OUT: 'Check-out',
  BOOKING_COMPLETED: 'Booking selesai', CHECKIN_OVERRIDE: 'Pengecualian check-in',
  CONTRACT_SAVED: 'Simpan kontrak', CONTRACT_SIGNATURE_RECORDED: 'Kontrak ditandatangani',
  INVOICE_CREATED: 'Terbitkan invoice', ADDITIONAL_INVOICE: 'Tagihan tambahan', PENALTY_INVOICE: 'Tagihan denda',
  PAYMENT_RECORDED: 'Catat pembayaran', PAYMENT_VERIFIED: 'Verifikasi pembayaran', PAYMENT_REJECTED: 'Tolak pembayaran', PAYMENT_VOIDED: 'Batalkan pembayaran',
  REFUND_REQUESTED: 'Ajukan pengembalian deposit', REFUND_APPROVED: 'Setujui pengembalian deposit', REFUND_REJECTED: 'Tolak pengembalian deposit', REFUND_PAID: 'Bayar pengembalian deposit',
  GUEST_CREATED: 'Tambah penyewa', GUEST_UPDATED: 'Ubah data penyewa', DOCUMENT_VIEWED: 'Buka dokumen identitas', FILE_UPLOADED: 'Unggah file', FILE_DELETED: 'Hapus file',
  VISITOR_ARRIVED: 'Tamu datang', VISITOR_DEPARTED: 'Tamu keluar',
  MAINTENANCE_CREATED: 'Buat tiket maintenance', MAINTENANCE_TRANSITION: 'Ubah status maintenance', MAINTENANCE_COST_RECORDED: 'Catat biaya maintenance',
  COMPLAINT_CREATED: 'Catat komplain', COMPLAINT_IN_PROGRESS: 'Tangani komplain', COMPLAINT_RESOLVED: 'Selesaikan komplain', COMPLAINT_TO_MAINTENANCE: 'Komplain jadi tiket maintenance',
  MAINTENANCE_DECLINED: 'Teknisi menolak tiket', ASSET_INSPECTED: 'Kirim laporan inspeksi', INSPECTION_TEMPLATE_UPDATED: 'Ubah pertanyaan inspeksi',
  SPARE_PART_CREATED: 'Tambah suku cadang', SPARE_PART_UPDATED: 'Ubah suku cadang', SPARE_PART_STOCK: 'Ubah stok suku cadang', SPARE_PART_REQUESTED: 'Minta suku cadang',
  SPARE_PART_APPROVED: 'Setujui suku cadang', SPARE_PART_REJECTED: 'Tolak suku cadang', SPARE_PART_ISSUED: 'Serahkan suku cadang', SPARE_PART_USED: 'Catat pemakaian suku cadang',
  COMPLAINT_REJECTED: 'Tolak komplain', COMPLAINT_CANCELLED: 'Batalkan komplain', PAYMENT_CLAIM_SUBMITTED: 'Kirim bukti transfer iuran', PAYMENT_CLAIM_REJECTED: 'Tolak bukti transfer iuran',
  RESIDENT_INVITED: 'Undang penghuni ke aplikasi', RESIDENT_INVITATION_REVOKED: 'Cabut undangan aplikasi', RESIDENT_ACTIVATED: 'Aktivasi akun penghuni', RESIDENT_LINKED: 'Hubungkan akun penghuni',
  ANNOUNCEMENT_CREATED: 'Terbitkan pengumuman', ANNOUNCEMENT_CANCELLED: 'Tarik pengumuman', ANNOUNCEMENT_ENDED: 'Akhiri pengumuman',
  PARCEL_RECEIVED: 'Terima paket', PARCEL_PICKED_UP: 'Serahkan paket', PARCEL_RETURNED: 'Kembalikan paket',
  SHIFT_HANDOVER_SUBMITTED: 'Serah terima shift', SHIFT_HANDOVER_ACKNOWLEDGED: 'Terima serah terima shift',
  UNIT_STATUS_CHANGED: 'Ubah status unit', UNIT_CREATED: 'Tambah unit', UNIT_UPDATED: 'Ubah unit', UNIT_TYPE_CREATED: 'Tambah tipe unit', UNIT_TYPE_UPDATED: 'Ubah tipe unit',
  UNIT_PRICE_CREATED: 'Atur harga unit', UNIT_PRICE_RESET: 'Reset harga unit', UNIT_TYPE_PRICE_CREATED: 'Atur harga tipe unit',
  RENTAL_TYPE_CREATED: 'Tambah jenis sewa', RENTAL_TYPE_UPDATED: 'Ubah jenis sewa', RENTAL_TYPE_DELETED: 'Hapus jenis sewa',
  PROPERTY_CREATED: 'Tambah properti', PROPERTY_UPDATED: 'Ubah properti', TOWER_CREATED: 'Tambah tower', FLOOR_CREATED: 'Tambah lantai',
  AVAILABILITY_BLOCK_CREATED: 'Blok unit', AVAILABILITY_BLOCK_CANCELLED: 'Buka blok unit',
  SETTINGS_UPDATED: 'Ubah pengaturan', COMPANY_PROFILE_UPDATED: 'Ubah profil perusahaan',
};
export const ENTITY_TYPES: Record<string, string> = {
  booking: 'Booking', payment: 'Pembayaran', invoice: 'Invoice', deposit_entry: 'Deposit', guest: 'Penyewa', visitor: 'Tamu',
  complaint: 'Komplain', parcel: 'Paket', shift: 'Serah terima', maintenance_ticket: 'Maintenance', unit: 'Unit', unit_type: 'Tipe unit', rental_type: 'Jenis sewa', user: 'Pengguna', settings: 'Pengaturan',
};
export const actionLabel = (action: string) => ACTIONS[action] ?? action.toLowerCase().replaceAll('_', ' ');
