/** Konfigurasi terpusat (tidak ada URL yang ditulis langsung di komponen). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const API_PREFIX = process.env.NEXT_PUBLIC_API_PREFIX || '/api/v1';

/** URL API untuk browser: lewat proxy Next.js (satu origin dengan frontend). */
export const API_URL = `${BASE_PATH}${API_PREFIX}`;

/** Layanan pesan WhatsApp untuk konfirmasi pembayaran & kebutuhan mendesak. */
export const WA_URL = (process.env.NEXT_PUBLIC_WA_URL || 'https://wa.me').replace(/\/+$/, '');

export const ROLES = Object.freeze({
  KLIEN: 'Klien',
  PSIKOLOG: 'Psikolog',
  ADMIN: 'Admin',
  SUPER_ADMIN: 'Super Admin',
});

/** Halaman awal setelah login, per role. */
export const HOME_BY_ROLE = {
  [ROLES.KLIEN]: '/klien',
  [ROLES.PSIKOLOG]: '/psikolog',
  [ROLES.ADMIN]: '/admin',
  [ROLES.SUPER_ADMIN]: '/admin',
};

export const KATEGORI_LAYANAN = [
  { slug: 'anak-dan-remaja', nama: 'Anak dan Remaja' },
  { slug: 'industri', nama: 'Industri' },
  { slug: 'masyarakat-umum', nama: 'Masyarakat Umum' },
];

/**
 * Slot jadwal psikolog per jam, 24 jam (00.00 sampai 23.00 WIB), durasi 1 jam; slot 23.00 berakhir 23.59.
 * Jam kerja admin 08.00–16.00 WIB: slot di luar jam kerja tetap boleh dibuat dengan konfirmasi. Sama dengan backend.
 */
export const JAM_SLOT = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
export const JAM_KERJA_SLOT = JAM_SLOT.filter((m) => Number(m.slice(0, 2)) >= 8 && Number(m.slice(0, 2)) < 16);
export const luarJamKerja = (mulai) => !JAM_KERJA_SLOT.includes(String(mulai).slice(0, 5));
export const jamSelesaiSlot = (mulai) => {
  const h = Number(String(mulai).slice(0, 2));
  return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:00`;
};

export const JENIS_LAYANAN = Object.freeze({ TES: 'Tes', KONSULTASI: 'Konsultasi' });

/** Jumlah baris per halaman pada semua tabel daftar. */
export const PER_HALAMAN = 10;

/** Berkas hasil tes (unggahan klien saat pesan konsultasi, atau file hasil dari admin). Sama dengan HASIL_TES backend. */
export const HASIL_TES = { accept: '.pdf,.png,.jpg,.jpeg,.doc,.docx', maksByte: 5 * 1024 * 1024 };

/** Pemeriksaan awal file hasil tes di browser; isi file tetap diperiksa server. */
export function cekFileHasilTes(f) {
  if (!f) return null;
  const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
  if (!HASIL_TES.accept.split(',').includes(ext)) return 'Format harus PDF, PNG, JPG, atau Word (.doc/.docx)';
  if (f.size > HASIL_TES.maksByte) return 'Ukuran file maksimal 5 MB';
  return null;
}
