'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, MessageCircle, FileText } from 'lucide-react';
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
import { tautanWa, pesanPesanan, diLuarJamKerja, PESAN_LUAR_JAM_KERJA } from '@/lib/whatsapp';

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

/** Pembayaran: rekening dikirim admin lewat WhatsApp, tidak ditampilkan di web. */
function PanelPembayaran({ sesi }) {
  const b = sesi.pembayaran;
  if (!b) return null;
  const tes = sesi.layanan?.jenis_layanan === 'Tes';
  const waPesanan = tautanWa(sesi.info_pembayaran?.kontak_whatsapp, pesanPesanan(sesi));

  if (b.status_pembayaran === 'Lunas') {
    return (
      <Panel title="Pembayaran">
        <div className="px-5 py-4">
          <Alert type="success" title="Pembayaran diterima">
            {rupiah(b.total_bayar)} sudah diterima.{' '}
            {tes
              ? (sesi.akses_tes_dikirim_at ? 'Link dan kode token tes sudah dikirim admin melalui WhatsApp.' : 'Admin akan mengirim link dan kode token tes melalui WhatsApp.')
              : `${sesi.tipe_sesi === 'Online' ? 'Tautan Zoom' : 'Lokasi sesi'} dikirim admin melalui WhatsApp sebelum jadwal.`}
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
  return (
    <Panel title="Menunggu pembayaran">
      <div className="space-y-5 px-5 py-5">
        {b.status_pembayaran === 'Ditolak' && (
          <Alert type="error" title="Pembayaran belum dapat diverifikasi">
            {b.catatan_admin || 'Periksa kembali pembayaran Anda.'} Hubungi admin melalui WhatsApp untuk menyelesaikannya.
          </Alert>
        )}
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-faint">Total</dt>
            <dd className="text-2xl font-semibold tabular">{rupiah(b.total_bayar)}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Bayar sebelum</dt>
            <dd className="font-semibold">{waktuLengkap(b.batas_bayar)}</dd>
          </div>
        </dl>
        <ol className="space-y-3 text-sm text-ink-soft">
          <li>1. Kirim pesan detail pesanan ke WhatsApp admin (kode <span className="font-semibold text-ink">{sesi.kode_booking}</span>).</li>
          <li>2. Admin membalas dengan informasi rekening.</li>
          <li>3. Transfer, lalu kirim foto bukti transfer di percakapan WhatsApp yang sama.</li>
          <li>4. Admin menandai pembayaran Lunas{tes ? ' dan mengirim link serta kode token tes.' : ` dan mengirim ${sesi.tipe_sesi === 'Online' ? 'tautan Zoom' : 'lokasi sesi'}.`}</li>
        </ol>
        {diLuarJamKerja() && <Alert type="warning">{PESAN_LUAR_JAM_KERJA}</Alert>}
        {waPesanan ? (
          <a href={waPesanan} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-violet px-4 text-sm font-semibold text-white hover:bg-violet-deep">
            <MessageCircle className="h-4 w-4" />Kirim ulang ke WhatsApp admin
          </a>
        ) : <p className="text-ink-soft">Nomor WhatsApp admin belum diatur. Silakan hubungi AROFTA PADC.</p>}
      </div>
    </Panel>
  );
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

  const load = () => api.get(`/klien/sesi/${id}`).then((r) => setSesi(r.data)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!sesi) return <Loading />;

  const bisaBatal = sesi.status_asesmen === 'Terdaftar' && ['Menunggu Pembayaran', 'Ditolak'].includes(sesi.pembayaran?.status_pembayaran);
  const tes = sesi.layanan?.jenis_layanan === 'Tes';

  return (
    <>
      <Link href="/klien/sesi" className="text-sm text-ink-soft hover:text-ink">Jadwal & pembayaran</Link>
      <PageHeader title={sesi.layanan?.nama_layanan} description={`Kode pesanan ${sesi.kode_booking}`}
        action={<Badge status={sesi.status_asesmen} className="text-[13px]" />} />

      <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <PanelPembayaran sesi={sesi} />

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

          {tes && sesi.status_asesmen === 'Selesai' && (
            <Alert type="info" title="Link tes sudah dikirim">
              Kerjakan tes melalui link dan kode token yang dikirim admin di WhatsApp. Bila ingin membahas hasilnya dengan psikolog,{' '}
              <Link href="/klien/booking?jenis=Konsultasi" className="font-semibold underline">pesan konsultasi</Link> dan lampirkan file hasil tes.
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
                    <dt className="text-ink-faint">{sesi.tipe_sesi === 'Online' ? 'Sesi online' : 'Sesi offline'}</dt>
                    <dd className="text-ink-soft">{sesi.tipe_sesi === 'Online' ? 'Tautan Zoom dikirim admin melalui WhatsApp.' : 'Lokasi sesi dikirim admin melalui WhatsApp.'}</dd>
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