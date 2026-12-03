/**
- Definisi formulir mengikuti formulir kertas AROFTA PADC (revisi Desember 2026):
- Form Identitas Klien bagian A (data pribadi + data keluarga) dan B (kegiatan lainnya),
- Informasi Riwayat Anak bagian A-D, dan Formulir Asesmen & Catatan Konseling (SOAP).
- Nama field sama persis dengan kolom database backend.
 */

const JK = ['Laki-laki', 'Perempuan'];
/** Kolom wajib untuk profil dewasa, tidak untuk profil anak. Harus sama dengan backend (formWajib.service.js). */
const dewasa = (v) => v.hubungan_akun !== 'Anak';

export const PROFIL_KLIEN = [
  {
    judul: 'Data pribadi',
    fields: [
      { name: 'nama_lengkap', label: 'Nama lengkap', required: true, max: 150 },
      { name: 'jenis_kelamin', label: 'Jenis kelamin', required: true, type: 'select', options: JK },
      { name: 'tempat_lahir', label: 'Tempat lahir', required: true, max: 100 },
      { name: 'tanggal_lahir', label: 'Tanggal lahir', required: true, type: 'date', maxToday: true },
      { name: 'agama', label: 'Agama / kepercayaan', required: true, max: 50 },
      { name: 'no_hp', label: 'Nomor WhatsApp', required: dewasa, showIf: dewasa, type: 'tel', max: 16, placeholder: '081234567890', hint: 'Dipakai admin untuk konfirmasi pesanan' },
      { name: 'alamat_rumah', label: 'Alamat rumah', required: true, type: 'textarea', rows: 2, max: 500 },
      { name: 'kewarganegaraan', label: 'Kewarganegaraan', required: dewasa, showIf: dewasa, max: 50 },
      { name: 'suku_bangsa', label: 'Suku bangsa', required: dewasa, showIf: dewasa, max: 50 },
      { name: 'pendidikan_terakhir', label: 'Pendidikan terakhir', required: dewasa, showIf: dewasa, max: 100 },
      { name: 'pekerjaan', label: 'Pekerjaan', required: dewasa, showIf: dewasa, max: 100 },
      { name: 'status_pernikahan', label: 'Status pernikahan', required: dewasa, showIf: dewasa, type: 'select', options: ['Belum Menikah', 'Menikah', 'Bercerai', 'Janda', 'Duda'] },
      { name: 'tahun_menikah', label: 'Tahun menikah', type: 'number', min: 1900, maxValue: new Date().getFullYear(), showIf: (v) => dewasa(v) && v.status_pernikahan && v.status_pernikahan !== 'Belum Menikah' },
    ],
  },
];

/** Bagian B Form Identitas Klien (dewasa). Organisasi diisi lewat daftar terpisah. */
export const INTAKE_DEWASA = [
  {
    judul: 'Kegiatan lainnya',
    fields: [
      { name: 'kegemaran_hobi', label: 'Kegemaran / hobi', type: 'textarea', rows: 2 },
      { name: 'kursus_pelatihan_keahlian', label: 'Kursus / pelatihan / keahlian', type: 'textarea', rows: 2 },
    ],
  },
];

/** Bagian A Informasi Riwayat Anak (sekolah); identitas anak ada di PROFIL_KLIEN. */
export const INTAKE_ANAK = [
  {
    judul: 'Sekolah',
    fields: [
      { name: 'nama_sekolah', label: 'Nama sekolah', required: true, max: 150 },
      { name: 'kelas', label: 'Kelas', required: true, max: 50 },
    ],
  },
];

export const KELUARGA_KATEGORI = ['Pasangan', 'Anak', 'Ayah', 'Ibu', 'Saudara', 'Serumah'];
export const KELUARGA_LABEL = { Pasangan: 'Istri / suami', Anak: 'Anak', Ayah: 'Ayah', Ibu: 'Ibu', Saudara: 'Saudara', Serumah: 'Orang lain serumah' };

const kategori = (opsi) => ({
  name: 'kategori', label: 'Hubungan', type: 'select', required: true, options: opsi.map((k) => ({ value: k, label: KELUARGA_LABEL[k] })),
});
const masihHidup = { name: 'masih_hidup', label: 'Masih hidup', type: 'bool', hint: 'Jika sudah meninggal, isi pendidikan dan pekerjaan semasa hidup', wide: true };

/**
 * Formulir anggota keluarga per bagian:
 * - 'ortu'    : data orang tua anak (bagian B)
 * - 'anggota' : saudara / orang lain serumah anak (bagian C, D)
 * - 'dewasa'  : susunan keluarga dan keluarga asal klien dewasa (bagian A)
 */
export function formKeluarga(opsi, mode) {
  const umum = [
    { name: 'nama', label: 'Nama', required: true, max: 150 },
    { name: 'jenis_kelamin', label: 'Jenis kelamin', type: 'select', options: JK },
    { name: 'usia', label: 'Usia', max: 20 },
    { name: 'pendidikan', label: 'Pendidikan', max: 100 },
    { name: 'pekerjaan', label: 'Pekerjaan', max: 100 },
  ];
  let fields;
  if (mode === 'ortu') {
    fields = [
      kategori(opsi),
      { name: 'status_hubungan', label: 'Status', type: 'select', options: ['Kandung', 'Tiri', 'Angkat'] },
      { name: 'nama', label: 'Nama', required: true, max: 150 },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, tanggal lahir', max: 150 },
      { name: 'agama', label: 'Agama', max: 50 },
      { name: 'pendidikan', label: 'Pendidikan', max: 100 },
      { name: 'pekerjaan', label: 'Pekerjaan', max: 100 },
      { name: 'alamat', label: 'Alamat', type: 'textarea', rows: 2, max: 500 },
      masihHidup,
    ];
  } else if (mode === 'anggota') {
    fields = [kategori(opsi), ...umum, { name: 'keterangan', label: 'Keterangan', max: 255 }];
  } else {
    fields = [kategori(opsi), ...umum, masihHidup];
  }
  return [{ judul: 'Anggota keluarga', fields }];
}

/** Semua kolom keluarga (dipakai DataView). */
export const KELUARGA = formKeluarga(KELUARGA_KATEGORI, 'ortu');

export const ORGANISASI = [{ judul: 'Organisasi', fields: [
  { name: 'nama_organisasi', label: 'Nama organisasi', required: true, max: 150 },
  { name: 'jenis_organisasi', label: 'Jenis organisasi', max: 100 },
  { name: 'tahun', label: 'Tahun', max: 20 },
  { name: 'jabatan', label: 'Jabatan', max: 100 },
] }];

// ---------------- Catatan klinis psikolog ----------------
const T = (name, label, opts = {}) => ({ name, label, type: 'textarea', rows: 2, ...opts });

export const ANAMNESIS = [
  { judul: 'Rujukan dan keluhan', fields: [
    { name: 'rujukan', label: 'Rujukan', type: 'select', options: ['Datang sendiri', 'Orang tua', 'Sekolah', 'Dokter', 'Psikolog', 'Lainnya'] },
    T('keluhan_utama', 'Alasan datang / keluhan utama', { rows: 3 }),
  ] },
  { judul: 'Riwayat permasalahan saat ini', fields: [
    T('awal_munculnya_masalah', 'Awal munculnya masalah', { wide: false }), T('faktor_pencetus', 'Faktor pencetus', { wide: false }),
    T('frekuensi_durasi', 'Frekuensi dan durasi', { wide: false }), T('dampak_aktivitas', 'Dampak terhadap aktivitas sehari-hari', { wide: false }),
    T('upaya_dilakukan', 'Upaya yang pernah dilakukan'),
  ] },
  { judul: 'Riwayat kesehatan fisik', fields: [
    T('penyakit_fisik', 'Penyakit yang pernah / sedang diderita', { wide: false }), T('rawat_inap_operasi', 'Riwayat rawat inap / operasi', { wide: false }),
    T('obat_saat_ini', 'Penggunaan obat saat ini', { wide: false }), T('gangguan_neurologis', 'Riwayat gangguan neurologis / cedera kepala', { wide: false }),
  ] },
  { judul: 'Riwayat psikologis / psikiatris', fields: [
    T('riwayat_konseling_terapi', 'Pernah menjalani konseling / terapi', { wide: false }), T('riwayat_diagnosis_psikologis', 'Pernah mendapat diagnosis psikologis / psikiatris', { wide: false }),
    T('riwayat_obat_psikiatri', 'Riwayat penggunaan obat psikiatri'),
  ] },
  { judul: 'Riwayat perkembangan', fields: [
    T('perkembangan_kehamilan_kelahiran', 'Masa kehamilan dan kelahiran', { wide: false }), T('perkembangan_kanak_kanak', 'Masa kanak-kanak', { wide: false }),
    T('perkembangan_remaja', 'Masa remaja', { wide: false }), T('perkembangan_dewasa', 'Masa dewasa', { wide: false }),
  ] },
  { judul: 'Pendidikan, pekerjaan, dan keluarga', fields: [
    T('riwayat_pendidikan', 'Riwayat pendidikan', { wide: false }), T('riwayat_pekerjaan', 'Riwayat pekerjaan', { wide: false }),
    T('hubungan_dalam_keluarga', 'Hubungan dalam keluarga', { wide: false }), T('riwayat_gangguan_keluarga', 'Riwayat gangguan psikologis / psikiatris dalam keluarga', { wide: false }),
  ] },
  { judul: 'Riwayat sosial dan lainnya', fields: [
    T('hubungan_dengan_teman', 'Hubungan dengan teman', { wide: false }), T('hubungan_dengan_pasangan', 'Hubungan dengan pasangan', { wide: false }),
    T('aktivitas_sosial', 'Aktivitas sosial', { wide: false }), T('riwayat_spiritual', 'Riwayat spiritual / keagamaan', { wide: false }),
    T('minat_hobi_kekuatan', 'Minat, hobi, dan kekuatan diri', { wide: false }), T('harapan_konseling', 'Harapan klien terhadap konseling', { wide: false }),
  ] },
];

export const OBSERVASI = [
  { judul: 'Observasi status mental', fields: [
    ['penampilan_umum', 'Penampilan umum'], ['sikap_terhadap_pemeriksa', 'Sikap terhadap pemeriksa'], ['kontak_mata', 'Kontak mata'],
    ['aktivitas_psikomotor', 'Aktivitas psikomotor'], ['pembicaraan', 'Pembicaraan'], ['mood', 'Mood'], ['afek', 'Afek'],
    ['proses_pikir', 'Proses pikir'], ['isi_pikir', 'Isi pikir'], ['persepsi', 'Persepsi'], ['konsentrasi', 'Konsentrasi'],
    ['memori', 'Memori'], ['orientasi', 'Orientasi'], ['insight', 'Insight'], ['judgment', 'Judgment'],
  ].map(([n, l]) => T(n, l, { wide: false })) },
];

export const PILIHAN_INTERVENSI = ['Psikoedukasi', 'Cognitive Behavioral Therapy (CBT)', 'Konseling Supportif', 'Problem Solving', 'Relaksasi', 'Mindfulness', 'Terapi Perilaku', 'Family Counseling'];

export const SOAP = [
  { judul: 'S (Subjective)', fields: [T('subjective', 'Keluhan klien', { rows: 3 })] },
  { judul: 'O (Objective)', fields: [T('objective', 'Hasil observasi psikologis', { rows: 3 })] },
  { judul: 'A (Assessment)', fields: [
    T('diagnosis_hipotesis', 'Diagnosis / hipotesis psikologis', { wide: false }), T('masalah_utama', 'Masalah utama', { wide: false }),
    T('faktor_predisposisi', 'Faktor predisposisi', { wide: false }), T('faktor_presipitasi', 'Faktor presipitasi', { wide: false }),
    T('faktor_protektif', 'Faktor protektif'),
  ] },
  { judul: 'P (Plan)', fields: [
    T('tujuan_konseling', 'Tujuan konseling'),
    { name: 'intervensi', label: 'Intervensi yang diberikan', type: 'checklist', options: PILIHAN_INTERVENSI },
    { name: 'intervensi_lainnya', label: 'Intervensi lainnya', max: 255 },
    { name: 'jadwal_sesi_berikutnya', label: 'Jadwal sesi berikutnya', max: 150 },
    T('rencana_tindak_lanjut', 'Rencana tindak lanjut'),
  ] },
  { judul: 'Evaluasi perkembangan klien', fields: [T('evaluasi_perkembangan', 'Evaluasi', { rows: 3 })] },
];

/** Ambil hanya nilai yang didefinisikan formulir (agar data lain tidak ikut terkirim). */
export function pickFields(sections, data) {
  const out = {};
  sections.forEach((s) => s.fields.forEach((f) => {
    const keys = f.name.split('.');
    let v = data;
    for (const k of keys) v = v == null ? undefined : v[k];
    if (v === undefined) return;
    if (keys.length === 1) out[f.name] = v;
    else { out[keys[0]] = out[keys[0]] || {}; out[keys[0]][keys[1]] = v; }
  }));
  return out;
}