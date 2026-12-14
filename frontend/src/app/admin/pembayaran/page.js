'use client';

import { useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/layout/PageHeader';
import Panel from '@/components/dashboard/Panel';
import Tabs from '@/components/ui/Tabs';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Table from '@/components/ui/Table';
import Pagination from '@/components/ui/Pagination';
import Modal from '@/components/ui/Modal';
import Alert from '@/components/ui/Alert';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Field';
import { Loading, ErrorState } from '@/components/ui/DataState';
import { useToast } from '@/components/ui/Toast';
import { useApi } from '@/lib/use-api';
import { api } from '@/lib/api';
import { rupiah, tanggal, jam } from '@/lib/format';
import { PER_HALAMAN } from '@/lib/config';

// Klien menekan Konfirmasi via WhatsApp (Menunggu Verifikasi) dan mengirim bukti transfer di WhatsApp; admin menandai Lunas.
// Tidak ada penolakan di web: kekurangan atau kesalahan transfer dibicarakan langsung di WhatsApp.
const TABS = ['Menunggu Verifikasi', 'Menunggu Pembayaran', 'Lunas', 'Batal'];
const BELUM_LUNAS = ['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Ditolak'];

function waktu(dt) { return dt ? new Date(String(dt).replace(' ', 'T')).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'; }

/** Ubah nominal tagihan dalam dua langkah: isi nominal & alasan, lalu konfirmasi. */
function UbahNominal({ row, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ total_bayar: String(Number(row.total_bayar)), alasan_ubah_nominal: '' });
  const [fieldErr, setFieldErr] = useState({});
  const [yakin, setYakin] = useState(false);
  const [saving, setSaving] = useState(false);
  const baru = Number(form.total_bayar);
  const valid = form.total_bayar !== '' && baru >= 0 && baru !== Number(row.total_bayar) && form.alasan_ubah_nominal.trim();

  const simpan = async () => {
    setSaving(true);
    try {
      await api.patch(`/admin/pembayaran/${row.id_pembayaran}/nominal`, { total_bayar: baru, alasan_ubah_nominal: form.alasan_ubah_nominal.trim() });
      toast('Nominal tagihan diperbarui, klien diberi tahu');
      onDone();
    } catch (e) {
      toast(e.message, 'error'); setFieldErr(e.fieldErrors?.() || {}); setYakin(false);
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={yakin ? 'Yakin mengubah nominal?' : 'Ubah nominal tagihan'} size="sm"
      footer={yakin ? (
        <>
          <Button variant="secondary" onClick={() => setYakin(false)}>Kembali</Button>
          <Button loading={saving} onClick={simpan}>Ya, ubah nominal</Button>
        </>
      ) : (
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button disabled={!valid} onClick={() => setYakin(true)}>Lanjutkan</Button>
        </>
      )}>
      {yakin ? (
        <div className="space-y-3 text-[15px] leading-relaxed text-ink-soft">
          <p>Tagihan {row.sesi?.kode_booking} ({row.sesi?.klien?.nama_lengkap}) berubah dari <span className="font-semibold text-ink">{rupiah(row.total_bayar)}</span> menjadi <span className="font-semibold text-ink">{rupiah(baru)}</span>.</p>
          <p>Alasan: {form.alasan_ubah_nominal}</p>
          <Alert type="warning">Klien menerima notifikasi perubahan ini. Fee psikolog tidak berubah karena mengikuti tarif layanan.</Alert>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-soft">Harga layanan {rupiah(row.harga_layanan ?? row.total_bayar)}. Nominal saat ini {rupiah(row.total_bayar)}.</p>
          <Input label="Nominal baru (Rp)" type="number" inputMode="numeric" min={0} required value={form.total_bayar}
            onChange={(e) => setForm({ ...form, total_bayar: e.target.value })} error={fieldErr.total_bayar} />
          <Input label="Alasan perubahan" required maxLength={255} placeholder="Contoh: diskon mahasiswa" value={form.alasan_ubah_nominal}
            onChange={(e) => setForm({ ...form, alasan_ubah_nominal: e.target.value })} error={fieldErr.alasan_ubah_nominal}
            hint="Dicatat di audit log dan dikirim ke klien." />
        </div>
      )}
    </Modal>
  );
}

export default function PembayaranPage() {
  const toast = useToast();
  const [status, setStatus] = useState(TABS[0]);
  const [page, setPage] = useState(1);
  const [aksi, setAksi] = useState(null); // baris pembayaran yang akan ditandai Lunas
  const [nominal, setNominal] = useState(null);
  const { data, meta, error, loading, reload } = useApi('/admin/pembayaran', { status, page, limit: PER_HALAMAN });

  const verifikasi = async () => {
    try {
      await api.patch(`/admin/pembayaran/${aksi.id_pembayaran}/verifikasi`, { status: 'Lunas' });
      toast(aksi.sesi?.waktu ? 'Pembayaran lunas, klien dan psikolog diberi tahu' : 'Pembayaran lunas, klien diberi tahu');
      setAksi(null); reload();
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Pembayaran"
        description="Klien yang sudah transfer menekan Konfirmasi via WhatsApp dan mengirim bukti transfer. Setelah dana masuk ke rekening, tandai Lunas. Bila nominal kurang atau ada kendala, selesaikan langsung di WhatsApp." />
      <Tabs className="mb-4" value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={TABS} />
      {loading && !data && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <Panel>
          <Table rowKey="id_pembayaran" rows={data} empty="Tidak ada pembayaran pada status ini." minWidth={880}
            columns={[
              { key: 'kode', label: 'Pesanan', render: (p) => <Link href={`/admin/sesi/${p.sesi?.id_sesi}`} className="font-medium hover:text-violet-deep">{p.sesi?.kode_booking}</Link> },
              { key: 'klien', label: 'Klien', render: (p) => <><span className="block">{p.sesi?.klien?.nama_lengkap}</span><span className="text-[13px] text-ink-faint">{p.sesi?.klien?.no_hp || ''}</span></> },
              { key: 'layanan', label: 'Layanan & jadwal', render: (p) => <><span className="block">{p.sesi?.layanan?.nama_layanan}</span><span className="text-[13px] text-ink-soft">{p.sesi?.waktu ? `${tanggal(p.sesi.tanggal)}, ${jam(p.sesi.waktu)}` : `Tes, dipesan ${tanggal(p.sesi?.tanggal)}`}</span></> },
              { key: 'nominal', label: 'Nominal', render: (p) => (
                <>
                  <span className="block font-semibold tabular">{rupiah(p.total_bayar)}</span>
                  {p.alasan_ubah_nominal && <span className="block text-[13px] text-ink-faint" title={p.alasan_ubah_nominal}>Diubah: {p.alasan_ubah_nominal}</span>}
                  {status === 'Lunas' && <span className="block text-[13px] text-ink-faint">{p.metode_bayar}</span>}
                </>
              ) },
              { key: 'waktu', label: status === 'Menunggu Pembayaran' ? 'Batas bayar' : 'Dikonfirmasi', render: (p) => <span className="text-[13px]">{waktu(status === 'Menunggu Pembayaran' ? p.batas_bayar : p.tanggal_konfirmasi || p.updated_at)}</span> },
              { key: 'aksi', label: '', render: (p) => (BELUM_LUNAS.includes(p.status_pembayaran) && p.sesi?.status_asesmen !== 'Batal' ? (
                <div className="flex flex-wrap justify-end gap-2">
                  <Button size="sm" onClick={() => setAksi(p)}>Lunas</Button>
                  <Button size="sm" variant="ghost" onClick={() => setNominal(p)}>Ubah nominal</Button>
                </div>
              ) : <span className="flex justify-end"><Badge status={p.status_pembayaran} /></span>) },
            ]} />
          <Pagination satuan="pembayaran" meta={meta} onPage={setPage} />
        </Panel>
      )}
      <ConfirmDialog open={!!aksi} onClose={() => setAksi(null)} onConfirm={verifikasi}
        title="Tandai pembayaran lunas?" confirmLabel="Tandai lunas">
        {aksi && <>{aksi.sesi?.kode_booking}, {aksi.sesi?.klien?.nama_lengkap}, {rupiah(aksi.total_bayar)}. {aksi.sesi?.waktu ? 'Pastikan dana sudah masuk ke rekening. Sesi menjadi terkonfirmasi dan psikolog diberi tahu. Setelah itu isi tautan Zoom atau lokasi sesi di halaman pesanan.' : 'Pastikan dana sudah masuk ke rekening. Setelah itu isi kode token dan tautan tes di halaman pesanan.'}</>}
      </ConfirmDialog>
      {nominal && <UbahNominal row={nominal} onClose={() => setNominal(null)} onDone={() => { setNominal(null); reload(); }} />}
    </>
  );
}
