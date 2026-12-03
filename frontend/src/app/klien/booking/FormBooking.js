'use client';

/**
 * Pemesanan layanan (alur revisi):
 * - Tes asesmen: pilih tes dan siapa yang diperiksa, tanpa jadwal. Link + kode token dikirim admin via WhatsApp.
 * - Konsultasi: pilih jadwal per jam + psikolog, Online/Offline, dan unggah hasil tes bila terkait tes asesmen.
 * Tombol "Pesan" membuka kotak konfirmasi; setelah disetujui pesanan dibuat dan WhatsApp admin terbuka
 * dengan pesan berisi detail pesanan (rekening dikirim admin di WhatsApp, tidak ditampilkan di web).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import PageHeader from '@/components/layout/PageHeader';
import KalenderBulan from '@/components/kalender/KalenderBulan';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import Spinner from '@/components/ui/Spinner';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Select, Textarea, Checkbox } from '@/components/ui/Field';
import PanduanPemesanan from '@/components/klien/PanduanPemesanan';
import { Loading } from '@/components/ui/DataState';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { rupiah, durasi, jam, tanggal, inisial } from '@/lib/format';
import { tautanWa, pesanPesanan, diLuarJamKerja, PESAN_LUAR_JAM_KERJA } from '@/lib/whatsapp';
import { fotoPsikolog } from '@/lib/foto';

const now = new Date();
const JENIS = [
  { value: 'Tes', label: 'Tes asesmen', keterangan: 'Dikerjakan secara daring. Link dan kode token dikirim admin melalui WhatsApp setelah pembayaran.' },
  { value: 'Konsultasi', label: 'Konsultasi psikolog', keterangan: 'Sesi 1 jam bersama psikolog, online atau offline, pada jadwal yang Anda pilih.' },
];
const HASIL_TES = { accept: '.pdf,.png,.jpg,.jpeg,.doc,.docx', maksByte: 5 * 1024 * 1024 };

function Langkah({ no, judul, children, selesai }) {
  return (
    <section className="rounded-panel border border-line bg-white">
      <h2 className="flex items-center gap-3 border-b border-line px-5 py-3.5 text-[15px] font-semibold">
        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] tabular ${selesai ? 'bg-violet text-white' : 'border border-violet text-violet-deep'}`}>{no}</span>
        {judul}
      </h2>
      <div className="px-5 py-5">{children}</div>
    </section>
  );
}

function FotoKecil({ p, size = 'h-10 w-10 text-sm' }) {
  const src = fotoPsikolog(p);
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt={p.nama_lengkap} className={`${size} shrink-0 rounded-full border border-line object-cover`} />;
  return <span className={`flex ${size} shrink-0 items-center justify-center rounded-full border border-line bg-white font-serif text-violet-deep`}>{inisial(p.nama_lengkap)}</span>;
}

export default function FormBooking() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const fileRef = useRef(null);
  const [layanan, setLayanan] = useState(null);
  const [profil, setProfil] = useState(null);
  const [jenis, setJenis] = useState(params.get('jenis') === 'Tes' ? 'Tes' : params.get('jenis') === 'Konsultasi' ? 'Konsultasi' : '');
  const [pilihan, setPilihan] = useState({ id_layanan: params.get('layanan') || '', id_klien: '', tipe_sesi: 'Online', catatan_klien: '' });
  const [periode, setPeriode] = useState({ tahun: now.getFullYear(), bulan: now.getMonth() + 1 });
  const [ringkasan, setRingkasan] = useState(null);
  const [terdekat, setTerdekat] = useState(null);
  // Kalender otomatis membuka bulan pertama yang punya slot, cukup sekali per jenis sesi
  const sudahLompat = useRef(false);
  const [tgl, setTgl] = useState(null);
  const [slots, setSlots] = useState(null);
  const [slot, setSlot] = useState(null);
  const [terkaitTes, setTerkaitTes] = useState(false);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [setuju, setSetuju] = useState(false);
  // Wajib dicentang setiap kali memesan (tidak disimpan)
  const [bacaPanduan, setBacaPanduan] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [lembaga, setLembaga] = useState({});
  const [error, setError] = useState(null);
  const [formKurang, setFormKurang] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/layanan'), api.get('/klien/profil'), api.get('/info-lembaga')]).then(([l, p, info]) => {
      setLayanan(l.data); setProfil(p.data); setLembaga(info.data || {});
      setPilihan((s) => ({ ...s, id_klien: s.id_klien || String(p.data[0]?.id_klien || '') }));
      // ?layanan= dari halaman layanan publik: jenis mengikuti layanan
      const awal = l.data.find((x) => String(x.id_layanan) === params.get('layanan'));
      if (awal) setJenis(awal.jenis_layanan);
    }).catch((e) => setError(e.message));
  }, [params]);

  // ?jadwal= dari halaman jadwal publik: langsung konsultasi pada slot tersebut
  useEffect(() => {
    const idJadwal = Number(params.get('jadwal'));
    if (!idJadwal) return;
    setJenis('Konsultasi');
    api.get('/jadwal/tersedia').then((r) => {
      const s = r.data.find((x) => x.id_jadwal === idJadwal);
      if (!s) return;
      const [y, m] = s.tanggal.split('-').map(Number);
      setPeriode({ tahun: y, bulan: m }); setTgl(s.tanggal); setSlot(s);
      if (s.tipe_sesi !== 'Keduanya') setPilihan((p) => ({ ...p, tipe_sesi: s.tipe_sesi }));
    }).catch(() => {});
  }, [params]);

  const konsultasi = jenis === 'Konsultasi';

  useEffect(() => {
    if (!konsultasi) return;
    setRingkasan(null);
    api.get('/jadwal/kalender', { ...periode, tipe_sesi: pilihan.tipe_sesi })
      .then((r) => {
        const t = r.data.tanggal_terdekat;
        setTerdekat(t);
        if (!r.data.tanggal.length && t && !sudahLompat.current) {
          sudahLompat.current = true;
          const [y, m] = t.split('-').map(Number);
          if (y !== periode.tahun || m !== periode.bulan) { setPeriode({ tahun: y, bulan: m }); return; }
        }
        sudahLompat.current = true;
        setRingkasan(Object.fromEntries(r.data.tanggal.map((x) => [x.tanggal, x])));
      }).catch((e) => setError(e.message));
  }, [periode, pilihan.tipe_sesi, konsultasi]);

  useEffect(() => {
    if (!tgl || !konsultasi) { setSlots(null); return; }
    setSlots(null);
    api.get('/jadwal/tersedia', { tanggal: tgl, tipe_sesi: pilihan.tipe_sesi }).then((r) => setSlots(r.data)).catch((e) => setError(e.message));
  }, [tgl, pilihan.tipe_sesi, konsultasi]);

  const daftarLayanan = useMemo(() => (layanan || []).filter((l) => l.jenis_layanan === jenis), [layanan, jenis]);
  const lay = useMemo(() => daftarLayanan.find((l) => String(l.id_layanan) === String(pilihan.id_layanan)), [daftarLayanan, pilihan.id_layanan]);

  if (!layanan || !profil) return error ? <Alert type="error">{error}</Alert> : <Loading />;

  const profilDipilih = profil.find((p) => String(p.id_klien) === pilihan.id_klien);
  const fileOk = !konsultasi || !terkaitTes || (file && !fileError);
  const siap = lay && pilihan.id_klien && (!konsultasi || slot) && fileOk && setuju && bacaPanduan;
  const waMendesak = tautanWa(lembaga.kontak_whatsapp, 'Halo AROFTA PADC, saya membutuhkan layanan psikologi secepatnya (hari ini). Mohon informasi jadwal yang tersedia.');
  const luarJamKerja = diLuarJamKerja();

  const gantiJenis = (v) => { setJenis(v); setPilihan({ ...pilihan, id_layanan: '' }); setSlot(null); setTgl(null); setFormKurang(null); };

  const pilihFile = (e) => {
    const f = e.target.files?.[0] || null;
    setFileError(null);
    if (f) {
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
      if (!HASIL_TES.accept.split(',').includes(ext)) setFileError('Format harus PDF, PNG, JPG, atau Word (.doc/.docx)');
      else if (f.size > HASIL_TES.maksByte) setFileError('Ukuran file maksimal 5 MB');
    }
    setFile(f);
  };

  const pesan = async () => {
    // Jendela dibuka sebelum menunggu server agar tidak diblokir browser sebagai pop-up
    const wa = window.open('', '_blank');
    try {
      const body = new FormData();
      body.append('id_klien', pilihan.id_klien);
      body.append('id_layanan', pilihan.id_layanan);
      body.append('setuju_persetujuan', 'true');
      if (pilihan.catatan_klien) body.append('catatan_klien', pilihan.catatan_klien);
      if (konsultasi) {
        body.append('id_jadwal', String(slot.id_jadwal));
        body.append('tipe_sesi', pilihan.tipe_sesi);
        body.append('terkait_tes', String(terkaitTes));
        if (terkaitTes && file) body.append('hasil_tes', file);
      }
      const r = await api.post('/klien/booking', body);
      const link = tautanWa(r.data.info_pembayaran?.kontak_whatsapp, pesanPesanan(r.data));
      if (wa && link) { wa.opener = null; wa.location.href = link; } else if (wa) wa.close();
      toast('Pesanan dibuat. Lanjutkan konfirmasi di WhatsApp admin.');
      router.replace(`/klien/sesi/${r.data.id_sesi}`);
    } catch (e) {
      if (wa) wa.close();
      setKonfirmasi(false);
      toast(e.message, 'error');
      if (e.status === 400 && /Lengkapi formulir/.test(e.message)) setFormKurang(e.message);
      if (e.status === 409 && konsultasi) { setSlot(null); setTgl(null); setPeriode({ ...periode }); }
    }
  };

  return (
    <>
      <PageHeader title="Pesan layanan" description="Pilih jenis layanan, siapa yang diperiksa, lalu konfirmasi pesanan melalui WhatsApp admin." />
      <Alert type="info" className="mb-6" title="Butuh konsultasi hari ini?">
        Pemesanan konsultasi online paling lambat {lembaga.batas_booking_jam || 3} jam sebelum jadwal.
        {waMendesak ? <> Untuk kebutuhan mendesak, <a href={waMendesak} target="_blank" rel="noopener noreferrer" className="font-semibold underline">hubungi admin melalui WhatsApp</a> agar dijadwalkan langsung.</> : ' Untuk kebutuhan mendesak, hubungi admin AROFTA PADC.'}
        {' '}Dalam keadaan darurat (misalnya ada keinginan menyakiti diri), segera hubungi 112 atau datang ke IGD rumah sakit terdekat.
      </Alert>
      <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Langkah no={1} judul="Panduan pemesanan" selesai={bacaPanduan}>
            <PanduanPemesanan batasJam={lembaga.batas_booking_jam} />
            <Checkbox className="mt-6 border-t border-line pt-4" checked={bacaPanduan} onChange={(e) => setBacaPanduan(e.target.checked)}>
              Saya sudah membaca panduan pemesanan di atas.
            </Checkbox>
          </Langkah>

          {bacaPanduan && (
          <Langkah no={2} judul="Jenis layanan" selesai={!!jenis}>
            <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
              {JENIS.map((j) => (
                <button key={j.value} type="button" role="radio" aria-checked={jenis === j.value} onClick={() => gantiJenis(j.value)}
                  className={`rounded-control border px-4 py-3 text-left ${jenis === j.value ? 'border-violet bg-violet-tint' : 'border-line hover:border-violet-line'}`}>
                  <span className="block text-[15px] font-semibold">{j.label}</span>
                  <span className="mt-1 block text-[13px] leading-relaxed text-ink-soft">{j.keterangan}</span>
                </button>
              ))}
            </div>
          </Langkah>
          )}

          {bacaPanduan && jenis && (
            <Langkah no={3} judul={konsultasi ? 'Layanan konsultasi dan profil' : 'Tes dan profil'} selesai={!!lay && !!pilihan.id_klien}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label={konsultasi ? 'Layanan konsultasi' : 'Tes'} required value={pilihan.id_layanan} placeholder="Pilih layanan"
                  options={daftarLayanan.map((l) => ({ value: String(l.id_layanan), label: `${l.nama_layanan} (${rupiah(l.harga)})` }))}
                  onChange={(e) => { setPilihan({ ...pilihan, id_layanan: e.target.value }); setFormKurang(null); }} />
                <Select label="Yang diperiksa" required value={pilihan.id_klien}
                  options={profil.map((p) => ({ value: String(p.id_klien), label: `${p.nama_lengkap}${p.hubungan_akun !== 'Diri Sendiri' ? ` (${p.hubungan_akun.toLowerCase()})` : ''}` }))}
                  onChange={(e) => { setPilihan({ ...pilihan, id_klien: e.target.value }); setFormKurang(null); }} />
              </div>
              {lay && <p className="mt-3 text-sm text-ink-soft">{lay.deskripsi}{konsultasi ? ` Durasi ${durasi(60)}.` : lay.durasi_menit ? ` Perkiraan waktu pengerjaan ${durasi(lay.durasi_menit)}.` : ''}</p>}
              <p className="mt-3 text-[13px] text-ink-faint">
                Formulir data diri{profilDipilih?.hubungan_akun === 'Anak' ? ', data anak, dan data orang tua' : ' dan data keluarga'} wajib lengkap sebelum memesan, termasuk nomor WhatsApp Anda.{' '}
                {pilihan.id_klien && <Link className="font-semibold text-violet-deep underline" href={`/klien/profil/${pilihan.id_klien}`}>Periksa formulir</Link>}
              </p>
              {formKurang && (
                <Alert type="warning" className="mt-4" title="Formulir belum lengkap">
                  {formKurang}{' '}
                  <Link className="font-semibold underline" href={`/klien/profil/${/data diri Anda/.test(formKurang) ? profil.find((p) => p.hubungan_akun === 'Diri Sendiri')?.id_klien : pilihan.id_klien}`}>Lengkapi sekarang</Link>
                </Alert>
              )}
            </Langkah>
          )}

          {bacaPanduan && konsultasi && (
            <Langkah no={4} judul="Jadwal dan psikolog" selesai={!!slot}>
              <fieldset className="mb-5">
                <legend className="mb-2 text-sm font-medium">Jenis sesi</legend>
                <div className="flex flex-wrap gap-2">
                  {[['Online', 'Online (Zoom)'], ['Offline', 'Offline di klinik']].map(([v, l]) => (
                    <label key={v} className={`cursor-pointer rounded-control border px-4 py-2 text-sm ${pilihan.tipe_sesi === v ? 'border-violet bg-violet-tint font-semibold text-violet-deep' : 'border-line'}`}>
                      <input type="radio" name="tipe" value={v} className="sr-only" checked={pilihan.tipe_sesi === v}
                        onChange={() => { sudahLompat.current = false; setPilihan({ ...pilihan, tipe_sesi: v }); setTgl(null); setSlot(null); }} />{l}
                    </label>
                  ))}
                </div>
              </fieldset>
              <p className="mb-3 text-[13px] leading-relaxed text-ink-soft">
                Pilih tanggal yang memiliki jadwal tersedia (ditandai jumlah jam). Tanggal abu-abu berarti belum ada psikolog yang praktik.
                Setelah memilih tanggal, pilih jam dan psikolog.
              </p>
              <div className="relative">
                <KalenderBulan tahun={periode.tahun} bulan={periode.bulan} minBulan={{ tahun: now.getFullYear(), bulan: now.getMonth() + 1 }}
                  onGanti={(tahun, bulan) => { setPeriode({ tahun, bulan }); setTgl(null); setSlot(null); }}
                  dipilih={tgl} onPilih={(d) => { setTgl(d); setSlot(null); }} aktif={(iso) => !!ringkasan?.[iso]}
                  renderIsi={(iso) => ringkasan?.[iso] && <span className="mt-auto text-[11px] text-violet-deep sm:text-[12px]">{ringkasan[iso].slot_tersedia} jam</span>} />
                {!ringkasan && <div className="absolute inset-0 flex items-center justify-center bg-white/60"><Spinner /></div>}
              </div>
              {ringkasan && Object.keys(ringkasan).length === 0 && (
                <Alert type="info" className="mt-4" title="Belum ada jadwal tersedia di bulan ini">
                  {terdekat ? (
                    <>Jadwal terdekat tersedia pada {tanggal(terdekat, { hari: true })}.{' '}
                      <button type="button" className="font-semibold underline" onClick={() => { const [y, m] = terdekat.split('-').map(Number); setPeriode({ tahun: y, bulan: m }); setTgl(null); setSlot(null); }}>Lihat bulan tersebut</button>
                    </>
                  ) : (
                    <>Belum ada jadwal {pilihan.tipe_sesi === 'Online' ? 'online' : 'tatap muka'} yang bisa dipesan.{' '}
                      <button type="button" className="font-semibold underline" onClick={() => { const b = periode.bulan === 12 ? { tahun: periode.tahun + 1, bulan: 1 } : { tahun: periode.tahun, bulan: periode.bulan + 1 }; setPeriode(b); setTgl(null); setSlot(null); }}>Lihat bulan berikutnya</button>
                    </>
                  )}
                  {waMendesak && <> Atau <a href={waMendesak} target="_blank" rel="noopener noreferrer" className="font-semibold underline">tanyakan jadwal ke admin melalui WhatsApp</a>.</>}
                </Alert>
              )}
              {tgl && (
                <div className="mt-5">
                  <p className="text-sm font-medium">Jam tersedia, {tanggal(tgl, { hari: true })}</p>
                  {!slots ? <div className="py-4"><Spinner /></div> : (
                    <div role="radiogroup" className="mt-3 grid gap-2 sm:grid-cols-2">
                      {slots.map((s) => {
                        const aktif = slot?.id_jadwal === s.id_jadwal;
                        return (
                          <button key={s.id_jadwal} type="button" role="radio" aria-checked={aktif} onClick={() => setSlot(s)}
                            className={`rounded-control border px-4 py-3 text-left text-sm ${aktif ? 'border-violet bg-violet-tint' : 'border-line hover:border-violet-line'}`}>
                            <span className="flex items-center gap-3">
                              <FotoKecil p={s.psikolog} />
                              <span>
                                <span className="block font-semibold tabular">{jam(s.jam_mulai)}–{jam(s.jam_selesai)} WIB</span>
                                <span className="text-ink-soft">{s.psikolog.nama_lengkap}</span>
                              </span>
                            </span>
                          </button>
                        );
                      })}
                      {slots.length === 0 && <p className="text-sm text-ink-faint">Jam pada tanggal ini sudah terisi.</p>}
                    </div>
                  )}
                </div>
              )}
            </Langkah>
          )}

          {bacaPanduan && konsultasi && (
            <Langkah no={5} judul="Hasil tes asesmen" selesai={terkaitTes ? !!file && !fileError : true}>
              <Checkbox checked={terkaitTes} onChange={(e) => { setTerkaitTes(e.target.checked); if (!e.target.checked) { setFile(null); setFileError(null); } }}>
                Konsultasi ini terkait hasil tes asesmen yang sudah saya kerjakan
              </Checkbox>
              {terkaitTes && (
                <div className="mt-4">
                  <label htmlFor="hasil-tes" className="text-sm font-medium">File hasil tes <span className="text-danger">*</span></label>
                  <input id="hasil-tes" ref={fileRef} type="file" accept={HASIL_TES.accept} onChange={pilihFile}
                    className="mt-2 block w-full text-sm file:mr-3 file:rounded-control file:border file:border-line file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-mist" />
                  <p className={`mt-1.5 text-[13px] ${fileError ? 'text-danger' : 'text-ink-faint'}`}>
                    {fileError || 'Wajib diunggah. PDF, PNG, JPG, atau Word, maksimal 5 MB. Hanya Anda, psikolog yang menangani, dan admin yang dapat membukanya.'}
                  </p>
                </div>
              )}
            </Langkah>
          )}

          {bacaPanduan && jenis && (
            <Langkah no={konsultasi ? 6 : 4} judul={konsultasi ? 'Catatan untuk psikolog (opsional)' : 'Catatan untuk admin (opsional)'}>
              <Textarea label={konsultasi ? 'Hal yang perlu diketahui psikolog sebelum sesi' : 'Keperluan tes atau hal lain yang perlu diketahui admin'} maxLength={1000} rows={3}
                value={pilihan.catatan_klien} onChange={(e) => setPilihan({ ...pilihan, catatan_klien: e.target.value })} />
            </Langkah>
          )}
        </div>

        <aside className="h-fit rounded-panel border border-line bg-white lg:sticky lg:top-24">
          <h2 className="border-b border-line px-5 py-3.5 text-[15px] font-semibold">Ringkasan</h2>
          <dl className="space-y-3 px-5 py-4 text-sm">
            <div><dt className="text-ink-faint">Layanan</dt><dd className="font-medium">{lay?.nama_layanan || '-'}</dd></div>
            <div><dt className="text-ink-faint">Diperiksa</dt><dd className="font-medium">{profilDipilih?.nama_lengkap || '-'}</dd></div>
            {konsultasi && (
              <>
                <div><dt className="text-ink-faint">Jadwal</dt><dd className="font-medium">{slot ? `${tanggal(slot.tanggal, { hari: true })}, ${jam(slot.jam_mulai)} WIB` : '-'}</dd></div>
                <div>
                  <dt className="text-ink-faint">Psikolog</dt>
                  <dd className="mt-1 flex items-center gap-2 font-medium">{slot?.psikolog ? <><FotoKecil p={slot.psikolog} size="h-6 w-6 text-[10px]" /><span>{slot.psikolog.nama_lengkap}</span></> : '-'}</dd>
                </div>
                <div><dt className="text-ink-faint">Sesi</dt><dd className="font-medium">{pilihan.tipe_sesi}</dd></div>
                <div><dt className="text-ink-faint">Hasil tes</dt><dd className="font-medium">{terkaitTes ? (file ? file.name : 'Belum diunggah') : 'Tidak terkait'}</dd></div>
              </>
            )}
            <div className="flex items-baseline justify-between border-t border-line pt-3"><dt>Total</dt><dd className="text-xl font-semibold tabular">{lay ? rupiah(lay.harga) : '-'}</dd></div>
          </dl>
          <div className="px-5 pb-5">
            <Checkbox className="mb-4" checked={setuju} onChange={(e) => setSetuju(e.target.checked)}>
              {profilDipilih && profilDipilih.hubungan_akun !== 'Diri Sendiri' ? 'Sebagai orang tua/wali, saya' : 'Saya'} telah membaca dan menyetujui{' '}
              <Link href="/persetujuan-layanan" target="_blank" className="font-semibold text-violet-deep underline">Persetujuan Layanan Psikologi</Link>.
            </Checkbox>
            <Button className="w-full" size="lg" disabled={!siap} onClick={() => setKonfirmasi(true)}>Pesan</Button>
            <p className="mt-3 text-[12px] leading-relaxed text-ink-faint">Setelah memesan, WhatsApp admin terbuka dengan detail pesanan. Admin membalas dengan informasi rekening; kirim bukti transfer di percakapan yang sama.</p>
          </div>
        </aside>
      </div>

      <ConfirmDialog open={konfirmasi} onClose={() => setKonfirmasi(false)} onConfirm={pesan} title="Pesan layanan ini?" confirmLabel="Pesan dan buka WhatsApp">
        <p>
          Terima kasih sudah memesan layanan {lay?.nama_layanan} ({lay ? rupiah(lay.harga) : '-'}) untuk {profilDipilih?.nama_lengkap}
          {konsultasi && slot ? ` pada ${tanggal(slot.tanggal, { hari: true })} pukul ${jam(slot.jam_mulai)} WIB bersama ${slot.psikolog.nama_lengkap}` : ''}.
        </p>
        <p>WhatsApp admin AROFTA PADC akan terbuka dengan pesan berisi detail pesanan. Kirim pesan tersebut, lalu admin membalas dengan informasi rekening untuk pembayaran.</p>
        {luarJamKerja && <Alert type="warning">{PESAN_LUAR_JAM_KERJA}</Alert>}
      </ConfirmDialog>
    </>
  );
}
