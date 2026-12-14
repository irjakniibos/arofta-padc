const router = require('express').Router();
const { slotTersedia } = require('../validators/common');
const { query } = require('express-validator');
const c = require('../controllers/public.controller');
const validate = require('../middlewares/validate');
const { idParam } = require('../validators/common');
const { KATEGORI_LAYANAN } = require('../config/constants');
const h = require('../utils/asyncHandler');

router.get('/layanan', validate([query('kategori').optional().isIn(KATEGORI_LAYANAN), query('jenis_layanan').optional().isIn(['Tes', 'Konsultasi'])]), h(c.listLayanan));
router.get('/layanan/:id', validate([idParam()]), h(c.getLayanan));
router.get('/psikolog', h(c.listPsikolog));
// (\\d+) agar tidak bentrok dengan route /psikolog/dashboard dsb. milik role Psikolog
router.get('/psikolog/:id(\\d+)', validate([idParam()]), h(c.getPsikolog));
router.get('/psikolog/:id(\\d+)/ulasan', validate([idParam(), query('page').optional().isInt({ min: 1 }).toInt(), query('limit').optional().isInt({ min: 1, max: 50 }).toInt()]), h(c.ulasanPsikolog));
router.get('/psikolog/:id(\\d+)/foto', validate([idParam()]), h(c.fotoPsikolog));

router.get('/jadwal/kalender', validate([
  query('bulan').optional().isInt({ min: 1, max: 12 }).toInt(),
  query('tahun').optional().isInt({ min: 2020, max: 2100 }).toInt(),
  query('id_psikolog').optional().isInt({ min: 1 }).toInt(),
  query('tipe_sesi').optional().isIn(['Online', 'Offline']),
]), h(c.kalender));
router.get('/jadwal/tersedia', validate(slotTersedia), h(c.jadwalTersedia));
router.get('/info-pembayaran', h(c.infoPembayaran));
router.get('/info-lembaga', h(c.infoLembaga));

module.exports = router;
