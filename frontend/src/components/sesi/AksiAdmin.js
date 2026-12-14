'use client';

/**
 * Panel aksi Admin di detail pesanan:
 * - Pesanan Tes: token + tautan tes (tampil di dashboard klien), file hasil tes, tandai selesai.
 * - Konsultasi : tautan Zoom (online) atau lokasi (offline).
 * Setiap panel menyediakan tombol "Kirim ke WhatsApp klien" dengan pesan terisi.
 * Juga daftar file hasil tes dari Admin untuk psikolog penangani konsultasi.
 */
import { useRef, useState } from 'react';
import { FileText, MessageCircle, Upload } from 'lucide-react';
import Panel from '@/components/dashboard/Panel';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Input, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { HASIL_TES, cekFileHasilTes } from '@/lib/config';
import { tautanWa, pesanTokenTes, pesanTautanSesi } from '@/lib/whatsapp';

const waktu = (dt) => (dt ? new Date(dt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-');

function TombolWa({ nomor, pesan, label = 'Kirim ke WhatsApp klien' }) {
  const link = tautanWa(nomor, pesan);
  if (!link) return <p className="text-[13px] text-ink-faint">Nomor WhatsApp klien belum diisi di profil.</p>;
  return (
    <a href={link} target="_blank" rel="noopener noreferrer"
      className="inline-flex h-10 items-center gap-2 rounded-control border border-violet-line px-4 text-sm font-semibold text-violet-deep hover:bg-violet-tint">
      <MessageCircle className="h-4 w-4" />{label}
    </a>
  );
}

/** Token + tautan tes. Disimpan = status Token dikirim, klien diberi tahu (dashboard + email). */
export function PanelTokenTes({ sesi, onSaved }) {
  const toast = useToast();
  const [nilai, setNilai] = useState({ token_tes: sesi.token_tes || '', url_tes: sesi.url_tes || '', instruksi_tes: sesi.instruksi_tes || '' });
  const [errors, setErrors] = useState({});
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [saving, setSaving] = useState(false);
  const lunas = sesi.pembayaran?.status_pembayaran === 'Lunas';
  const bisaUbah = lunas && ['Terdaftar', 'Berjalan'].includes(sesi.status_asesmen);
  const ubah = (k) => (e) => setNilai({ ...nilai, [k]: e.target.value });

  const cek = () => {
    const err = {};
    if (!nilai.token_tes.trim()) err.token_tes = 'Kode token wajib diisi';
    if (nilai.url_tes && !/^https?:\/\/\S+$/i.test(nilai.url_tes.trim())) err.url_tes = 'Tautan harus diawali https://';
    setErrors(err);
    if (!Object.keys(err).length) setKonfirmasi(true);
  };
  const simpan = async () => {
    setSaving(true);
    try {
      await api.patch(`/admin/sesi/${sesi.id_sesi}/token`, {
        token_tes: nilai.token_tes.trim(), url_tes: nilai.url_tes.trim() || null, instruksi_tes: nilai.instruksi_tes.trim() || null,
      });
      toast('Token dan tautan tes tersimpan, klien diberi tahu');
      onSaved();
    } catch (e) {
      toast(e.message, 'error');
      if (e.errors?.length) setErrors(Object.fromEntries(e.errors.map((x) => [x.field, x.msg])));
    }
    setSaving(false);
    setKonfirmasi(false);
  };

  return (
    <Panel title="Token dan tautan tes">
      <div className="space-y-4 px-5 py-4">
        {!lunas && <p className="text-sm text-ink-soft">Dapat diisi setelah pembayaran ditandai Lunas.</p>}
        {sesi.akses_tes_dikirim_at && <p className="text-[13px] text-ink-faint">Terakhir dikirim {waktu(sesi.akses_tes_dikirim_at)}</p>}
        {bisaUbah ? (
          <>
            <Input label="Kode token" required value={nilai.token_tes} onChange={ubah('token_tes')} error={errors.token_tes} maxLength={255} />
            <Input label="Tautan web tes" placeholder="https://" value={nilai.url_tes} onChange={ubah('url_tes')} error={errors.url_tes} maxLength={512} />
            <Textarea label="Petunjuk untuk klien" rows={3} value={nilai.instruksi_tes} onChange={ubah('instruksi_tes')} error={errors.instruksi_tes} maxLength={1000} />
            <Button className="w-full" onClick={cek} loading={saving}>{sesi.token_tes ? 'Perbarui token' : 'Simpan dan kirim ke klien'}</Button>
          </>
        ) : sesi.token_tes && (
          <dl className="space-y-2 text-sm">
            <div><dt className="text-ink-faint">Kode token</dt><dd className="font-semibold tabular">{sesi.token_tes}</dd></div>
            {sesi.url_tes && <div><dt className="text-ink-faint">Tautan</dt><dd className="break-all">{sesi.url_tes}</dd></div>}
          </dl>
        )}
        {sesi.token_tes && sesi.status_asesmen !== 'Batal' && <TombolWa nomor={sesi.kontak_klien} pesan={pesanTokenTes(sesi)} />}
      </div>
      <ConfirmDialog open={konfirmasi} onClose={() => setKonfirmasi(false)} onConfirm={simpan} title={sesi.token_tes ? 'Perbarui token tes?' : 'Kirim token tes ke klien?'} confirmLabel="Ya, simpan">
        Token dan tautan tampil di halaman pesanan klien dan dikirim lewat email. Setelah ini, kirim juga lewat WhatsApp dengan tombol di panel ini.
      </ConfirmDialog>
    </Panel>
  );
}

/** File hasil tes dari Admin. Unggah = pesanan Tes selesai. Bisa juga ditandai selesai tanpa file. */
export function PanelHasilAdmin({ sesi, onSaved }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [catatan, setCatatan] = useState('');
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const lunas = sesi.pembayaran?.status_pembayaran === 'Lunas';
  const bisaUnggah = lunas && sesi.status_asesmen !== 'Batal';

  const pilih = (e) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setFileError(cekFileHasilTes(f));
  };
  const unggah = async () => {
    setSaving(true);
    try {
      const body = new FormData();
      body.append('hasil_tes', file);
      if (catatan.trim()) body.append('catatan', catatan.trim());
      await api.post(`/admin/sesi/${sesi.id_sesi}/hasil-admin`, body);
      toast('File hasil tes diunggah, pesanan tes selesai');
      setFile(null); setCatatan('');
      if (fileRef.current) fileRef.current.value = '';
      onSaved();
    } catch (e) { toast(e.message, 'error'); }
    setSaving(false);
    setDialog(null);
  };
  const selesai = async () => {
    try {
      await api.patch(`/admin/sesi/${sesi.id_sesi}/selesai-tes`);
      toast('Pesanan tes ditandai selesai');
      onSaved();
    } catch (e) { toast(e.message, 'error'); }
    setDialog(null);
  };

  return (
    <Panel title="Hasil tes">
      <div className="space-y-4 px-5 py-4 text-sm">
        {sesi.punya_hasil_admin ? (
          <div>
            <a href={api.fileUrl(`/admin/sesi/${sesi.id_sesi}/hasil-admin`)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-semibold text-violet-deep hover:underline">
              <FileText className="h-4 w-4" />{sesi.hasil_admin_nama || 'Hasil tes'}
            </a>
            <p className="mt-1 text-[13px] text-ink-faint">Diunggah {waktu(sesi.hasil_admin_at)}</p>
            {sesi.hasil_admin_catatan && <p className="mt-1 whitespace-pre-line text-ink-soft">{sesi.hasil_admin_catatan}</p>}
          </div>
        ) : <p className="text-ink-soft">{lunas ? 'Belum ada file hasil.' : 'Dapat diunggah setelah pembayaran ditandai Lunas.'}</p>}
        {bisaUnggah && (
          <>
            <div>
              <label htmlFor="hasil-admin" className="mb-1.5 block font-medium">{sesi.punya_hasil_admin ? 'Ganti file hasil' : 'Unggah file hasil'}</label>
              <input id="hasil-admin" ref={fileRef} type="file" accept={HASIL_TES.accept} onChange={pilih}
                className="block w-full text-sm file:mr-3 file:rounded-control file:border-0 file:bg-violet-tint file:px-3 file:py-2 file:font-semibold file:text-violet-deep" />
              <p className="mt-1 text-[12px] text-ink-faint">PDF, PNG, JPG, atau Word, maksimal 5 MB.</p>
              {fileError && <p className="mt-1 text-[13px] text-danger">{fileError}</p>}
            </div>
            <Textarea label="Catatan untuk klien (opsional)" rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={500} />
            <Button className="w-full" disabled={!file || !!fileError} loading={saving} onClick={() => setDialog('unggah')}><Upload className="h-4 w-4" />Unggah hasil</Button>
            {sesi.status_asesmen === 'Berjalan' && !sesi.punya_hasil_admin && (
              <Button variant="ghost" className="w-full" onClick={() => setDialog('selesai')}>Tandai selesai tanpa file</Button>
            )}
          </>
        )}
      </div>
      <ConfirmDialog open={dialog === 'unggah'} onClose={() => setDialog(null)} onConfirm={unggah} title="Unggah file hasil tes?" confirmLabel="Unggah">
        Klien dapat mengunduh file ini di halaman pesanannya dan menerima pemberitahuan. Pesanan tes berstatus Selesai.
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'selesai'} onClose={() => setDialog(null)} onConfirm={selesai} title="Tandai pesanan tes selesai?" confirmLabel="Tandai selesai">
        Gunakan bila hasil tes tidak diunggah lewat web (misalnya dikirim lewat WhatsApp). Pesanan tes berstatus Selesai.
      </ConfirmDialog>
    </Panel>
  );
}

/** Tautan Zoom (online) atau lokasi (offline) sesi konsultasi. */
export function PanelTautan({ sesi, onSaved }) {
  const toast = useToast();
  const online = sesi.tipe_sesi === 'Online';
  const kunci = online ? 'tautan_zoom' : 'lokasi_ruangan';
  const [nilai, setNilai] = useState(sesi[kunci] || '');
  const [error, setError] = useState(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [saving, setSaving] = useState(false);
  const lunas = sesi.pembayaran?.status_pembayaran === 'Lunas';
  const aktif = ['Terdaftar', 'Berjalan'].includes(sesi.status_asesmen);

  const cek = () => {
    const v = nilai.trim();
    let err = null;
    if (!v) err = online ? 'Tautan Zoom wajib diisi' : 'Lokasi wajib diisi';
    else if (online && !/^https:\/\/\S+$/i.test(v)) err = 'Tautan harus diawali https://';
    setError(err);
    if (!err) setKonfirmasi(true);
  };
  const simpan = async () => {
    setSaving(true);
    try {
      await api.patch(`/admin/sesi/${sesi.id_sesi}/tautan`, { [kunci]: nilai.trim() });
      toast(`${online ? 'Tautan' : 'Lokasi'} tersimpan, klien dan psikolog diberi tahu`);
      onSaved();
    } catch (e) { toast(e.message, 'error'); setError(e.message); }
    setSaving(false);
    setKonfirmasi(false);
  };

  return (
    <Panel title={online ? 'Tautan Zoom' : 'Lokasi sesi'}>
      <div className="space-y-4 px-5 py-4 text-sm">
        {!lunas && <p className="text-ink-soft">Dapat diisi setelah pembayaran ditandai Lunas.</p>}
        {lunas && aktif ? (
          <>
            {online
              ? <Input label="Tautan Zoom" placeholder="https://zoom.us/j/..." value={nilai} onChange={(e) => setNilai(e.target.value)} error={error} maxLength={512} />
              : <Textarea label="Lokasi / ruangan" rows={2} value={nilai} onChange={(e) => setNilai(e.target.value)} error={error} maxLength={255} />}
            <Button className="w-full" onClick={cek} loading={saving}>{sesi[kunci] ? 'Perbarui' : 'Simpan dan kirim'}</Button>
          </>
        ) : sesi[kunci] && <p className="break-all">{sesi[kunci]}</p>}
        {sesi[kunci] && aktif && <TombolWa nomor={sesi.kontak_klien} pesan={pesanTautanSesi(sesi)} />}
      </div>
      <ConfirmDialog open={konfirmasi} onClose={() => setKonfirmasi(false)} onConfirm={simpan} title={`Kirim ${online ? 'tautan Zoom' : 'lokasi sesi'}?`} confirmLabel="Ya, simpan">
        Tampil di halaman pesanan klien dan dikirim lewat email ke klien dan psikolog. Setelah ini, kirim juga lewat WhatsApp dengan tombol di panel ini.
      </ConfirmDialog>
    </Panel>
  );
}

/** File hasil tes dari Admin pada pesanan Tes klien yang sama (untuk konsultasi). */
export function DaftarHasilAdmin({ sesi, mode }) {
  const daftar = sesi.hasil_tes_admin || [];
  if (!daftar.length) return null;
  const url = (h) => (mode === 'admin' ? `/admin/sesi/${h.id_sesi}/hasil-admin` : `/psikolog/sesi/${sesi.id_sesi}/hasil-admin/${h.id_sesi}`);
  return (
    <Panel title="Hasil tes dari AROFTA">
      <ul className="divide-y divide-line text-sm">
        {daftar.map((h) => (
          <li key={h.id_sesi} className="px-5 py-3">
            <a href={api.fileUrl(url(h))} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-semibold text-violet-deep hover:underline">
              <FileText className="h-4 w-4 shrink-0" />{h.hasil_admin_nama || 'Hasil tes'}
            </a>
            <p className="mt-0.5 text-[13px] text-ink-faint">{h.layanan?.nama_layanan}, {h.kode_booking}, {waktu(h.hasil_admin_at)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
