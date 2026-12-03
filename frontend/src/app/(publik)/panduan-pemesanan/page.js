import Button from '@/components/ui/Button';
import { serverGet } from '@/lib/server-api';
import PanduanPemesanan from '@/components/klien/PanduanPemesanan';

export const metadata = { title: 'Panduan pemesanan' };

export default async function PanduanPemesananPage() {
  const info = await serverGet('/info-lembaga', { revalidate: 300, fallback: {} });
  return (
    <div className="mx-auto max-w-5xl px-5 py-14">
      <h1 className="font-serif text-4xl font-medium">Panduan pemesanan</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
        AROFTA PADC melayani dua jenis pemesanan: tes asesmen yang dikerjakan secara daring, dan konsultasi bersama psikolog sesuai jadwal.
        Baca langkah berikut sebelum memesan.
      </p>
      <div className="mt-10 rounded-panel border border-line bg-white p-6">
        <PanduanPemesanan batasJam={info.batas_booking_jam} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button href="/klien/booking">Pesan layanan</Button>
        <Button href="/layanan" variant="secondary">Lihat layanan dan harga</Button>
      </div>
    </div>
  );
}
