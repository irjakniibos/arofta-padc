'use strict';

/**
 * Migration: dua alur layanan hasil revisi klien (Desember 2026).
 * - layanan      : jenis_layanan Tes (tes asesmen di aplikasi pihak ketiga, tanpa jadwal & psikolog)
 *                  atau Konsultasi (pilih jadwal per jam + psikolog).
 * - sesi_asesmen : id_psikolog, waktu, tipe_sesi boleh kosong untuk pesanan Tes;
 *                  akses_tes_dikirim_at = waktu admin menandai link + kode token sudah dikirim via WhatsApp;
 *                  terkait_tes + berkas hasil tes yang wajib diunggah klien bila konsultasi terkait tes asesmen.
 */
module.exports = {
  async up(queryInterface) {
    const q = (sql) => queryInterface.sequelize.query(sql);
    await q(`ALTER TABLE layanan
      ADD COLUMN jenis_layanan ENUM('Tes','Konsultasi') NOT NULL DEFAULT 'Konsultasi' AFTER kategori,
      ADD INDEX idx_layanan_jenis (jenis_layanan, is_active)`);
    await q(`ALTER TABLE sesi_asesmen
      MODIFY id_psikolog INT NULL COMMENT 'NULL = pesanan Tes (tanpa psikolog)',
      MODIFY waktu TIME NULL COMMENT 'NULL = pesanan Tes (tanpa jam sesi)',
      MODIFY tipe_sesi ENUM('Online','Offline') NULL,
      ADD COLUMN akses_tes_dikirim_at DATETIME NULL COMMENT 'Link + kode token tes dikirim admin via WhatsApp' AFTER reminder_terkirim,
      ADD COLUMN terkait_tes BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Konsultasi lanjutan dari hasil tes asesmen' AFTER akses_tes_dikirim_at,
      ADD COLUMN hasil_tes_path VARCHAR(255) NULL AFTER terkait_tes,
      ADD COLUMN hasil_tes_nama VARCHAR(255) NULL AFTER hasil_tes_path,
      ADD COLUMN hasil_tes_mime VARCHAR(100) NULL AFTER hasil_tes_nama,
      ADD COLUMN hasil_tes_ukuran INT NULL AFTER hasil_tes_mime`);
  },

  async down(queryInterface) {
    const q = (sql) => queryInterface.sequelize.query(sql);
    await q(`ALTER TABLE sesi_asesmen
      DROP COLUMN hasil_tes_ukuran, DROP COLUMN hasil_tes_mime, DROP COLUMN hasil_tes_nama, DROP COLUMN hasil_tes_path,
      DROP COLUMN terkait_tes, DROP COLUMN akses_tes_dikirim_at`);
    // id_psikolog/waktu/tipe_sesi sengaja tetap boleh NULL: pesanan Tes yang sudah ada tidak bisa diberi psikolog/jam.
    await q('ALTER TABLE layanan DROP INDEX idx_layanan_jenis, DROP COLUMN jenis_layanan');
  },
};
