/**
 * Pengelolaan sesi/pesanan: monitoring status (KF-05/06), alokasi psikolog (KF-03), perubahan status,
 * fee otomatis (persentase harga layanan), tautan Zoom/lokasi sesi (KF-15..17), token + tautan tes dan
 * file hasil tes dari Admin pada pesanan Tes, serta unduhan hasil tes asesmen.
 */
const { Op } = require('sequelize');
const {
  sequelize, SesiAsesmen, Klien, Layanan, Psikolog, Pembayaran, LaporanAsesmen, JadwalPsikolog, RekapFee,
  AnamnesisSesi, ObservasiMental, CatatanSoap, KategoriFee,
} = require('../models');
const {
  STATUS_SESI, TRANSISI_SESI, STATUS_BAYAR, STATUS_SLOT, TIPE_SESI, TIPE_NOTIF, JENIS_LAYANAN, SETTING, FEE_PSIKOLOG,
} = require('../config/constants');
const berkasHasilTes = require('../utils/berkasHasilTes');
const AppError = require('../utils/AppError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { formatTanggalIndo, combineDateTime } = require('../utils/date');
const klienService = require('./klien.service');
const notif = require('./notifikasi.service');
const booking = require('./booking.service');
const pengaturan = require('./pengaturan.service');
const env = require('../config/env');

// Tombol di email menuju dashboard klien (bila FRONTEND_URL diatur)
const ctaKlien = (idSesi, label = 'Buka pesanan') => (env.frontendUrl ? { label, url: `${env.frontendUrl}/klien/sesi/${idSesi}` } : null);

const LIST_INCLUDE = [
  { model: Klien, as: 'klien', attributes: ['id_klien', 'nama_lengkap', 'nomor_rekam_psikologi'] },
  { model: Layanan, as: 'layanan', attributes: ['id_layanan', 'nama_layanan', 'kategori', 'jenis_layanan'] },
  { model: Psikolog, as: 'psikolog', attributes: ['id_psikolog', 'nama_lengkap'] },
  { model: Pembayaran, as: 'pembayaran', attributes: ['id_pembayaran', 'status_pembayaran', 'total_bayar'] },
  { model: LaporanAsesmen, as: 'laporan', attributes: ['id_laporan', 'status_laporan'] },
];

function buildWhere(query) {
  const where = {};
  if (query.status) where.status_asesmen = query.status;
  if (query.tipe_sesi) where.tipe_sesi = query.tipe_sesi;
  if (query.id_psikolog) where.id_psikolog = query.id_psikolog;
  if (query.id_layanan) where.id_layanan = query.id_layanan;
  if (query.jenis_layanan) where['$layanan.jenis_layanan$'] = query.jenis_layanan;
  if (query.dari || query.sampai) {
    where.tanggal = {};
    if (query.dari) where.tanggal[Op.gte] = query.dari;
    if (query.sampai) where.tanggal[Op.lte] = query.sampai;
  }
  if (query.q) {
    where[Op.or] = [
      { kode_booking: { [Op.like]: `%${query.q}%` } },
      { '$klien.nama_lengkap$': { [Op.like]: `%${query.q}%` } },
    ];
  }
  return where;
}

async function list(query, scope = {}) {
  const pg = getPagination(query);
  const where = { ...buildWhere(query), ...scope };
  const include = LIST_INCLUDE.map((i) => {
    if (i.as === 'pembayaran' && query.status_pembayaran) return { ...i, where: { status_pembayaran: query.status_pembayaran } };
    return i;
  });
  const { rows, count } = await SesiAsesmen.findAndCountAll({
    where,
    attributes: ['id_sesi', 'kode_booking', 'tanggal', 'waktu', 'tipe_sesi', 'status_asesmen', 'terkait_tes', 'akses_tes_dikirim_at', 'hasil_admin_at', 'created_at'],
    include,
    // Terbaru di atas (jadwal terjauh lebih dulu bila diurutkan per jadwal)
    order: query.urut === 'terbaru' ? [['created_at', 'DESC']] : [['tanggal', 'DESC'], ['waktu', 'DESC'], ['id_sesi', 'DESC']],
    limit: pg.limit,
    offset: pg.offset,
    distinct: true,
    subQuery: false,
  });
  return { rows: rows.map((r) => { const d = r.toJSON(); return { ...d, tahap_tes: booking.tahapTes(d) }; }), meta: buildMeta(pg, count) };
}

async function ringkasanStatus(scope = {}) {
  const rows = await SesiAsesmen.findAll({
    where: scope,
    attributes: ['status_asesmen', [sequelize.fn('COUNT', sequelize.col('id_sesi')), 'jumlah']],
    group: ['status_asesmen'],
    raw: true,
  });
  const out = Object.fromEntries(Object.values(STATUS_SESI).map((s) => [s, 0]));
  rows.forEach((r) => { out[r.status_asesmen] = Number(r.jumlah); });
  return out;
}

async function findSesi(idSesi, scope = {}) {
  const s = await SesiAsesmen.findOne({ where: { id_sesi: idSesi, ...scope } });
  if (!s) throw AppError.notFound('Sesi tidak ditemukan');
  return s;
}

async function detail(idSesi, scope = {}) {
  const s = await findSesi(idSesi, scope);
  const sesi = await SesiAsesmen.findByPk(s.id_sesi, {
    include: [
      ...LIST_INCLUDE.filter((i) => !['klien', 'pembayaran', 'layanan'].includes(i.as)),
      { model: Layanan, as: 'layanan', attributes: ['id_layanan', 'nama_layanan', 'kategori', 'jenis_layanan', 'jenis_intake'] },
      { model: Pembayaran, as: 'pembayaran' },
      { model: AnamnesisSesi, as: 'anamnesis' },
      { model: ObservasiMental, as: 'observasi' },
      { model: CatatanSoap, as: 'soap' },
    ],
  });
  const data = booking.rapikanHasilTes(sesi.toJSON());
  data.tahap_tes = booking.tahapTes(data);
  data.klien = await klienService.getDetailLengkap(sesi.id_klien);
  // Nomor WhatsApp untuk tombol kirim dari admin: nomor profil, atau nomor pemilik akun (profil anak)
  let hp = data.klien.no_hp;
  if (!hp && data.klien.id_user) {
    const utama = await Klien.findOne({ where: { id_user: data.klien.id_user, hubungan_akun: 'Diri Sendiri' }, attributes: ['no_hp'] });
    hp = utama && utama.no_hp;
  }
  data.kontak_klien = hp || null;
  data.riwayat_sesi_klien = await klienService.riwayatSesi(sesi.id_klien);
  // File hasil tes dari Admin pada pesanan Tes klien yang sama (dapat diunduh psikolog penangani konsultasi)
  data.hasil_tes_admin = sesi.id_psikolog ? await hasilAdminKlien(sesi.id_klien) : [];
  return data;
}

async function hasilAdminKlien(idKlien) {
  const rows = await SesiAsesmen.findAll({
    where: { id_klien: idKlien, hasil_admin_path: { [Op.ne]: null } },
    attributes: ['id_sesi', 'kode_booking', 'hasil_admin_nama', 'hasil_admin_catatan', 'hasil_admin_at'],
    include: [{ model: Layanan, as: 'layanan', attributes: ['nama_layanan'] }],
    order: [['hasil_admin_at', 'DESC']],
    limit: 20,
  });
  return rows.map((r) => r.toJSON());
}

/**
 * Membuat rekap fee psikolog saat sesi selesai: persentase (bawaan 75%) dari harga layanan, sisanya milik perusahaan.
 * Dasar perhitungan adalah harga layanan saat pemesanan, sehingga diskon dari Admin tidak mengurangi fee psikolog.
 */
async function hitungFee(hargaLayanan) {
  const persen = await pengaturan.getNumber(SETTING.PERSEN_FEE_PSIKOLOG, FEE_PSIKOLOG.PERSEN_DEFAULT);
  return { persen, nominal: Math.round((Number(hargaLayanan) * persen) / 100) };
}

async function buatFee(sesi, t) {
  if (!sesi.id_psikolog) return 0; // pesanan Tes tidak melibatkan psikolog
  const bayar = sesi.pembayaran || await Pembayaran.findOne({ where: { id_sesi: sesi.id_sesi }, attributes: ['harga_layanan'], transaction: t });
  const harga = (bayar && bayar.harga_layanan) ?? (await Layanan.findByPk(sesi.id_layanan, { attributes: ['harga'], transaction: t })).harga;
  const { persen, nominal } = await hitungFee(harga);
  const [kategori] = await KategoriFee.findOrCreate({
    where: { nama_kategori: FEE_PSIKOLOG.KATEGORI },
    defaults: { nominal_default: 0, is_active: false, keterangan: 'Kategori sistem: fee = persentase dari harga layanan konsultasi' },
    transaction: t,
  });
  const [row, baru] = await RekapFee.findOrCreate({
    where: { id_sesi: sesi.id_sesi, id_kategori_fee: kategori.id_kategori_fee },
    defaults: { id_psikolog: sesi.id_psikolog, nominal_fee: nominal, catatan: `${persen}% dari harga layanan ${booking.rupiah(harga)}` },
    transaction: t,
  });
  return baru ? nominal : Number(row.nominal_fee);
}

async function ubahStatus(idSesi, statusBaru, scope = {}, alasan = null) {
  return sequelize.transaction(async (t) => {
    const sesi = await SesiAsesmen.findOne({
      where: { id_sesi: idSesi, ...scope },
      include: [
        { model: Pembayaran, as: 'pembayaran' },
        { model: Klien, as: 'klien', attributes: ['id_user', 'nama_lengkap'] },
        { model: Psikolog, as: 'psikolog', attributes: ['id_user'] },
        { model: Layanan, as: 'layanan', attributes: ['nama_layanan'] },
      ],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!sesi) throw AppError.notFound('Sesi tidak ditemukan');
    if (!sesi.id_psikolog && statusBaru !== STATUS_SESI.BATAL) {
      throw AppError.conflict('Pesanan tes diproses lewat pengiriman token dan unggah hasil tes');
    }
    const allowed = TRANSISI_SESI[sesi.status_asesmen] || [];
    if (!allowed.includes(statusBaru)) throw AppError.conflict(`Status ${sesi.status_asesmen} tidak dapat diubah menjadi ${statusBaru}`);

    if (statusBaru === STATUS_SESI.BATAL) {
      await booking.batalkan(sesi, alasan || 'Dibatalkan oleh admin', t);
      await notif.kirim({
        idUser: sesi.klien.id_user, idSesi, tipe: TIPE_NOTIF.JADWAL, transaction: t,
        judul: `Sesi ${sesi.kode_booking} dibatalkan`,
        pesan: `Sesi ${sesi.layanan.nama_layanan} dibatalkan. Alasan: ${alasan || '-'}. Hubungi admin untuk penjadwalan ulang atau pengembalian dana.`,
      });
      if (sesi.psikolog) {
        await notif.kirim({ idUser: sesi.psikolog.id_user, idSesi, tipe: TIPE_NOTIF.JADWAL, transaction: t, judul: `Sesi ${sesi.kode_booking} dibatalkan`, pesan: `Alasan: ${alasan || '-'}` });
      }
      return { status_asesmen: STATUS_SESI.BATAL };
    }

    if (!sesi.pembayaran || sesi.pembayaran.status_pembayaran !== STATUS_BAYAR.LUNAS) {
      throw AppError.conflict('Sesi belum dapat dimulai karena pembayaran belum lunas');
    }
    if (statusBaru === STATUS_SESI.BERJALAN && combineDateTime(sesi.tanggal, sesi.waktu) > new Date(Date.now() + 60 * 60000)) {
      throw AppError.conflict('Sesi baru dapat dimulai maksimal 1 jam sebelum jadwal');
    }

    await sesi.update({ status_asesmen: statusBaru }, { transaction: t });
    let totalFee = 0;
    if (statusBaru === STATUS_SESI.SELESAI) {
      totalFee = await buatFee(sesi, t);
      await notif.kirim({
        idUser: sesi.psikolog.id_user, idSesi, tipe: TIPE_NOTIF.FEE, transaction: t,
        judul: `Fee sesi ${sesi.kode_booking} tercatat`,
        pesan: `Fee sebesar ${booking.rupiah(totalFee)} tercatat dan menunggu pencairan oleh Direksi.`,
      });
    }
    return { status_asesmen: statusBaru, total_fee: totalFee };
  });
}

/** Admin mengalokasikan/mengganti psikolog dan slot jadwal sesi (KF-03). */
async function alokasi(idSesi, { id_jadwal: idJadwal }) {
  await sequelize.transaction(async (t) => {
    const sesi = await SesiAsesmen.findByPk(idSesi, {
      include: [{ model: Klien, as: 'klien', attributes: ['id_user'] }, { model: Psikolog, as: 'psikolog', attributes: ['id_user'] }],
      transaction: t, lock: t.LOCK.UPDATE,
    });
    if (!sesi) throw AppError.notFound('Sesi tidak ditemukan');
    if (!sesi.id_psikolog) throw AppError.badRequest('Pesanan tes tidak memiliki jadwal sesi');
    if (sesi.status_asesmen !== STATUS_SESI.TERDAFTAR) throw AppError.conflict('Hanya sesi berstatus Terdaftar yang dapat dijadwalkan ulang');
    const slot = await JadwalPsikolog.findByPk(idJadwal, { transaction: t, lock: t.LOCK.UPDATE, include: [{ model: Psikolog, as: 'psikolog', attributes: ['id_user', 'nama_lengkap'] }] });
    if (!slot || slot.status_slot !== STATUS_SLOT.TERSEDIA) throw AppError.conflict('Slot tujuan tidak tersedia');
    if (combineDateTime(slot.tanggal, slot.jam_mulai) <= new Date()) throw AppError.badRequest('Slot tujuan sudah lewat');
    if (slot.tipe_sesi !== TIPE_SESI.KEDUANYA && slot.tipe_sesi !== sesi.tipe_sesi) throw AppError.badRequest(`Slot tujuan hanya untuk sesi ${slot.tipe_sesi}`);

    if (sesi.id_jadwal) await JadwalPsikolog.update({ status_slot: STATUS_SLOT.TERSEDIA }, { where: { id_jadwal: sesi.id_jadwal }, transaction: t });
    const psikologLama = sesi.psikolog.id_user;
    await sesi.update({ id_jadwal: null }, { transaction: t });
    await sesi.update({ id_jadwal: slot.id_jadwal, id_psikolog: slot.id_psikolog, tanggal: slot.tanggal, waktu: slot.jam_mulai, reminder_terkirim: false }, { transaction: t });
    await slot.update({ status_slot: STATUS_SLOT.DIPESAN }, { transaction: t });

    const jadwal = `${formatTanggalIndo(slot.tanggal)} pukul ${String(slot.jam_mulai).slice(0, 5)} WIB`;
    await notif.kirim({ idUser: sesi.klien.id_user, idSesi, tipe: TIPE_NOTIF.JADWAL, transaction: t, judul: `Perubahan jadwal sesi ${sesi.kode_booking}`, pesan: `Jadwal sesi Anda menjadi ${jadwal} bersama ${slot.psikolog.nama_lengkap}.` });
    await notif.kirim({ idUser: slot.psikolog.id_user, idSesi, tipe: TIPE_NOTIF.JADWAL, transaction: t, judul: `Penugasan sesi ${sesi.kode_booking}`, pesan: `Anda ditugaskan pada sesi ${jadwal}.` });
    if (psikologLama !== slot.psikolog.id_user) {
      await notif.kirim({ idUser: psikologLama, idSesi, tipe: TIPE_NOTIF.JADWAL, transaction: t, judul: `Sesi ${sesi.kode_booking} dialihkan`, pesan: 'Sesi ini dialihkan ke psikolog lain oleh admin.' });
    }
  });
  return detail(idSesi);
}

async function sesiTes(idSesi, t) {
  const sesi = await SesiAsesmen.findByPk(idSesi, {
    include: [
      { model: Pembayaran, as: 'pembayaran', attributes: ['status_pembayaran'] },
      { model: Klien, as: 'klien', attributes: ['id_user', 'nama_lengkap'] },
      { model: Layanan, as: 'layanan', attributes: ['nama_layanan', 'jenis_layanan'] },
    ],
    transaction: t, lock: t.LOCK.UPDATE,
  });
  if (!sesi) throw AppError.notFound('Pesanan tidak ditemukan');
  if (sesi.layanan.jenis_layanan !== JENIS_LAYANAN.TES) throw AppError.badRequest('Hanya untuk pesanan layanan tes');
  if (sesi.status_asesmen === STATUS_SESI.BATAL) throw AppError.conflict('Pesanan sudah dibatalkan');
  if (!sesi.pembayaran || sesi.pembayaran.status_pembayaran !== STATUS_BAYAR.LUNAS) {
    throw AppError.conflict('Tandai pembayaran Lunas terlebih dahulu');
  }
  return sesi;
}

/**
 * Admin mengisi token + tautan tes (dan instruksi). Tampil di dashboard klien dan dikirim lewat email;
 * Admin juga bisa meneruskannya lewat WhatsApp. Status menjadi Berjalan (token dikirim). Boleh diperbarui.
 */
async function kirimToken(idSesi, data) {
  await sequelize.transaction(async (t) => {
    const sesi = await sesiTes(idSesi, t);
    if (sesi.status_asesmen === STATUS_SESI.SELESAI) throw AppError.conflict('Pesanan tes sudah selesai');
    const pertama = !sesi.akses_tes_dikirim_at;
    await sesi.update({
      token_tes: data.token_tes,
      url_tes: data.url_tes || null,
      instruksi_tes: data.instruksi_tes || null,
      akses_tes_dikirim_at: new Date(),
      status_asesmen: STATUS_SESI.BERJALAN,
    }, { transaction: t });
    await notif.kirim({
      idUser: sesi.klien.id_user, idSesi, tipe: TIPE_NOTIF.TAUTAN, transaction: t,
      judul: `${pertama ? 'Token' : 'Pembaruan token'} tes ${sesi.kode_booking}`,
      pesan: `Token dan tautan ${sesi.layanan.nama_layanan} sudah tersedia di halaman pesanan Anda.\n`
        + `Kode token: ${data.token_tes}${data.url_tes ? `\nTautan tes: ${data.url_tes}` : ''}${data.instruksi_tes ? `\n${data.instruksi_tes}` : ''}`,
      cta: data.url_tes ? { label: 'Buka web tes', url: data.url_tes } : ctaKlien(idSesi),
    });
  });
  return detail(idSesi);
}

/** Admin mengunggah file hasil tes pada pesanan Tes; pesanan menjadi Selesai dan klien diberi tahu. */
async function unggahHasilAdmin(idSesi, file, catatan) {
  const berkas = await berkasHasilTes.simpan(file, 'hasil_admin');
  let lama = null;
  try {
    await sequelize.transaction(async (t) => {
      const sesi = await sesiTes(idSesi, t);
      lama = sesi.hasil_admin_path;
      await sesi.update({
        ...berkas, hasil_admin_catatan: catatan || null, hasil_admin_at: new Date(), status_asesmen: STATUS_SESI.SELESAI,
      }, { transaction: t });
      await notif.kirim({
        idUser: sesi.klien.id_user, idSesi, tipe: TIPE_NOTIF.LAPORAN, transaction: t,
        judul: `Hasil tes ${sesi.kode_booking} tersedia`,
        pesan: `File hasil ${sesi.layanan.nama_layanan} sudah dapat diunduh di halaman pesanan Anda.${catatan ? `\nCatatan: ${catatan}` : ''}\n`
          + 'Bila ingin membahas hasilnya bersama psikolog, pesan layanan konsultasi.',
        cta: ctaKlien(idSesi, 'Unduh hasil tes'),
      });
    });
  } catch (e) {
    await berkasHasilTes.hapus(berkas.hasil_admin_path);
    throw e;
  }
  if (lama && lama !== berkas.hasil_admin_path) await berkasHasilTes.hapus(lama);
  return detail(idSesi);
}

/** Admin menandai pesanan Tes selesai tanpa mengunggah file (mis. hasil cukup dikirim lewat WhatsApp). */
async function selesaiTes(idSesi) {
  await sequelize.transaction(async (t) => {
    const sesi = await sesiTes(idSesi, t);
    if (sesi.status_asesmen !== STATUS_SESI.BERJALAN) throw AppError.conflict('Kirim token tes terlebih dahulu sebelum menandai selesai');
    await sesi.update({ status_asesmen: STATUS_SESI.SELESAI }, { transaction: t });
    await notif.kirim({
      idUser: sesi.klien.id_user, idSesi, tipe: TIPE_NOTIF.JADWAL, transaction: t,
      judul: `Pesanan tes ${sesi.kode_booking} selesai`,
      pesan: `Pesanan ${sesi.layanan.nama_layanan} telah selesai. Bila ingin membahas hasilnya bersama psikolog, pesan layanan konsultasi.`,
    });
  });
  return detail(idSesi);
}

/** Admin menginput tautan Zoom (online) atau lokasi ruangan (offline); tampil di dashboard dan dikirim ke klien & psikolog. */
async function setTautan(idSesi, data) {
  const sesi = await SesiAsesmen.findByPk(idSesi, {
    include: [
      { model: Pembayaran, as: 'pembayaran', attributes: ['status_pembayaran'] },
      { model: Klien, as: 'klien', attributes: ['id_user'] },
      { model: Psikolog, as: 'psikolog', attributes: ['id_user'] },
      { model: Layanan, as: 'layanan', attributes: ['nama_layanan'] },
    ],
  });
  if (!sesi) throw AppError.notFound('Sesi tidak ditemukan');
  if (!sesi.id_psikolog) throw AppError.badRequest('Pesanan tes tidak memiliki sesi');
  if ([STATUS_SESI.SELESAI, STATUS_SESI.BATAL].includes(sesi.status_asesmen)) throw AppError.conflict('Sesi sudah selesai/batal');
  if (!sesi.pembayaran || sesi.pembayaran.status_pembayaran !== STATUS_BAYAR.LUNAS) throw AppError.conflict('Tautan/lokasi diisi setelah pembayaran lunas');

  const online = sesi.tipe_sesi === TIPE_SESI.ONLINE;
  const values = {};
  if (online) {
    if (!data.tautan_zoom) throw AppError.badRequest('Tautan sesi daring wajib diisi untuk sesi Online');
    values.tautan_zoom = data.tautan_zoom;
  } else {
    if (!data.lokasi_ruangan) throw AppError.badRequest('Lokasi wajib diisi untuk sesi Offline');
    values.lokasi_ruangan = data.lokasi_ruangan;
  }
  await sesi.update(values);

  const jadwal = `${formatTanggalIndo(sesi.tanggal)} pukul ${String(sesi.waktu).slice(0, 5)} WIB`;
  const isi = online ? `Tautan sesi daring: ${values.tautan_zoom}` : `Lokasi: ${values.lokasi_ruangan}`;
  for (const idUser of [sesi.klien.id_user, sesi.psikolog.id_user]) {
    await notif.kirim({
      idUser, idSesi, tipe: TIPE_NOTIF.TAUTAN,
      judul: `${online ? 'Tautan' : 'Lokasi'} sesi ${sesi.kode_booking}`,
      pesan: `Sesi ${sesi.layanan.nama_layanan} pada ${jadwal}.\n${isi}`,
      cta: online ? { label: 'Buka tautan sesi', url: values.tautan_zoom } : null,
    });
  }
  return detail(idSesi);
}

/** Berkas hasil tes unggahan klien pada sesi ini, untuk psikolog penangani (scope id_psikolog) atau Admin. */
async function hasilTes(idSesi, scope = {}) {
  const s = await findSesi(idSesi, scope);
  return { path: await berkasHasilTes.lokasi(s.hasil_tes_path), nama: s.hasil_tes_nama, mime: s.hasil_tes_mime };
}

/**
 * File hasil tes dari Admin. idTes = pesanan Tes pemilik file; untuk psikolog, idSesi = sesi konsultasi yang ditangani
 * dan pesanan Tes harus milik klien yang sama. Admin cukup idSesi = idTes tanpa scope.
 */
async function hasilAdmin(idSesi, idTes, scope = {}) {
  const sesi = await findSesi(idSesi, scope);
  const tes = await SesiAsesmen.findOne({ where: { id_sesi: idTes, id_klien: sesi.id_klien } });
  if (!tes || !tes.hasil_admin_path) throw AppError.notFound('Hasil tes tidak ditemukan');
  return { path: await berkasHasilTes.lokasi(tes.hasil_admin_path), nama: tes.hasil_admin_nama, mime: tes.hasil_admin_mime };
}

module.exports = {
  list, ringkasanStatus, detail, findSesi, ubahStatus, alokasi, kirimToken, unggahHasilAdmin, selesaiTes, setTautan,
  hasilTes, hasilAdmin, buatFee, hitungFee,
};