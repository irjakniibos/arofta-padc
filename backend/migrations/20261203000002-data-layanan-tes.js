'use strict';

/**
 * Migration data: merapikan layanan lama setelah kolom jenis_layanan ditambahkan (20261203000001).
 * Pada database yang sudah berisi data, semua layanan lama otomatis berjenis Konsultasi. Migration ini:
 * 1. Menambahkan layanan "Konsultasi hasil ..." (beserta template laporan dan tarif fee) bila belum ada.
 * 2. Memindahkan pesanan lama yang sudah ditangani psikolog dari layanan tes ke layanan konsultasinya,
 *    sehingga catatan klinis dan laporan hasilnya tetap tampil.
 * 3. Mengubah keempat layanan tes menjadi jenis Tes (tanpa template laporan dan tanpa tarif fee).
 * Pada database baru (layanan masih kosong) migration ini tidak melakukan apa pun; seeder yang mengisi layanan.
 */
const PASANGAN = [
  {
    tes: 'Tes Psikologi Anak',
    konsultasi: ['Konsultasi Hasil Tes Anak', 'Anak dan Remaja', 'Konsultasi dengan psikolog untuk membahas hasil tes psikologi anak.', 250000, 'Anak', 'TES_ANAK'],
  },
  {
    tes: 'Tes Minat Bakat & Penjurusan',
    konsultasi: ['Konsultasi Minat Bakat & Penjurusan', 'Anak dan Remaja', 'Konsultasi hasil tes minat bakat dan rekomendasi jurusan.', 250000, 'Dewasa', 'MINAT_BAKAT'],
  },
  {
    tes: 'Asesmen Rekrutmen Karyawan',
    konsultasi: ['Konsultasi Hasil Asesmen Rekrutmen', 'Industri', 'Konsultasi dan penyusunan laporan hasil asesmen rekrutmen.', 300000, 'Dewasa', 'REKRUTMEN'],
  },
  {
    tes: 'Psikotes Umum',
    konsultasi: ['Konsultasi Psikologi Umum', 'Masyarakat Umum', 'Konsultasi dengan psikolog untuk membahas hasil psikotes umum.', 250000, 'Dewasa', 'PSIKOLOGI_UMUM'],
  },
];
const FEE_KONSULTASI = ['Konseling sedang', 'Penyusunan HPP sedang'];

module.exports = {
  async up(queryInterface) {
    const db = queryInterface.sequelize;
    const satu = async (sql, replacements, transaction) => (await db.query(sql, { replacements, transaction }))[0][0];

    await db.transaction(async (t) => {
      for (const { tes, konsultasi } of PASANGAN) {
        const layananTes = await satu('SELECT id_layanan FROM layanan WHERE nama_layanan = ? LIMIT 1', [tes], t);
        if (!layananTes) continue;

        const [nama, kategori, deskripsi, harga, intake, kodeTemplate] = konsultasi;
        let layananKonsultasi = await satu('SELECT id_layanan FROM layanan WHERE nama_layanan = ? LIMIT 1', [nama], t);
        if (!layananKonsultasi) {
          const template = await satu('SELECT id_template FROM template_laporan WHERE kode = ? LIMIT 1', [kodeTemplate], t);
          await db.query(
            `INSERT INTO layanan (nama_layanan, jenis_layanan, kategori, deskripsi, harga, durasi_menit, jenis_intake, id_template, is_active, created_at, updated_at)
             VALUES (?, 'Konsultasi', ?, ?, ?, 60, ?, ?, 1, NOW(), NOW())`,
            { replacements: [nama, kategori, deskripsi, harga, intake, template ? template.id_template : null], transaction: t },
          );
          layananKonsultasi = await satu('SELECT id_layanan FROM layanan WHERE nama_layanan = ? LIMIT 1', [nama], t);
          for (const namaFee of FEE_KONSULTASI) {
            const fee = await satu('SELECT id_kategori_fee, nominal_default FROM kategori_fee WHERE nama_kategori = ? LIMIT 1', [namaFee], t);
            if (fee) {
              await db.query('INSERT INTO layanan_fee (id_layanan, id_kategori_fee, nominal) VALUES (?, ?, ?)',
                { replacements: [layananKonsultasi.id_layanan, fee.id_kategori_fee, fee.nominal_default], transaction: t });
            }
          }
        }

        // Pesanan lama yang punya psikolog adalah sesi konsultasi + laporan, bukan pesanan tes daring
        await db.query('UPDATE sesi_asesmen SET id_layanan = ? WHERE id_layanan = ? AND id_psikolog IS NOT NULL',
          { replacements: [layananKonsultasi.id_layanan, layananTes.id_layanan], transaction: t });
        await db.query("UPDATE layanan SET jenis_layanan = 'Tes', id_template = NULL, updated_at = NOW() WHERE id_layanan = ?",
          { replacements: [layananTes.id_layanan], transaction: t });
        await db.query('DELETE FROM layanan_fee WHERE id_layanan = ?', { replacements: [layananTes.id_layanan], transaction: t });
      }
    });
  },

  // Perubahan data tidak dibalik otomatis: pesanan yang dipindah tetap berada di layanan konsultasinya.
  async down() {},
};
