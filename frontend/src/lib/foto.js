import { API_URL } from './config';

/** URL foto psikolog (endpoint publik), atau null bila psikolog belum mengunggah foto. */
export function fotoPsikolog(p) {
  if (!p || !p.punya_foto) return null;
  const id = p.id_psikolog;
  return `${API_URL}/psikolog/${id}/foto${p.foto_versi ? `?v=${p.foto_versi}` : ''}`;
}
