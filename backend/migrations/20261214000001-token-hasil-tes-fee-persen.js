'use strict';

/**
 * Migration: penggabungan fitur versi Dian (14 Des 2026).
 * - sesi_asesmen : token + tautan + instruksi tes yang diisi Admin (tampil di dashboard klien),
 *                  file hasil tes yang diunggah Admin pada pesanan Tes.
 * - pengaturan   : persen_fee_psikolog (fee psikolog = persentase harga layanan, bawaan 75%);
 *                  batas_bayar_jam bawaan lama 24 menjadi 1 (batas klien mengirim konfirmasi WhatsApp).
 * Kolom akses_tes_dikirim_at (sudah ada) dipakai sebagai waktu token dikirim.
 */
module.exports = {
  async up(queryInterface) {
    const q = (sql) => queryInterface.sequelize.query(sql);
    await q(`ALTER TABLE sesi_asesmen
      ADD COLUMN token_tes VARCHAR(255) NULL COMMENT 'Kode token tes dari Admin' AFTER akses_tes_dikirim_at,
      ADD COLUMN url_tes VARCHAR(512) NULL COMMENT 'Tautan web tes pihak ketiga' AFTER token_tes,
      ADD COLUMN instruksi_tes TEXT NULL AFTER url_tes,
      ADD COLUMN hasil_admin_path VARCHAR(255) NULL COMMENT 'File hasil tes yang diunggah Admin' AFTER hasil_tes_ukuran,
      ADD COLUMN hasil_admin_nama VARCHAR(255) NULL AFTER hasil_admin_path,
      ADD COLUMN hasil_admin_mime VARCHAR(100) NULL AFTER hasil_admin_nama,
      ADD COLUMN hasil_admin_ukuran INT NULL AFTER hasil_admin_mime,
      ADD COLUMN hasil_admin_catatan TEXT NULL AFTER hasil_admin_ukuran,
      ADD COLUMN hasil_admin_at DATETIME NULL AFTER hasil_admin_catatan`);
    await queryInterface.bulkInsert('pengaturan', [{
      kunci: 'persen_fee_psikolog', nilai: '75', keterangan: 'Bagian psikolog dari harga layanan konsultasi (persen); sisanya milik perusahaan', is_public: false, updated_at: new Date(),
    }], { ignoreDuplicates: true });
    await q("UPDATE pengaturan SET nilai = '1', keterangan = 'Batas waktu konfirmasi pembayaran setelah pesan (jam)' WHERE kunci = 'batas_bayar_jam' AND nilai = '24'");
  },

  async down(queryInterface) {
    const q = (sql) => queryInterface.sequelize.query(sql);
    await q("UPDATE pengaturan SET nilai = '24' WHERE kunci = 'batas_bayar_jam' AND nilai = '1'");
    await queryInterface.bulkDelete('pengaturan', { kunci: 'persen_fee_psikolog' });
    await q(`ALTER TABLE sesi_asesmen
      DROP COLUMN hasil_admin_at, DROP COLUMN hasil_admin_catatan, DROP COLUMN hasil_admin_ukuran, DROP COLUMN hasil_admin_mime,
      DROP COLUMN hasil_admin_nama, DROP COLUMN hasil_admin_path, DROP COLUMN instruksi_tes, DROP COLUMN url_tes, DROP COLUMN token_tes`);
  },
};
