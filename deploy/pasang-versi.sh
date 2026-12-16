#!/usr/bin/env bash
# Memasang versi baru di server. Dijalankan sebagai root; kode dikirim lewat stdin dari laptop:
#   git archive HEAD | ssh <server> "sudo /srv/arofta/pasang-versi.sh"
# Versi lama tetap jalan sampai versi baru selesai dibangun. Dokumen klien dan .env ada di luar folder versi.
set -euo pipefail
DASAR=/srv/arofta
BARU=$DASAR/versi/$(date +%Y%m%d-%H%M%S)
install -d -o arofta -g arofta -m 750 "$BARU"
sbg() { sudo -u arofta -H "$@"; }
sbg tar -x -C "$BARU"
ln -s $DASAR/backend.env "$BARU/backend/.env"
sbg cp "$BARU/frontend/.env.example" "$BARU/frontend/.env.local"

cd "$BARU/backend"
sbg npm ci --no-audit --no-fund --loglevel=error
[ -L $DASAR/current ] && sbg npm run -s backup
sbg npm run -s db:migrate
sbg npm run -s db:seed
cd "$BARU/frontend"
sbg npm ci --no-audit --no-fund --loglevel=error
systemctl is-active -q arofta-backend || { ln -sfn "$BARU" $DASAR/current; systemctl start arofta-backend; sleep 4; }
sbg env NEXT_TELEMETRY_DISABLED=1 npm run build

ln -sfn "$BARU" $DASAR/current
systemctl restart arofta-backend arofta-frontend
for _ in $(seq 1 30); do
  curl -sf http://127.0.0.1:5000/api/v1/health >/dev/null && curl -sf http://127.0.0.1:3000/ >/dev/null && SEHAT=1 && break
  sleep 1
done
[ "${SEHAT:-}" = 1 ] || { echo "GAGAL: aplikasi tidak merespons, cek journalctl -u arofta-backend -u arofta-frontend"; exit 1; }
# Simpan 3 versi terakhir
ls -1dt $DASAR/versi/* | tail -n +4 | xargs -r rm -rf
echo "BERHASIL: $BARU"
