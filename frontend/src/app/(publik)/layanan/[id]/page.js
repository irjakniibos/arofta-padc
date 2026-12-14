import Link from 'next/link';
import { notFound } from 'next/navigation';
import { serverGet } from '@/lib/server-api';
import { rupiah, durasi } from '@/lib/format';
import Button from '@/components/ui/Button';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const l = await serverGet(`/layanan/${Number(id)}`);
  return { title: l ? l.nama_layanan : 'Layanan' };
}

const PERSIAPAN = {
  Dewasa: 'Lengkapi Formulir Identitas Klien di dashboard sebelum memesan: data pribadi, data keluarga, serta kegiatan (hobi, kursus, organisasi).',
  Anak: 'Orang tua melengkapi Formulir Informasi Anak: data anak, data orang tua, saudara kandung, dan orang lain yang tinggal serumah.',
  'Tidak Ada': 'Lengkapi data diri dan data orang tua di dashboard sebelum memesan.',
};

export default async function DetailLayananPage({ params }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const l = await serverGet(`/layanan/${id}`);
  if (!l) notFound();
  const tes = l.jenis_layanan === 'Tes';

  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <Link href="/layanan" className="text-sm text-ink-soft hover:text-ink">Layanan</Link>
      <div className="mt-4 grid gap-12 [&>*]:min-w-0 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="text-sm text-violet-deep">{l.kategori}</p>
          <h1 className="mt-1 font-serif text-4xl font-medium">{l.nama_layanan}</h1>
          {l.deskripsi && <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-soft">{l.deskripsi}</p>}
          <h2 className="mt-10 text-lg font-semibold">Sebelum memesan</h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-soft">{PERSIAPAN[l.jenis_intake]}</p>
          <h2 className="mt-8 text-lg font-semibold">Alur layanan</h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
            {tes
              ? 'Setelah memesan, transfer ke rekening yang tampil di halaman pesanan lalu konfirmasi lewat WhatsApp admin. Setelah pembayaran diverifikasi, kode token dan tautan tes tampil di dashboard Anda dan dikirim lewat WhatsApp.'
              : 'Pilih jadwal dan psikolog, transfer ke rekening yang tampil di halaman pesanan, lalu konfirmasi lewat WhatsApp admin. Tautan Zoom (online) atau lokasi (tatap muka) tampil di dashboard dan dikirim lewat WhatsApp. Setelah sesi, laporan hasil dapat diunduh dari dashboard bila layanan menyertakan laporan.'}
          </p>
        </div>
        <aside className="h-fit rounded-panel border border-line p-6">
          <dl className="space-y-4 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Biaya</dt><dd className="text-xl font-semibold tabular">{rupiah(l.harga)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Jenis</dt><dd>{tes ? 'Tes asesmen' : 'Konsultasi'}</dd></div>
            {!tes && <div className="flex justify-between gap-4"><dt className="text-ink-soft">Durasi sesi</dt><dd>{durasi(l.durasi_menit)}</dd></div>}
            <div className="flex justify-between gap-4"><dt className="text-ink-soft">Pelaksanaan</dt><dd>{tes ? 'Daring, link via WhatsApp' : 'Online atau tatap muka'}</dd></div>
          </dl>
          <Button href={`/klien/booking?layanan=${l.id_layanan}`} size="lg" className="mt-6 w-full">Pesan layanan ini</Button>
          {!tes && <Link href="/jadwal" className="mt-3 block text-center text-sm text-violet-deep hover:underline">Cek jadwal tersedia dulu</Link>}
        </aside>
      </div>
    </div>
  );
}
