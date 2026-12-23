'use strict';

/**
 * Migration data: pembagian harga layanan konsultasi 25% AROFTA dan 75% psikolog (kabar dari klien, 23 Des 2026).
 * Hanya mengganti nilai bawaan sebelumnya (25). Nilai lain yang sudah diubah Admin di menu Pengaturan dibiarkan,
 * dan fee yang sudah tercatat tidak dihitung ulang.
 */
const ganti = (queryInterface, dari, ke) => queryInterface.sequelize.query(
  "UPDATE pengaturan SET nilai = :ke, updated_at = NOW() WHERE kunci = 'persen_fee_psikolog' AND nilai = :dari",
  { replacements: { dari, ke } },
);

module.exports = {
  async up(queryInterface) { await ganti(queryInterface, '25', '75'); },
  async down(queryInterface) { await ganti(queryInterface, '75', '25'); },
};
