/**
 * Kolom wajib profil klien, data keluarga, dan formulir intake (mengikuti formulir kertas AROFTA PADC).
 *
 * Form Identitas Klien (dewasa): yang wajib hanya
 *   A. Data pribadi  -> profil klien
 *   B. Data keluarga -> status & tahun pernikahan, susunan keluarga (minimal ayah/ibu; pasangan bila menikah)
 *   Bagian C (kegiatan lainnya) dan D (keterangan lain) opsional. Pernyataan kebenaran data tetap dicentang.
 *
 * Informasi Riwayat Anak: yang wajib hanya
 *   A. Data anak                        -> profil anak + nama sekolah & kelas
 *   B. Data orang tua                   -> minimal ayah/ibu, isian lengkap
 *   C. Saudara, D. Orang lain serumah   -> boleh tidak ada, tetapi setiap baris yang ditambahkan diisi lengkap
 *   Bagian E-J (riwayat kelahiran s.d. pendidikan) opsional.
 *
 * Dicek terhadap data gabungan (data tersimpan + perubahan) sehingga penyimpanan sebagian lewat API
 * tetap tidak boleh meninggalkan kolom wajib kosong. Frontend menandai kolom yang sama (lib/form-defs.js).
 */
const AppError = require('../utils/AppError');

const ambil = (obj, path) => path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj);
const kosong = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const isAnak = (d) => d.hubungan_akun === 'Anak';
const pernahMenikah = (d) => !!d.status_pernikahan && d.status_pernikahan !== 'Belum Menikah';

// [kolom, label, kondisi opsional (data) => wajib?]
const PROFIL = [
  // Identitas dasar (juga cukup untuk menambah profil baru)
  ['nama_lengkap', 'Nama lengkap'],
  ['jenis_kelamin', 'Jenis kelamin'],
  ['tempat_lahir', 'Tempat lahir'],
  ['tanggal_lahir', 'Tanggal lahir'],
  // A. Data pribadi / Data anak
  ['alamat_rumah', 'Alamat rumah'],
  ['agama', 'Agama / kepercayaan'],
  ...[
    ['no_hp', 'Nomor telepon / HP'], ['kewarganegaraan', 'Kewarganegaraan'], ['suku_bangsa', 'Suku bangsa'],
    ['pendidikan_terakhir', 'Pendidikan terakhir'], ['pekerjaan', 'Pekerjaan'],
    // B. Data keluarga (status pernikahan)
    ['status_pernikahan', 'Status pernikahan'],
  ].map(([k, l]) => [k, l, (d) => !isAnak(d)]),
  ['tahun_menikah', 'Tahun menikah', (d) => !isAnak(d) && pernahMenikah(d)],
];

const INTAKE_ANAK = [
  ['nama_sekolah', 'Nama sekolah'],
  ['kelas', 'Kelas'],
];

/** Kolom wajib tiap baris susunan keluarga, tergantung formulir (profil anak / dewasa) dan hubungannya. */
const ORANG_TUA = ['Ayah', 'Ibu'];
function aturanKeluarga(kategori, profilAnak) {
  const dasar = [['kategori', 'Hubungan'], ['nama', 'Nama'], ['jenis_kelamin', 'Jenis kelamin']];
  if (profilAnak && ORANG_TUA.includes(kategori)) {
    // Informasi Riwayat Anak bagian B: data orang tua
    return [...dasar, ['status_hubungan', 'Status (kandung/tiri/angkat)'], ['tempat_tanggal_lahir', 'Tempat, tanggal lahir'],
      ['agama', 'Agama'], ['pendidikan', 'Pendidikan'], ['pekerjaan', 'Pekerjaan'], ['alamat', 'Alamat']];
  }
  if (profilAnak) {
    // Bagian C (saudara) & D (orang lain serumah): nama, umur, kelamin, pendidikan, pekerjaan, keterangan
    return [...dasar, ['usia', 'Umur'], ['pendidikan', 'Pendidikan'], ['pekerjaan', 'Pekerjaan'], ['keterangan', 'Keterangan']];
  }
  // Form Identitas Klien bagian B: nama, L/P, usia, pendidikan, pekerjaan
  return [...dasar, ['usia', 'Usia'], ['pendidikan', 'Pendidikan'], ['pekerjaan', 'Pekerjaan']];
}

function kurangDari(data, aturan) {
  return aturan
    .filter(([k, , syarat]) => (!syarat || syarat(data)) && kosong(ambil(data, k)))
    .map(([k, label]) => ({ field: k, msg: `${label} wajib diisi` }));
}

function periksa(data, aturan) {
  const errors = kurangDari(data, aturan);
  if (errors.length) throw new AppError(`Lengkapi ${errors.length} kolom wajib yang masih kosong`, 422, errors);
}

/**
 * Daftar bagian wajib yang belum lengkap untuk formulir 'Dewasa' atau 'Anak' (kosong = lengkap).
 * `k` = data klien lengkap (profil + intakeDewasa/intakeAnak + keluarga), bentuk JSON.
 */
function kelengkapan(k, jenis) {
  const kurang = [];
  const keluarga = k.keluarga || [];
  const ada = (kategori) => keluarga.some((r) => kategori.includes(r.kategori));
  // Profil dinilai sesuai formulir layanan yang dipesan (Data anak / Data pribadi dewasa)
  const profilKurang = jenis === 'Anak'
    ? kurangDari(k, PROFIL.filter(([f]) => ['nama_lengkap', 'jenis_kelamin', 'tempat_lahir', 'tanggal_lahir', 'alamat_rumah', 'agama'].includes(f)))
    : kurangDari({ ...k, hubungan_akun: 'Diri Sendiri' }, PROFIL);
  if (profilKurang.length) kurang.push(`A. ${jenis === 'Anak' ? 'Data anak' : 'Data pribadi'}: ${profilKurang.map((e) => e.msg.replace(' wajib diisi', '')).join(', ')}`);

  if (jenis === 'Anak') {
    const sekolah = kurangDari(k.intakeAnak || {}, INTAKE_ANAK);
    if (sekolah.length) kurang.push(`A. Data anak: ${sekolah.map((e) => e.msg.replace(' wajib diisi', '')).join(', ')} (Formulir riwayat anak)`);
    if (!ada(ORANG_TUA)) kurang.push('B. Data orang tua: tambahkan data ayah atau ibu (tab Susunan keluarga)');
  } else {
    if (!ada(ORANG_TUA)) kurang.push('B. Data keluarga: tambahkan data ayah atau ibu (tab Susunan keluarga)');
    if (k.status_pernikahan === 'Menikah' && !ada(['Pasangan'])) kurang.push('B. Data keluarga: tambahkan data istri/suami (tab Susunan keluarga)');
    if (!k.intakeDewasa || !k.intakeDewasa.pernyataan_benar) kurang.push('Pernyataan kebenaran data di akhir Formulir identitas klien belum dicentang');
  }
  return kurang;
}

module.exports = {
  profil: (data) => periksa(data, PROFIL),
  // Saat menambah profil anak/anggota keluarga cukup identitas dasar; kolom lain dilengkapi di halaman profil
  profilBaru: (data) => periksa(data, PROFIL.slice(0, 4)),
  keluarga: (data, profilAnak) => periksa(data, aturanKeluarga(data.kategori, profilAnak)),
  intakeDewasa: (data) => {
    if (!data.pernyataan_benar) {
      throw new AppError('Centang pernyataan di bagian akhir formulir', 422, [{ field: 'pernyataan_benar', msg: 'Pernyataan wajib dicentang' }]);
    }
  },
  intakeAnak: (data) => periksa(data, INTAKE_ANAK),
  kelengkapan,
};
