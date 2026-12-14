'use strict';

/**
 * Data contoh untuk development & demo (HANYA jika SEED_DUMMY_DATA=true).
 * Semua akun dummy memakai password: Password123
 * Jangan aktifkan di server production.
 */
require('../src/config/env');
const bcrypt = require('bcrypt');

const PASSWORD = 'Password123';

function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

module.exports = {
  async up(queryInterface) {
    if (String(process.env.SEED_DUMMY_DATA).toLowerCase() !== 'true') return;
    // Akun contoh memakai password yang tertulis di dokumentasi; jangan pernah dibuat di server produksi
    if (process.env.NODE_ENV === 'production') throw new Error('SEED_DUMMY_DATA tidak boleh dipakai di production');
    const qi = queryInterface;
    const now = new Date();
    const hash = await bcrypt.hash(PASSWORD, 10);

    const users = [
      ['admin@arofta.id', 'Admin'],
      ['psikolog1@arofta.id', 'Psikolog'],
      ['psikolog2@arofta.id', 'Psikolog'],
      ['klien1@mail.com', 'Klien'],
      ['klien2@mail.com', 'Klien'],
    ];
    await qi.bulkInsert('users', users.map(([email, role]) => ({ email, password: hash, role, is_active: true, created_at: now, updated_at: now })));
    const [rows] = await qi.sequelize.query(`SELECT id_user, email FROM users WHERE email IN (${users.map(() => '?').join(',')})`, { replacements: users.map((u) => u[0]) });
    const id = Object.fromEntries(rows.map((r) => [r.email, r.id_user]));

    await qi.bulkInsert('psikolog', [
      { id_user: id['psikolog1@arofta.id'], nama_lengkap: 'Psikolog Contoh Satu, M.Psi., Psikolog', sipp: 'SIPP-DUMMY-001', spesialisasi: 'Psikologi Klinis Anak', pengalaman_tahun: 8, profil_singkat: 'Akun contoh untuk pengujian sistem.', created_at: now, updated_at: now },
      { id_user: id['psikolog2@arofta.id'], nama_lengkap: 'Psikolog Contoh Dua, M.Psi., Psikolog', sipp: 'SIPP-DUMMY-002', spesialisasi: 'Psikologi Industri & Organisasi', pengalaman_tahun: 5, profil_singkat: 'Akun contoh untuk pengujian sistem.', created_at: now, updated_at: now },
    ]);
    await qi.bulkInsert('klien', [
      { id_user: id['klien1@mail.com'], hubungan_akun: 'Diri Sendiri', nomor_rekam_psikologi: 'RP-DUMMY-00001', nama_lengkap: 'Klien Contoh Satu', jenis_kelamin: 'Laki-laki', tempat_lahir: 'Sukoharjo', tanggal_lahir: '1995-05-12', no_hp: '081200000001', agama: 'Islam', alamat_rumah: 'Kartasura, Sukoharjo', kewarganegaraan: 'Indonesia', suku_bangsa: 'Jawa', pendidikan_terakhir: 'S1', pekerjaan: 'Karyawan Swasta', status_pernikahan: 'Menikah', tahun_menikah: 2016, created_at: now, updated_at: now },
      { id_user: id['klien1@mail.com'], hubungan_akun: 'Anak', nomor_rekam_psikologi: 'RP-DUMMY-00002', nama_lengkap: 'Anak Contoh', jenis_kelamin: 'Perempuan', tempat_lahir: 'Sukoharjo', tanggal_lahir: '2017-03-20', agama: 'Islam', alamat_rumah: 'Kartasura, Sukoharjo', created_at: now, updated_at: now },
      { id_user: id['klien2@mail.com'], hubungan_akun: 'Diri Sendiri', nomor_rekam_psikologi: 'RP-DUMMY-00003', nama_lengkap: 'Klien Contoh Dua', jenis_kelamin: 'Perempuan', tempat_lahir: 'Surakarta', tanggal_lahir: '2000-11-02', no_hp: '081200000002', agama: 'Islam', alamat_rumah: 'Surakarta', kewarganegaraan: 'Indonesia', suku_bangsa: 'Jawa', pendidikan_terakhir: 'SMA', pekerjaan: 'Mahasiswa', status_pernikahan: 'Belum Menikah', created_at: now, updated_at: now },
    ]);

    // Bagian wajib Formulir Identitas Klien (A-B) contoh agar akun dummy dewasa langsung bisa memesan.
    // Profil anak sengaja dibiarkan belum lengkap (dipakai uji validasi Informasi Riwayat Anak).
    const [kl] = await qi.sequelize.query("SELECT id_klien, nomor_rekam_psikologi FROM klien WHERE nomor_rekam_psikologi LIKE 'RP-DUMMY-%'");
    const idKlien = Object.fromEntries(kl.map((k) => [k.nomor_rekam_psikologi, k.id_klien]));
    const ortu = (k, ayah, ibu) => [
      { id_klien: k, kategori: 'Ayah', status_hubungan: 'Kandung', nama: ayah, jenis_kelamin: 'Laki-laki', usia: '60', pendidikan: 'SMA', pekerjaan: 'Pensiunan', masih_hidup: true, urutan: 1 },
      { id_klien: k, kategori: 'Ibu', status_hubungan: 'Kandung', nama: ibu, jenis_kelamin: 'Perempuan', usia: '57', pendidikan: 'SMA', pekerjaan: 'Ibu rumah tangga', masih_hidup: true, urutan: 1 },
    ];
    await qi.bulkInsert('keluarga_klien', [
      ...ortu(idKlien['RP-DUMMY-00001'], 'Ayah Contoh Satu', 'Ibu Contoh Satu'),
      { id_klien: idKlien['RP-DUMMY-00001'], kategori: 'Pasangan', nama: 'Pasangan Contoh Satu', jenis_kelamin: 'Perempuan', usia: '30', pendidikan: 'S1', pekerjaan: 'Guru', masih_hidup: true, urutan: 1 },
      ...ortu(idKlien['RP-DUMMY-00003'], 'Ayah Contoh Dua', 'Ibu Contoh Dua'),
    ]);
    await qi.bulkInsert('intake_dewasa', ['RP-DUMMY-00001', 'RP-DUMMY-00003'].map((rm) => ({
      id_klien: idKlien[rm], pernyataan_benar: true, created_at: now, updated_at: now,
    })));

    const [psi] = await qi.sequelize.query('SELECT id_psikolog FROM psikolog ORDER BY id_psikolog');
    const slots = [];
    for (const p of psi) {
      for (let d = 1; d <= 14; d += 1) {
        // Slot konsultasi per jam (durasi 1 jam)
        for (const [mulai, selesai] of [['09:00:00', '10:00:00'], ['13:00:00', '14:00:00']]) {
          slots.push({ id_psikolog: p.id_psikolog, tanggal: addDays(d), jam_mulai: mulai, jam_selesai: selesai, tipe_sesi: 'Keduanya', status_slot: 'Tersedia', created_at: now });
        }
      }
    }
    await qi.bulkInsert('jadwal_psikolog', slots);
  },

  async down(queryInterface) {
    const emails = ['admin@arofta.id', 'psikolog1@arofta.id', 'psikolog2@arofta.id', 'klien1@mail.com', 'klien2@mail.com'];
    await queryInterface.bulkDelete('users', { email: emails }, {});
  },
};
