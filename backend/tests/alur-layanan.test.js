/**
 * Pengujian end-to-end dua alur layanan (revisi Desember 2026):
 * Alur 1 Tes  : formulir anak A-D -> pesan tes (tanpa jadwal) -> admin tandai Lunas -> link + token terkirim -> Selesai (tanpa fee).
 * Alur 2 Konsultasi: pesan konsultasi terkait tes + unggah hasil tes (wajib) -> Lunas -> sesi berjalan/selesai
 * -> fee otomatis -> laporan template -> PDF -> unduh klien -> pencairan fee -> laporan keuangan.
 */
const { BASE, loginAs } = require('./helpers');
const { sequelize } = require('../src/models');
const { toDateString } = require('../src/utils/date');

let klien; let admin; let psikolog; let psikolog2; let klienLain;
const ctx = {};
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

const pesanKonsultasi = (agent, extra = {}) => {
  const req = agent.post(`${BASE}/klien/booking`)
    .field('id_klien', String(ctx.anak.id_klien))
    .field('id_layanan', String(ctx.konsultasi.id_layanan))
    .field('id_jadwal', String(extra.id_jadwal || ctx.slot.id_jadwal))
    .field('tipe_sesi', 'Online')
    .field('setuju_persetujuan', 'true');
  if (extra.terkait_tes !== undefined) req.field('terkait_tes', String(extra.terkait_tes));
  if (extra.file) req.attach('hasil_tes', extra.file.buffer, extra.file.nama);
  return req;
};
const ambilBiner = (req) => req.buffer(true).parse((res, cb) => { const d = []; res.on('data', (c) => d.push(c)); res.on('end', () => cb(null, Buffer.concat(d))); });

beforeAll(async () => {
  [klien, admin, psikolog, psikolog2, klienLain] = await Promise.all([
    loginAs('klien1@mail.com'), loginAs('admin@arofta.id'), loginAs('psikolog1@arofta.id'), loginAs('psikolog2@arofta.id'), loginAs('klien2@mail.com'),
  ]);
});
afterAll(() => sequelize.close());

describe('Alur 1: pesan tes asesmen pihak ketiga', () => {
  test('klien melihat layanan tes dan konsultasi (publik)', async () => {
    const tes = await klien.get(`${BASE}/layanan?jenis_layanan=Tes`);
    expect(tes.body.data.every((l) => l.jenis_layanan === 'Tes')).toBe(true);
    ctx.tes = tes.body.data.find((l) => l.nama_layanan === 'Tes Psikologi Anak');
    const kons = await klien.get(`${BASE}/layanan?jenis_layanan=Konsultasi&kategori=Anak dan Remaja`);
    ctx.konsultasi = kons.body.data.find((l) => l.nama_layanan === 'Konsultasi Hasil Tes Anak');
    expect(ctx.tes).toBeDefined();
    expect(ctx.konsultasi).toBeDefined();
    const profil = await klien.get(`${BASE}/klien/profil`);
    ctx.anak = profil.body.data.find((p) => p.hubungan_akun === 'Anak');
  });

  test('pesanan ditolak bila formulir riwayat anak (A dan B) belum lengkap', async () => {
    const res = await klien.post(`${BASE}/klien/booking`).send({ id_klien: ctx.anak.id_klien, id_layanan: ctx.tes.id_layanan, setuju_persetujuan: true });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Nama sekolah/);
    expect(res.body.message).toMatch(/ayah atau ibu/);
  });

  test('klien mengisi data anak, orang tua, saudara, dan serumah', async () => {
    const base = `${BASE}/klien/profil/${ctx.anak.id_klien}`;
    expect((await klien.post(`${base}/keluarga`).send({ kategori: 'Ayah', status_hubungan: 'Kandung', nama: 'Bapak Contoh', pendidikan: 'S1', pekerjaan: 'Wiraswasta', alamat: 'Sukoharjo' })).status).toBe(201);
    expect((await klien.post(`${base}/keluarga`).send({ kategori: 'Ibu', status_hubungan: 'Kandung', nama: 'Ibu Contoh' })).status).toBe(201);
    expect((await klien.post(`${base}/keluarga`).send({ kategori: 'Saudara', nama: 'Kakak Contoh', usia: '12', jenis_kelamin: 'Laki-laki' })).status).toBe(201);
    expect((await klien.post(`${base}/keluarga`).send({ kategori: 'Serumah', nama: 'Nenek Contoh', keterangan: 'Nenek' })).status).toBe(201);
    expect((await klien.put(`${base}/intake-anak`).send({ nama_sekolah: 'SD Negeri 1 Kartasura', kelas: '3' })).status).toBe(200);
  });

  test('pesan tes tanpa jadwal dan psikolog; rekening tidak ditampilkan', async () => {
    const res = await klien.post(`${BASE}/klien/booking`).send({ id_klien: ctx.anak.id_klien, id_layanan: ctx.tes.id_layanan, setuju_persetujuan: true });
    expect(res.status).toBe(201);
    ctx.pesananTes = res.body.data;
    expect(ctx.pesananTes).toMatchObject({ status_asesmen: 'Terdaftar', waktu: null, tipe_sesi: null, psikolog: null });
    expect(ctx.pesananTes.pembayaran.status_pembayaran).toBe('Menunggu Pembayaran');
    expect(Number(ctx.pesananTes.pembayaran.total_bayar)).toBe(Number(ctx.tes.harga));
    expect(Object.keys(ctx.pesananTes.info_pembayaran)).toEqual(['kontak_whatsapp']);
    expect(ctx.pesananTes.pemesan.nama_lengkap).toBe('Klien Contoh Satu');
    expect(ctx.pesananTes.persetujuan_versi).toBe('1.0');
  });

  test('jenis layanan yang sudah pernah dipesan tidak dapat diubah', async () => {
    const res = await admin.put(`${BASE}/admin/layanan/${ctx.tes.id_layanan}`).send({ jenis_layanan: 'Konsultasi' });
    expect(res.status).toBe(409);
    expect((await admin.put(`${BASE}/admin/layanan/${ctx.tes.id_layanan}`).send({ jenis_layanan: 'Tes', harga: Number(ctx.tes.harga) })).status).toBe(200);
  });

  test('link tes baru bisa ditandai terkirim setelah Lunas; pesanan selesai tanpa fee', async () => {
    const url = `${BASE}/admin/sesi/${ctx.pesananTes.id_sesi}/akses-tes`;
    expect((await admin.patch(url)).status).toBe(409);
    const list = await admin.get(`${BASE}/admin/pembayaran?status=Menunggu Pembayaran`);
    const bayar = list.body.data.find((p) => p.id_sesi === ctx.pesananTes.id_sesi);
    expect((await admin.patch(`${BASE}/admin/pembayaran/${bayar.id_pembayaran}/verifikasi`).send({ status: 'Ditolak', catatan_admin: 'Kurang' })).status).toBe(422);
    expect((await admin.patch(`${BASE}/admin/pembayaran/${bayar.id_pembayaran}/verifikasi`).send({ status: 'Lunas' })).status).toBe(200);
    expect((await admin.get(`${BASE}/admin/dashboard`)).body.data.tes_perlu_link).toBeGreaterThanOrEqual(1);
    // status Berjalan/Selesai biasa tidak berlaku untuk pesanan tes
    expect((await admin.patch(`${BASE}/admin/sesi/${ctx.pesananTes.id_sesi}/status`).send({ status: 'Berjalan' })).status).toBe(404);
    const res = await admin.patch(url);
    expect(res.status).toBe(200);
    expect(res.body.data.status_asesmen).toBe('Selesai');
    expect(res.body.data.akses_tes_dikirim_at).toBeTruthy();
    expect((await admin.patch(url)).status).toBe(409);
    const [[fee]] = await sequelize.query('SELECT COUNT(*) AS n FROM rekap_fee WHERE id_sesi = ?', { replacements: [ctx.pesananTes.id_sesi] });
    expect(Number(fee.n)).toBe(0);
    const n = await klien.get(`${BASE}/notifikasi`);
    expect(n.body.data.some((x) => x.judul === `Link tes ${ctx.pesananTes.kode_booking} sudah dikirim`)).toBe(true);
    expect((await klien.post(`${BASE}/klien/sesi/${ctx.pesananTes.id_sesi}/ulasan`).send({ rating: 5 })).status).toBe(400);
  });
});

describe('Alur 2: konsultasi lanjutan dengan hasil tes', () => {
  test('slot jadwal konsultasi tersedia per jam', async () => {
    const me = await psikolog.get(`${BASE}/psikolog/profil`);
    ctx.idPsikolog = me.body.data.id_psikolog;
    const slot = await klien.get(`${BASE}/jadwal/tersedia?id_psikolog=${ctx.idPsikolog}&tipe_sesi=Online`);
    expect(slot.body.data.length).toBeGreaterThan(1);
    [ctx.slot, ctx.slot2] = slot.body.data;
    expect(ctx.slot.jam_mulai.slice(3)).toBe('00:00');
  });

  test('konsultasi terkait tes wajib mengunggah hasil tes yang valid', async () => {
    const tanpaFile = await pesanKonsultasi(klien, { terkait_tes: true });
    expect(tanpaFile.status).toBe(400);
    const palsu = await pesanKonsultasi(klien, { terkait_tes: true, file: { buffer: Buffer.from('bukan pdf'), nama: 'hasil.pdf' } });
    expect(palsu.status).toBe(400);
    const salahFormat = await pesanKonsultasi(klien, { terkait_tes: true, file: { buffer: Buffer.from('x'), nama: 'hasil.exe' } });
    expect(salahFormat.status).toBe(400);
    const besar = await pesanKonsultasi(klien, { terkait_tes: true, file: { buffer: Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]), nama: 'hasil.pdf' } });
    expect(besar.status).toBe(413);
    const [[s]] = await sequelize.query('SELECT status_slot FROM jadwal_psikolog WHERE id_jadwal = ?', { replacements: [ctx.slot.id_jadwal] });
    expect(s.status_slot).toBe('Tersedia');
  });

  test('pesan konsultasi dengan hasil tes membuat sesi Terdaftar dan tagihan', async () => {
    const res = await pesanKonsultasi(klien, { terkait_tes: true, file: { buffer: PDF, nama: 'Hasil Tes Anak.pdf' } });
    expect(res.status).toBe(201);
    ctx.sesi = res.body.data;
    expect(ctx.sesi).toMatchObject({ status_asesmen: 'Terdaftar', tipe_sesi: 'Online', terkait_tes: true, punya_hasil_tes: true, hasil_tes_nama: 'Hasil Tes Anak.pdf' });
    expect(ctx.sesi).not.toHaveProperty('hasil_tes_path');
    expect(Number(ctx.sesi.pembayaran.total_bayar)).toBe(Number(ctx.konsultasi.harga));
  });

  test('slot yang sama tidak bisa dipesan dua kali', async () => {
    const res = await klienLain.get(`${BASE}/klien/profil`);
    const res2 = await klienLain.post(`${BASE}/klien/booking`).send({ id_klien: res.body.data[0].id_klien, id_layanan: 9, id_jadwal: ctx.slot.id_jadwal, tipe_sesi: 'Online', setuju_persetujuan: true });
    expect([400, 409]).toContain(res2.status);
  });

  test('hasil tes hanya bisa diunduh klien pemilik, psikolog penangani, dan admin', async () => {
    const path = (role) => `${BASE}/${role}/sesi/${ctx.sesi.id_sesi}/hasil-tes`;
    const milik = await ambilBiner(klien.get(path('klien')));
    expect(milik.status).toBe(200);
    expect(milik.body.slice(0, 5).toString()).toBe('%PDF-');
    expect((await klienLain.get(path('klien'))).status).toBe(404);
    expect((await ambilBiner(psikolog.get(path('psikolog')))).status).toBe(200);
    expect((await psikolog2.get(path('psikolog'))).status).toBe(404);
    expect((await ambilBiner(admin.get(path('admin')))).status).toBe(200);
    expect((await klien.get(path('admin'))).status).toBe(403);
    expect((await klien.get(`${BASE}/storage/hasil-tes/x.pdf`)).status).toBe(404);
  });

  test('klien lain tidak dapat melihat sesi milik orang lain', async () => {
    expect((await klienLain.get(`${BASE}/klien/sesi/${ctx.sesi.id_sesi}`)).status).toBe(404);
  });

  test('admin menandai Lunas dari Menunggu Pembayaran; psikolog mendapat notifikasi', async () => {
    const v = await admin.patch(`${BASE}/admin/pembayaran/${ctx.sesi.pembayaran.id_pembayaran}/verifikasi`).send({ status: 'Lunas' });
    expect(v.status).toBe(200);
    expect(v.body.data.status_pembayaran).toBe('Lunas');
    const np = await psikolog.get(`${BASE}/notifikasi?belum_dibaca=true`);
    expect(np.body.data.some((x) => x.judul === `Jadwal sesi baru ${ctx.sesi.kode_booking}`)).toBe(true);
  });

  test('admin memantau status (monitoring) dan menyaring jenis layanan', async () => {
    const res = await admin.get(`${BASE}/admin/monitoring?status=Terdaftar`);
    expect(res.body.meta.ringkasan_status.Terdaftar).toBeGreaterThan(0);
    const tes = await admin.get(`${BASE}/admin/sesi?jenis_layanan=Tes`);
    expect(tes.body.data.length).toBeGreaterThan(0);
    expect(tes.body.data.every((x) => x.layanan.jenis_layanan === 'Tes')).toBe(true);
  });

  test('psikolog lain tidak dapat mengakses sesi ini', async () => {
    expect((await psikolog2.get(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}`)).status).toBe(404);
  });

  test('psikolog memulai & menyelesaikan sesi, fee tercatat otomatis', async () => {
    // simulasikan waktu sesi telah tiba
    await sequelize.query('UPDATE sesi_asesmen SET tanggal = ?, waktu = ? WHERE id_sesi = ?', { replacements: [toDateString(), new Date().toTimeString().slice(0, 8), ctx.sesi.id_sesi] });
    const detail = await psikolog.get(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}`);
    expect(detail.body.data.klien.intakeAnak.nama_sekolah).toBe('SD Negeri 1 Kartasura');
    expect(detail.body.data.punya_hasil_tes).toBe(true);
    expect((await psikolog.patch(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/status`).send({ status: 'Selesai' })).status).toBe(409);
    expect((await psikolog.patch(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/status`).send({ status: 'Berjalan' })).status).toBe(200);
    const soap = await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/soap`).send({ subjective: 'Orang tua mengeluhkan konsentrasi anak', intervensi: ['Psikoedukasi', 'Relaksasi'], masalah_utama: 'Konsentrasi' });
    expect(soap.body.data.intervensi).toBe('Psikoedukasi;Relaksasi');
    expect((await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/observasi`).send({ mood: 'Eutimia', afek: 'Luas' })).status).toBe(200);
    const done = await psikolog.patch(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/status`).send({ status: 'Selesai' });
    expect(done.status).toBe(200);
    expect(done.body.data.total_fee).toBe(250000);
  });

  test('psikolog mengisi laporan template, validasi isian wajib', async () => {
    const form = await psikolog.get(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan`);
    expect(form.body.data.template.kode).toBe('TES_ANAK');
    ctx.items = form.body.data.items;
    const salah = await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan`).send({ jawaban: [{ id_item: ctx.items[0].id_item, nilai_skala: 9 }] });
    expect(salah.status).toBe(422);
    const sebagian = await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan`).send({ jawaban: [{ id_item: ctx.items[0].id_item, nilai_skala: 4 }] });
    expect(sebagian.status).toBe(200);
    const belumLengkap = await psikolog.post(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan/finalisasi`);
    expect(belumLengkap.status).toBe(422);
  });

  test('laporan difinalisasi menjadi PDF dan klien dapat mengunduh', async () => {
    const jawaban = ctx.items.map((it, i) => (it.tipe === 'skala'
      ? { id_item: it.id_item, nilai_skala: (i % 6) + 1 }
      : { id_item: it.id_item, jawaban_teks: { iq: '108', skala_iq: 'WISC', kategori_iq: 'Rata-rata' }[it.kode] || `Isian ${it.label}.\nBaris kedua.` }));
    expect((await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan`).send({ jawaban })).status).toBe(200);
    const fin = await psikolog.post(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan/finalisasi`);
    expect(fin.status).toBe(200);
    // PDF bila LibreOffice tersedia (SOFFICE_PATH), selain itu sistem tetap menghasilkan .docx (fallback)
    ctx.format = fin.body.data.format;
    expect(['pdf', 'docx']).toContain(ctx.format);

    const list = await klien.get(`${BASE}/klien/laporan`);
    ctx.laporan = list.body.data.find((l) => l.sesi.id_sesi === ctx.sesi.id_sesi);
    const file = await ambilBiner(klien.get(`${BASE}/laporan/${ctx.laporan.id_laporan}/unduh`));
    expect(file.status).toBe(200);
    if (ctx.format === 'pdf') {
      expect(file.headers['content-type']).toMatch(/pdf/);
      expect(file.body.slice(0, 4).toString()).toBe('%PDF');
    } else {
      expect(file.body.slice(0, 2).toString()).toBe('PK'); // file .docx (zip)
    }
    require('fs').writeFileSync(require('path').resolve(__dirname, `../storage/tmp/hasil_uji_laporan.${ctx.format}`), file.body);
  });

  test('laporan tidak dapat diunduh oleh klien lain & laporan final terkunci', async () => {
    expect((await klienLain.get(`${BASE}/laporan/${ctx.laporan.id_laporan}/unduh`)).status).toBe(404);
    expect((await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan`).send({ jawaban: [] })).status).toBe(409);
  });

  test('admin melihat Fee Psikolog dan mencairkannya', async () => {
    const rekap = await admin.get(`${BASE}/admin/fee`);
    const me = await psikolog.get(`${BASE}/psikolog/profil`);
    const row = rekap.body.data.psikolog.find((p) => p.id_psikolog === me.body.data.id_psikolog);
    expect(Number(row.belum_dibayar)).toBe(250000);
    const detail = await admin.get(`${BASE}/admin/fee/psikolog/${me.body.data.id_psikolog}?status=Belum Dibayar`);
    const ids = detail.body.data.rows.map((r) => r.id_fee);
    const bayar = await admin.patch(`${BASE}/admin/fee/bayar`).send({ id_fee: ids, catatan: 'Transfer BSI' });
    expect(bayar.body.data.total).toBe(250000);
    const feeSaya = await psikolog.get(`${BASE}/psikolog/fee`);
    expect(Number(feeSaya.body.data.ringkasan.belum_dibayar)).toBe(0);
  });

  test('laporan keuangan bulanan menghitung pemasukan, pengeluaran, dan surplus', async () => {
    await admin.post(`${BASE}/admin/pengeluaran`).send({ tanggal: toDateString(), kategori: 'Listrik', nominal: 30000 });
    const res = await admin.get(`${BASE}/admin/laporan-keuangan`);
    expect(res.body.data.pemasukan).toBeGreaterThanOrEqual(600000); // tes 350.000 + konsultasi 250.000
    expect(res.body.data.pengeluaran.fee_psikolog).toBeGreaterThanOrEqual(250000);
    expect(res.body.data.surplus).toBe(res.body.data.pemasukan - res.body.data.pengeluaran.total);
  });

  test('dashboard tiap role dapat diakses', async () => {
    expect((await admin.get(`${BASE}/admin/dashboard`)).body.data).toHaveProperty('sesi_per_status');
    expect((await psikolog.get(`${BASE}/psikolog/dashboard`)).body.data).toHaveProperty('fee_bulan_ini');
    expect((await klien.get(`${BASE}/klien/dashboard`)).body.data.laporan_tersedia).toBeGreaterThan(0);
  });

  test('klien memberi ulasan setelah sesi selesai (nama disamarkan di publik)', async () => {
    const res = await klien.post(`${BASE}/klien/sesi/${ctx.sesi.id_sesi}/ulasan`).send({ rating: 5, komentar: 'Psikolognya sabar dan penjelasannya jelas.' });
    expect(res.status).toBe(201);
    expect((await klien.post(`${BASE}/klien/sesi/${ctx.sesi.id_sesi}/ulasan`).send({ rating: 4 })).status).toBe(409);
    expect((await klien.post(`${BASE}/klien/sesi/${ctx.sesi.id_sesi}/ulasan`).send({ rating: 9 })).status).toBe(422);
    const me = await psikolog.get(`${BASE}/psikolog/profil`);
    ctx.idPsikolog = me.body.data.id_psikolog;
    const pub = await klienLain.get(`${BASE}/psikolog/${ctx.idPsikolog}/ulasan`);
    expect(pub.body.data.ringkasan).toEqual({ rata_rata: 5, jumlah: 1 });
    expect(pub.body.data.ulasan[0].nama_klien).toBe('A***k'); // "Anak Contoh" disamarkan
    const list = await klienLain.get(`${BASE}/psikolog`);
    expect(list.body.data.find((p) => p.id_psikolog === ctx.idPsikolog).rating.jumlah).toBe(1);
    ctx.idUlasan = res.body.data.id_ulasan;
    // menu Hasil asesmen menampilkan ulasan yang sudah diberikan
    const hasil = await klien.get(`${BASE}/klien/laporan`);
    expect(hasil.body.data.find((l) => l.sesi.id_sesi === ctx.sesi.id_sesi).sesi.ulasan.rating).toBe(5);
  });

  test('admin dapat menyembunyikan ulasan', async () => {
    const res = await admin.patch(`${BASE}/admin/ulasan/${ctx.idUlasan}/tampil`).send({ is_tampil: false });
    expect(res.status).toBe(200);
    const pub = await klienLain.get(`${BASE}/psikolog/${ctx.idPsikolog}/ulasan`);
    expect(pub.body.data.ringkasan.jumlah).toBe(0);
    expect((await admin.get(`${BASE}/admin/ulasan?is_tampil=false`)).body.data.length).toBe(1);
  });

  test('kalender jadwal: klien melihat tanggal tersedia, admin & psikolog melihat sesi sebulan', async () => {
    const now = new Date();
    const q = `bulan=${now.getMonth() + 1}&tahun=${now.getFullYear()}`;
    const pub = await klien.get(`${BASE}/jadwal/kalender?${q}`);
    expect(pub.status).toBe(200);
    expect(Array.isArray(pub.body.data.tanggal)).toBe(true);
    expect(pub.body.data).toHaveProperty('tanggal_terdekat');
    if (pub.body.data.tanggal.length) expect(pub.body.data.tanggal[0]).toHaveProperty('slot_tersedia');
    const adm = await admin.get(`${BASE}/admin/kalender?${q}`);
    expect(adm.body.data.sesi.some((x) => x.id_sesi === ctx.sesi.id_sesi)).toBe(true);
    expect(adm.body.data.sesi.some((x) => x.id_sesi === ctx.pesananTes.id_sesi)).toBe(false); // pesanan tes tidak berjadwal
    const psi = await psikolog.get(`${BASE}/psikolog/kalender?${q}`);
    expect(psi.body.data.sesi.every((x) => x.psikolog.id_psikolog === ctx.idPsikolog)).toBe(true);
    expect((await psikolog2.get(`${BASE}/psikolog/kalender?${q}`)).body.data.sesi.some((x) => x.id_sesi === ctx.sesi.id_sesi)).toBe(false);
  });

  test('klien dapat membatalkan booking yang belum dibayar & slot terbuka kembali', async () => {
    // konsultasi tanpa centang terkait tes tidak memerlukan file
    const b = await pesanKonsultasi(klien, { id_jadwal: ctx.slot2.id_jadwal, terkait_tes: false });
    expect(b.status).toBe(201);
    const batal = await klien.patch(`${BASE}/klien/sesi/${b.body.data.id_sesi}/batal`).send({ alasan: 'Berhalangan' });
    expect(batal.body.data.status_asesmen).toBe('Batal');
    const [[slot]] = await sequelize.query('SELECT status_slot FROM jadwal_psikolog WHERE id_jadwal = ?', { replacements: [ctx.slot2.id_jadwal] });
    expect(slot.status_slot).toBe('Tersedia');
  });

  test('hanya admin yang dapat membuka kembali laporan Final untuk revisi', async () => {
    const url = `${BASE}/admin/laporan/${ctx.laporan.id_laporan}/buka-kembali`;
    expect((await psikolog.patch(url)).status).toBe(403);
    const res = await admin.patch(url);
    expect(res.status).toBe(200);
    expect(res.body.data.status_laporan).toBe('Draft');
    // laporan kembali bisa disunting psikolog, dan klien tidak dapat mengunduh selama revisi
    expect((await psikolog.put(`${BASE}/psikolog/sesi/${ctx.sesi.id_sesi}/laporan`).send({ jawaban: [] })).status).toBe(200);
    expect((await klien.get(`${BASE}/laporan/${ctx.laporan.id_laporan}/unduh`)).status).not.toBe(200);
    expect((await admin.patch(url)).status).toBe(409);
  });
});
