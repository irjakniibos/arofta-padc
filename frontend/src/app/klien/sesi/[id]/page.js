'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, MessageCircle, FileText, Copy, ExternalLink } from 'lucide-react';
import FormUlasan, { Bintang } from '@/components/klien/FormUlasan';
import PageHeader from '@/components/layout/PageHeader';
import Panel from '@/components/dashboard/Panel';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Loading, ErrorState } from '@/components/ui/DataState';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { jam, tanggal, rupiah } from '@/lib/format';
import {
  tautanWa, pesanPesanan, diLuarJamKerja, PESAN_LUAR_JAM_KERJA, LABEL_JAM_KERJA,
} from '@/lib/whatsapp';

function waktuLengkap(dt) {
  if (!dt) return '-';
  return new Date(String(dt).replace(' ', 'T')).toLocaleString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const ada = (v) => v && v !== '-';

function Langkah({ no, judul, children }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-violet text-[12px] text-violet-deep">{no}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{judul}</p>
        {children}
      </div>
    </li>
  );
}

/**
 * Pembayaran: rekening tampil di web (tombol salin). Setelah transfer, klien menekan "Konfirmasi via WhatsApp":
 * WhatsApp admin terbuka dengan pesan terisi dan status menjadi Menunggu Verifikasi.
 */
function PanelPembayaran({ sesi, onKonfirmasi, sedang }) {
  const toast = useToast();
  const b = sesi.pembayaran;
  const info = sesi.info_pembayaran || {};
  if (!b) return null;
  const tes = sesi.layanan?.jenis_layanan === 'Tes';
  const waPesanan = tautanWa(info.kontak_whatsapp, pesanPesanan(sesi));
  const salin = (t) => { navigator.clipboard?.writeText(t); toast('Nomor rekening disalin'); };

  if (b.status_pembayaran === 'Lunas') {
    return (
      <Panel title="Pembayaran">
        <div className="px-5 py-4">
          <Alert type="success" title="Pembayaran diterima">
            {rupiah(b.total_bayar)} sudah diterima.{' '}
            {tes ? 'Token dan tautan tes tampil di halaman ini setelah dikirim admin.'
              : `${sesi.tipe_sesi === 'Online' ? 'Tautan Zoom' : 'Lokasi sesi'} tampil di halaman ini dan dikirim admin melalui WhatsApp sebelum jadwal.`}
          </Alert>
        </div>
      </Panel>
    );
  }
  if (b.status_pembayaran === 'Batal') {
    return (
      <Panel title="Pembayaran">
        <p className="px-5 py-4 text-sm text-ink-soft">Tagihan dibatalkan.</p>
      </Panel>
    );
  }
  if (b.status_pembayaran === 'Menunggu Verifikasi') {
    return (
      <Panel title="Pembayaran">
        <div className="space-y-3 px-5 py-4">
          <Alert type="info" title="Menunggu verifikasi admin">
            Konfirmasi Anda sudah tercatat. Admin mencocokkan bukti transfer di WhatsApp dengan mutasi rekening, lalu menandai pembayaran Lunas.
            Konfirmasi dilayani pada jam kerja {LABEL_JAM_KERJA}.
          </Alert>
          {diLuarJamKerja() && <Alert type="warning">{PESAN_LUAR_JAM_KERJA}</Alert>}
          {waPesanan && (
            <p className="text-sm text-ink-soft">
              Belum sempat mengirim foto bukti transfer?{' '}
              <a href={waPesanan} target="_blank" rel="noopener noreferrer" className="font-semibold text-violet-deep hover:underline">Kirim ulang ke WhatsApp admin</a>
            </p>
          )}
        </div>
      </Panel>
    );
  }
  const lewat = b.batas_bayar && new Date(b.batas_bayar) < new Date();
  if (lewat) {
    return (
      <Panel title="Pembayaran">
        <div className="px-5 py-4">
          <Alert type="error" title="Batas waktu konfirmasi sudah lewat">Pesanan akan dibatalkan otomatis. Silakan pesan ulang, atau hubungi admin bila Anda sudah transfer.</Alert>
        </div>
      </Panel>
    );
  }
  return (
    <Panel title="Selesaikan pembayaran">
      <div className="space-y-5 px-5 py-5">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-faint">Total</dt>
            <dd className="text-2xl font-semibold tabular">{rupiah(b.total_bayar)}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Transfer dan konfirmasi sebelum</dt>
            <dd className="font-semibold">{waktuLengkap(b.batas_bayar)}</dd>
          </div>
        </dl>
        <ol className="space-y-4 text-sm">
          <Langkah no={1} judul="Transfer ke rekening berikut">
            {ada(info.bank_no_rekening) ? (
              <div className="mt-2 flex flex-wrap items-center gap-3 rounded-control bg-mist px-4 py-3">
                <div>
                  <p className="text-ink-soft">{info.bank_nama}, a.n. {info.bank_atas_nama}</p>
                  <p className="text-lg font-semibold tracking-wide tabular">{info.bank_no_rekening}</p>
                </div>
                <button type="button" onClick={() => salin(info.bank_no_rekening)} className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-violet-deep">
                  <Copy className="h-4 w-4" />Salin
                </button>
              </div>
            ) : <p className="mt-1 text-ink-soft">Nomor rekening belum diatur. Hubungi admin melalui WhatsApp.</p>}
          </Langkah>
          <Langkah no={2} judul="Konfirmasi pembayaran melalui WhatsApp">
            <p className="mt-0.5 text-ink-soft">
              Setelah transfer, tekan tombol di bawah. WhatsApp admin terbuka dengan pesan berisi kode pesanan{' '}
              <span className="font-semibold text-ink">{sesi.kode_booking}</span>. Lampirkan foto bukti transfer, lalu kirim.
              Konfirmasi dilayani pada jam kerja {LABEL_JAM_KERJA}.
            </p>
            {diLuarJamKerja() && <Alert type="warning" className="mt-3">{PESAN_LUAR_JAM_KERJA}</Alert>}
            {waPesanan ? (
              <Button className="mt-3" onClick={onKonfirmasi} loading={sedang}><MessageCircle className="h-4 w-4" />Konfirmasi via WhatsApp</Button>
            ) : <p className="mt-2 text-ink-soft">Nomor WhatsApp admin belum diatur. Silakan hubungi AROFTA PADC.</p>}
          </Langkah>
          <Langkah no={3} judul="Admin menandai Lunas">
            <p className="mt-0.5 text-ink-soft">
              {tes ? 'Setelah itu admin mengirim kode token dan tautan tes. Keduanya tampil di halaman ini.'
                : `Setelah itu admin mengirim ${sesi.tipe_sesi === 'Online' ? 'tautan Zoom' : 'lokasi sesi'}, tampil di halaman ini dan di WhatsApp.`}
            </p>
          </Langkah>
        </ol>
      </div>
    </Panel>
  );
}

/** Akses tes (token + tautan) dari admin; klien hanya melihat. */
function PanelAksesTes({ sesi }) {
  const toast = useToast();
  if (sesi.pembayaran?.status_pembayaran !== 'Lunas' || sesi.status_asesmen === 'Batal') return null;
  if (!sesi.token_tes) {
    return (
      <Panel title="Akses tes">
        <p className="px-5 py-4 text-sm text-ink-soft">Admin sedang menyiapkan kode token dan tautan tes. Anda akan menerima pemberitahuan saat sudah tersedia.</p>
      </Panel>
    );
  }
  const salin = () => { navigator.clipboard?.writeText(sesi.token_tes); toast('Kode token disalin'); };
  return (
    <Panel title="Akses tes">
      <dl className="divide-y divide-line text-sm">
        <div className="flex flex-wrap items-center gap-3 px-5 py-3">
          <div>
            <dt className="text-ink-faint">Kode token</dt>
            <dd className="text-lg font-semibold tracking-wide tabular">{sesi.token_tes}</dd>
          </div>
          <button type="button" onClick={salin} className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-violet-deep"><Copy className="h-4 w-4" />Salin</button>
        </div>
        {sesi.url_tes && (
          <div className="px-5 py-3">
            <dt className="text-ink-faint">Tautan tes</dt>
            <dd><a href={sesi.url_tes} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all font-semibold text-violet-deep hover:underline"><ExternalLink className="h-4 w-4 shrink-0" />{sesi.url_tes}</a></dd>
          </div>
        )}
        {sesi.instruksi_tes && <div className="px-5 py-3"><dt className="text-ink-faint">Petunjuk</dt><dd className="whitespace-pre-line">{sesi.instruksi_tes}</dd></div>}
        {sesi.akses_tes_dikirim_at && <div className="px-5 py-3 text-[13px] text-ink-faint">Dikirim {waktuLengkap(sesi.akses_tes_dikirim_at)}</div>}
      </dl>
    </Panel>
  );
}

/** Tautan Zoom / lokasi sesi konsultasi (diisi admin setelah Lunas). */
function TautanSesi({ sesi }) {
  const online = sesi.tipe_sesi === 'Online';
  const lunas = sesi.pembayaran?.status_pembayaran === 'Lunas';
  if (online && sesi.tautan_zoom) {
    return <a href={sesi.tautan_zoom} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all font-semibold text-violet-deep hover:underline"><ExternalLink className="h-4 w-4 shrink-0" />Buka tautan Zoom</a>;
  }
  if (!online && sesi.lokasi_ruangan) return <span className="whitespace-pre-line">{sesi.lokasi_ruangan}</span>;
  return <span className="text-ink-soft">{lunas ? 'Dikirim admin sebelum jadwal, tampil di sini dan di WhatsApp.' : 'Tersedia setelah pembayaran lunas.'}</span>;
}

function UnduhHasilTes({ sesi }) {
  if (!sesi.punya_hasil_tes) return null;
  return (
    <a href={api.fileUrl(`/klien/sesi/${sesi.id_sesi}/hasil-tes`)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-semibold text-violet-deep hover:underline">
      <FileText className="h-4 w-4" />{sesi.hasil_tes_nama || 'Hasil tes'}
    </a>
  );
}

export default function DetailSesiKlienPage({ params }) {
  const { id } = use(params);
  const toast = useToast();
  const [sesi, setSesi] = useState(null);
  const [error, setError] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [sedang, setSedang] = useState(false);

  const load = () => api.get(`/klien/sesi/${id}`).then((r) => setSesi(r.data)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!sesi) return <Loading />;

  const bisaBatal = sesi.status_asesmen === 'Terdaftar' && ['Menunggu Pembayaran', 'Ditolak'].includes(sesi.pembayaran?.status_pembayaran);
  const tes = sesi.layanan?.jenis_layanan === 'Tes';

  // Jendela WhatsApp dibuka sebelum menunggu server agar tidak diblokir browser sebagai pop-up
  const konfirmasi = async () => {
    const link = tautanWa(sesi.info_pembayaran?.kontak_whatsapp, pesanPesanan(sesi));
    const wa = window.open('', '_blank');
    setSedang(true);
    try {
      const r = await api.patch(`/klien/sesi/${id}/konfirmasi-pembayaran`);
      if (wa && link) { wa.opener = null; wa.location.href = link; } else if (wa) wa.close();
      setSesi(r.data);
      toast('Konfirmasi tercatat. Kirim foto bukti transfer di WhatsApp admin.');
    } catch (e) {
      if (wa) wa.close();
      toast(e.message, 'error');
    }
    setSedang(false);
  };

  return (
    <>
      <Link href="/klien/sesi" className="text-sm text-ink-soft hover:text-ink">Jadwal & pembayaran</Link>
      <PageHeader title={sesi.layanan?.nama_layanan} description={`Kode pesanan ${sesi.kode_booking}`}
        action={<Badge status={sesi.tahap_tes || sesi.status_asesmen} className="text-[13px]" />} />

      <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <PanelPembayaran sesi={sesi} onKonfirmasi={konfirmasi} sedang={sedang} />
          {tes && <PanelAksesTes sesi={sesi} />}

          {tes && sesi.punya_hasil_admin && (
            <Panel title="Hasil tes">
              <div className="space-y-3 px-5 py-4 text-sm">
                <p className="text-ink-soft">File hasil tes dari AROFTA PADC, diunggah {waktuLengkap(sesi.hasil_admin_at)}.</p>
                {sesi.hasil_admin_catatan && <p className="whitespace-pre-line">{sesi.hasil_admin_catatan}</p>}
                <a href={api.fileUrl(`/klien/sesi/${sesi.id_sesi}/hasil-admin`)} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-control bg-violet px-4 text-sm font-semibold text-white hover:bg-violet-deep">
                  <Download className="h-4 w-4" />Unduh {sesi.hasil_admin_nama || 'hasil tes'}
                </a>
              </div>
            </Panel>
          )}

          {sesi.laporan?.id_laporan && (
            <Panel title="Laporan hasil pemeriksaan">
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <p className="text-sm text-ink-soft">Laporan terbit {tanggal(sesi.laporan.tanggal_final)}.</p>
                <a href={api.fileUrl(`/laporan/${sesi.laporan.id_laporan}/unduh`)} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-control bg-violet px-4 text-sm font-semibold text-white hover:bg-violet-deep">
                  <Download className="h-4 w-4" />Unduh laporan
                </a>
              </div>
            </Panel>
          )}
          {!tes && sesi.status_asesmen === 'Selesai' && !sesi.laporan?.id_laporan && (
            <Alert type="info" title="Laporan sedang disusun">Anda akan menerima pemberitahuan saat laporan hasil pemeriksaan dapat diunduh.</Alert>
          )}

          {tes && ['Berjalan', 'Selesai'].includes(sesi.status_asesmen) && (
            <Alert type="info" title="Ingin membahas hasil tes dengan psikolog?">
              <Link href="/klien/booking?jenis=Konsultasi" className="font-semibold underline">Pesan konsultasi</Link>, centang &quot;terkait hasil tes&quot;, lalu unggah file hasil tes Anda.
            </Alert>
          )}

          {!tes && sesi.status_asesmen === 'Selesai' && (
            <Panel title="Ulasan">
              {sesi.ulasan ? (
                <div className="px-5 py-4 text-sm">
                  <Bintang rating={sesi.ulasan.rating} />
                  {sesi.ulasan.komentar && <p className="mt-2 text-ink-soft">{sesi.ulasan.komentar}</p>}
                </div>
              ) : <FormUlasan idSesi={sesi.id_sesi} onDone={load} />}
            </Panel>
          )}
        </div>

        <aside className="space-y-6">
          <Panel title={tes ? 'Detail pesanan' : 'Detail sesi'}>
            <dl className="divide-y divide-line text-sm">
              {tes ? (
                <div className="px-5 py-3"><dt className="text-ink-faint">Tanggal pesan</dt><dd className="font-medium">{tanggal(sesi.tanggal, { hari: true })}</dd></div>
              ) : (
                <div className="px-5 py-3"><dt className="text-ink-faint">Jadwal</dt><dd className="font-medium">{tanggal(sesi.tanggal, { hari: true })}, {jam(sesi.waktu)} WIB</dd></div>
              )}
              <div className="px-5 py-3"><dt className="text-ink-faint">Diperiksa</dt><dd className="font-medium">{sesi.klien?.nama_lengkap}</dd></div>
              {!tes && (
                <>
                  <div className="px-5 py-3"><dt className="text-ink-faint">Psikolog</dt><dd className="font-medium">{sesi.psikolog?.nama_lengkap}</dd></div>
                  <div className="px-5 py-3">
                    <dt className="text-ink-faint">{sesi.tipe_sesi === 'Online' ? 'Sesi online' : 'Lokasi sesi offline'}</dt>
                    <dd><TautanSesi sesi={sesi} /></dd>
                  </div>
                  <div className="px-5 py-3"><dt className="text-ink-faint">Hasil tes asesmen</dt><dd>{sesi.punya_hasil_tes ? <UnduhHasilTes sesi={sesi} /> : 'Tidak terkait'}</dd></div>
                </>
              )}
              {sesi.catatan_klien && <div className="px-5 py-3"><dt className="text-ink-faint">Catatan Anda</dt><dd className="whitespace-pre-line">{sesi.catatan_klien}</dd></div>}
              {sesi.alasan_batal && <div className="px-5 py-3"><dt className="text-ink-faint">Alasan batal</dt><dd>{sesi.alasan_batal}</dd></div>}
            </dl>
          </Panel>
          {bisaBatal && <Button variant="ghost-danger" className="w-full" onClick={() => setDialog('batal')}>Batalkan pesanan</Button>}
        </aside>
      </div>

      <ConfirmDialog open={dialog === 'batal'} onClose={() => setDialog(null)} title="Batalkan pesanan?" variant="danger" confirmLabel="Batalkan pesanan" withReason reasonRequired={false} reasonLabel="Alasan (opsional)"
        onConfirm={async (alasan) => { try { const r = await api.patch(`/klien/sesi/${id}/batal`, { alasan: alasan || undefined }); setSesi(r.data); toast('Pesanan dibatalkan'); } catch (e) { toast(e.message, 'error'); } setDialog(null); }}>
        {tes ? 'Pesanan tes akan dibatalkan.' : 'Jadwal akan dilepas dan dapat dipesan orang lain.'}
      </ConfirmDialog>
    </>
  );
}