#!/usr/bin/env bash
# Mengisi username dan password SMTP di .env server lalu menguji koneksinya (tanpa mengirim email).
# Jalankan: sudo /srv/arofta/isi-smtp.sh   Password tidak ditampilkan di layar.
set -euo pipefail
ENVF=/srv/arofta/backend.env
read -rp "Username SMTP: " SMTP_U
read -rsp "Password SMTP (tidak terlihat saat ditempel): " SMTP_P; echo
[ -n "$SMTP_U" ] && [ -n "$SMTP_P" ] || { echo "GAGAL: username dan password wajib diisi. Tidak ada yang diubah."; exit 1; }
cp -p $ENVF $ENVF.sebelum
SMTP_U="$SMTP_U" SMTP_P="$SMTP_P" python3 - $ENVF <<'PY'
import os, re, sys
p = sys.argv[1]; s = open(p).read()
u, w = os.environ['SMTP_U'].strip(), os.environ['SMTP_P'].strip()
if "'" in u + w: sys.exit("GAGAL: karakter ' tidak didukung. Tidak ada yang diubah.")
for k, v in {'SMTP_HOST': 'smtp.sumopod.com', 'SMTP_PORT': '465', 'SMTP_SECURE': 'true', 'SMTP_USER': f"'{u}'", 'SMTP_PASSWORD': f"'{w}'"}.items():
    s, n = re.subn(rf'(?m)^{k}=.*$', lambda m: f'{k}={v}', s); assert n == 1, k
open(p, 'w').write(s)
PY
cd /srv/arofta/current/backend
if sudo -u arofta node -e "
const env=require('./src/config/env');const m=env.mail;
require('nodemailer').createTransport({host:m.host,port:m.port,secure:m.secure,auth:{user:m.user,pass:m.password},connectionTimeout:15000}).verify()
.then(()=>process.exit(0),(e)=>{console.error('Pesan server email:',e.message);process.exit(1)})"; then
  rm -f $ENVF.sebelum; systemctl restart arofta-backend; echo "BERHASIL: email tersambung"
else
  mv $ENVF.sebelum $ENVF; echo "GAGAL: username atau password belum cocok. Pengaturan lama dikembalikan, silakan ulangi."; exit 1
fi
