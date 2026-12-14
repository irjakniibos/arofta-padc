'use strict';

/**
 * Migration data: pembayaran tidak lagi bisa ditolak di web (kekurangan transfer dibicarakan di WhatsApp,
 * admin cukup menandai Lunas). Tagihan lama berstatus Ditolak / Menunggu Verifikasi pada pesanan yang masih aktif
 * dikembalikan ke Menunggu Pembayaran. Batas bayar yang sudah lewat diberi tambahan 24 jam agar tidak langsung
 * dibatalkan otomatis.
 * Nilai ENUM tetap dipertahankan supaya data historis (pesanan batal/selesai) tidak berubah.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      UPDATE pembayaran p JOIN sesi_asesmen s ON s.id_sesi = p.id_sesi
      SET p.status_pembayaran = 'Menunggu Pembayaran',
          p.batas_bayar = GREATEST(COALESCE(p.batas_bayar, NOW()), NOW() + INTERVAL 24 HOUR)
      WHERE p.status_pembayaran IN ('Ditolak', 'Menunggu Verifikasi') AND s.status_asesmen = 'Terdaftar'`);
  },

  async down() {},
};
