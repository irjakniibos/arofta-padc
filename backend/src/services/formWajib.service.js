/**
 * Kolom wajib pada profil klien dan formulir intake (mengikuti formulir kertas AROFTA PADC versi revisi):
 * - Dewasa: A. Data pribadi + data keluarga, B. Kegiatan lainnya (hobi, kursus, organisasi; opsional).
 * - Anak  : A. Data anak, B. Data orang tua, C. Saudara, D. Orang lain serumah (C dan D opsional).
 * Dicek terhadap data gabungan (data tersimpan + perubahan) sehingga penyimpanan sebagian lewat API
 * tetap tidak boleh meninggalkan kolom wajib kosong. Frontend menandai kolom yang sama (lib/form-defs.js).
 */
const AppError = require('../utils/AppError');

const ambil = (obj, path) => path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj);
const kosong = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const dewasa = (d) => d.hubungan_akun !== 'Anak';

// [kolom, label, kondisi opsional (data) => wajib?]
const PROFIL = [
  ['nama_lengkap', 'Nama lengkap'],
  ['jenis_kelamin', 'Jenis kelamin'],
  ['tempat_lahir', 'Tempat lahir'],
  ['tanggal_lahir', 'Tanggal lahir'],
  ['agama', 'Agama / kepercayaan'],
  ['alamat_rumah', 'Alamat rumah'],
  ...[
    ['no_hp', 'Nomor WhatsApp'], ['kewarganegaraan', 'Kewarganegaraan'], ['suku_bangsa', 'Suku bangsa'],
    ['pendidikan_terakhir', 'Pendidikan terakhir'], ['pekerjaan', 'Pekerjaan'], ['status_pernikahan', 'Status pernikahan'],
  ].map(([k, l]) => [k, l, dewasa]),
];

const INTAKE_ANAK = [
  ['nama_sekolah', 'Nama sekolah'],
  ['kelas', 'Kelas'],
];

function daftarKosong(data, aturan) {
  return aturan
    .filter(([k, , syarat]) => (!syarat || syarat(data)) && kosong(ambil(data, k)))
    .map(([k, label]) => ({ field: k, msg: `${label} wajib diisi` }));
}

function periksa(data, aturan) {
  const errors = daftarKosong(data, aturan);
  if (errors.length) throw new AppError(`Lengkapi ${errors.length} kolom wajib yang masih kosong`, 422, errors);
}

module.exports = {
  profil: (data) => periksa(data, PROFIL),
  // Saat menambah profil anak/anggota keluarga cukup identitas dasar; kolom lain dilengkapi di halaman profil
  profilBaru: (data) => periksa(data, PROFIL.slice(0, 4)),
  intakeDewasa: () => {},
  intakeAnak: (data) => periksa(data, INTAKE_ANAK),
  /** Daftar kolom profil yang masih kosong (dipakai pengecekan sebelum booking). */
  profilKosong: (data) => daftarKosong(data, PROFIL),
  intakeAnakKosong: (data) => daftarKosong(data, INTAKE_ANAK),
};
