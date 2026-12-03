/**
 * Upload berkas hasil tes asesmen saat klien memesan konsultasi lanjutan:
 * PDF, PNG, JPG, atau Word (.doc/.docx), maksimal 5 MB, 1 file pada field "hasil_tes".
 * Disimpan di memori dulu; isi file (magic bytes) diperiksa di service sebelum ditulis ke storage privat.
 */
const multer = require('multer');
const path = require('path');
const AppError = require('../utils/AppError');
const { HASIL_TES } = require('../config/constants');

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: HASIL_TES.MAX_BYTES, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!HASIL_TES.TIPE[ext]) return cb(AppError.badRequest('Format hasil tes harus PDF, PNG, JPG, atau Word (.doc/.docx)'));
    return cb(null, true);
  },
}).single('hasil_tes');

module.exports = (req, res, next) => uploader(req, res, (err) => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError('Ukuran file hasil tes maksimal 5 MB', 413));
  if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
    return next(AppError.badRequest('Unggah satu file hasil tes pada field "hasil_tes"'));
  }
  return next(err);
});
