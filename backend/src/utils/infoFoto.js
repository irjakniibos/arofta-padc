/**
 * Ganti kolom berkas foto dengan penanda untuk frontend: punya_foto + foto_versi (cache-buster).
 * Nama berkas di server tidak pernah dikirim ke klien.
 */
function infoFoto(p) {
  const json = p && p.toJSON ? p.toJSON() : { ...p };
  const punyaFoto = Boolean(json.foto_path);
  const fotoVersi = punyaFoto && json.foto_updated_at ? new Date(json.foto_updated_at).getTime() : null;
  delete json.foto_path;
  delete json.foto_mime;
  delete json.foto_updated_at;
  return { ...json, punya_foto: punyaFoto, foto_versi: fotoVersi };
}

module.exports = infoFoto;
