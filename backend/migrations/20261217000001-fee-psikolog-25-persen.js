'use strict';

/**
 * Migration data: pembagian harga layanan konsultasi 75% AROFTA dan 25% psikolog (dari klien, 17 Des 2026).
 * Hanya mengganti nilai bawaan lama (75). Nilai yang sudah diubah Admin di menu Pengaturan dibiarkan,
 * dan fee yang sudah tercatat tidak dihitung ulang.
 */
const ganti = (queryInterface, dari, ke) => queryInterface.sequelize.query(
  "UPDATE pengaturan SET nilai = :ke, updated_at = NOW() WHERE kunci = 'persen_fee_psikolog' AND nilai = :dari",
  { replacements: { dari, ke } },
);

module.exports = {
  async up(queryInterface) { await ganti(queryInterface, '75', '25'); },
  async down(queryInterface) { await ganti(queryInterface, '25', '75'); },
};
