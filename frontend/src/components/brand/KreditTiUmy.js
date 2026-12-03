import Image from 'next/image';
import logoTiUmy from '../../../public/brand/logo-ti-umy.png';

/** Keterangan pengembang aplikasi: mahasiswa Teknologi Informasi UMY (footer beranda dan halaman masuk/daftar). */
export default function KreditTiUmy({ className = '' }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <Image src={logoTiUmy} alt="Logo Teknologi Informasi UMY" className="h-11 w-auto shrink-0" sizes="27px" />
      <p className="text-[13px] leading-snug text-ink-soft">
        Dikembangkan oleh mahasiswa Teknologi Informasi Universitas Muhammadiyah Yogyakarta
      </p>
    </div>
  );
}
