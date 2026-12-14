/**
 * Penyimpanan berkas hasil tes asesmen (storage/hasil-tes, tidak bisa diakses lewat URL statis).
 * Jenis file ditentukan dari isi (magic bytes), bukan dari nama/MIME kiriman browser.
 */
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');
const AppError = require('./AppError');
const { HASIL_TES } = require('../config/constants');

const DIR = path.join(env.storage.root, 'hasil-tes');

const SIGNATURE = [
  { ext: ['.pdf'], mime: 'application/pdf', cocok: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  { ext: ['.png'], mime: 'image/png', cocok: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: ['.jpg', '.jpeg'], mime: 'image/jpeg', cocok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: ['.docx'], mime: HASIL_TES.TIPE['.docx'][0], cocok: (b) => b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) },
  { ext: ['.doc'], mime: HASIL_TES.TIPE['.doc'][0], cocok: (b) => b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) },
];

/**
 * Memeriksa file dari multer (memori) dan menyimpannya. Mengembalikan kolom untuk tabel sesi_asesmen:
 * prefix 'hasil_tes' (unggahan klien) atau 'hasil_admin' (unggahan Admin).
 */
async function simpan(file, prefix = 'hasil_tes') {
  if (!file || !file.buffer || !file.buffer.length) throw AppError.badRequest('File hasil tes wajib diunggah');
  const ext = path.extname(file.originalname || '').toLowerCase();
  const jenis = SIGNATURE.find((s) => s.ext.includes(ext));
  if (!jenis || !jenis.cocok(file.buffer)) throw AppError.badRequest('Isi file tidak sesuai formatnya. Unggah PDF, PNG, JPG, atau Word yang valid');
  await fs.mkdir(DIR, { recursive: true });
  const nama = `hasil_${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext === '.jpeg' ? '.jpg' : ext}`;
  await fs.writeFile(path.join(DIR, nama), file.buffer);
  const namaAsli = path.basename(file.originalname).replace(/[^\w.\- ()]/g, '_').slice(0, 200);
  return { [`${prefix}_path`]: nama, [`${prefix}_nama`]: namaAsli, [`${prefix}_mime`]: jenis.mime, [`${prefix}_ukuran`]: file.buffer.length };
}

async function hapus(nama) {
  if (nama) await fs.unlink(path.join(DIR, path.basename(nama))).catch(() => {});
}

/** Lokasi file untuk diunduh lewat endpoint berotorisasi. */
async function lokasi(nama) {
  if (!nama) throw AppError.notFound('Hasil tes tidak ditemukan');
  const full = path.join(DIR, path.basename(nama));
  await fs.access(full).catch(() => { throw AppError.notFound('File hasil tes tidak ditemukan'); });
  return full;
}

module.exports = { simpan, hapus, lokasi };
