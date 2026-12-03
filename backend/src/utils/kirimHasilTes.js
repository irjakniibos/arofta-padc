/** Mengirim berkas hasil tes sebagai unduhan (dipakai endpoint klien, psikolog, dan admin). */
module.exports = function kirimHasilTes(res, f) {
  res.set('Cache-Control', 'private, no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  return res.download(f.path, f.nama || 'hasil-tes', { headers: { 'Content-Type': f.mime || 'application/octet-stream' } });
};
