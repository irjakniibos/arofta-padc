'use strict';

/**
 * Migration data: email, WhatsApp, dan rekening resmi AROFTA PADC (dari klien, 15 Des 2026).
 * Hanya untuk database yang sudah berisi pengaturan; database baru mendapat nilai yang sama dari seeder master data.
 * Setelah ini nilainya tetap bisa diubah Admin di menu Pengaturan.
 */
const NILAI = [
  ['bank_nama', 'BNI', 'Nama bank tujuan transfer'],
  ['bank_no_rekening', '2016545670', 'Nomor rekening tujuan transfer'],
  ['bank_atas_nama', 'CV AROFTA DEVELOPMENT CENTER', 'Nama pemilik rekening'],
  ['kontak_whatsapp', '082228885529', 'Nomor WhatsApp admin (konfirmasi pembayaran & layanan mendesak)'],
  ['email_lembaga', 'aroftapadc.ti@gmail.com', 'Email resmi lembaga'],
];

module.exports = {
  async up(queryInterface) {
    const q = (sql, replacements) => queryInterface.sequelize.query(sql, { replacements });
    const [[{ n }]] = await q('SELECT COUNT(*) AS n FROM pengaturan');
    if (!Number(n)) return;
    for (const [kunci, nilai, keterangan] of NILAI) {
      await q(`INSERT INTO pengaturan (kunci, nilai, keterangan, is_public, updated_at) VALUES (:kunci, :nilai, :keterangan, 1, NOW())
        ON DUPLICATE KEY UPDATE nilai = :nilai, keterangan = :keterangan, updated_at = NOW()`, { kunci, nilai, keterangan });
    }
  },

  // Nilai lama berbeda di tiap database, jadi tidak dikembalikan
  async down() {},
};
