#!/usr/bin/env bash
# berhenti kalau ada perintah gagal
set -euo pipefail
# file baru cuma bisa dibaca pemiliknya
umask 077

cd "$(dirname "$0")/.."                  # pindah ke folder yang ada compose.yaml
export RESTIC_REPOSITORY="$HOME/backups/restic"         # tempat simpan backup
export RESTIC_PASSWORD_FILE="$HOME/.restic-password"    # file kunci enkripsi
DATA="$HOME/backup-data"                 # folder sementara

rm -rf "$DATA" && mkdir -p "$DATA"       # siapkan folder kosong
trap 'rm -rf "$DATA"' EXIT               # bersihkan saat script selesai

# ekspor database; -T = tanpa terminal
docker compose exec -T db pg_dump -U helpdesk --clean --if-exists helpdesk > "$DATA/db.sql"
# salin lampiran dari container
docker compose cp app:/app/uploads "$DATA/uploads"

restic cat config >/dev/null 2>&1 || restic init        # buat repository kalau belum ada
restic backup "$DATA" --tag helpdesk                    # simpan backup
# simpan 7 harian, 4 mingguan, 3 bulanan; --prune = buang data ga terpakai
restic forget --tag helpdesk --keep-daily 7 --keep-weekly 4 --keep-monthly 3 --prune
