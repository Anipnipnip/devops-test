#!/usr/bin/env bash
set -euo pipefail

umask 077

cd "$(dirname "$0")/.."
export RESTIC_REPOSITORY="$HOME/backups/restic"
export RESTIC_PASSWORD_FILE="$HOME/.restic-password"
SNAPSHOT="${1:-latest}"          # pakai: ./restore.sh [id-snapshot], default snapshot terbaru

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

restic restore "$SNAPSHOT" --tag helpdesk --target "$TMP"
SRC="$TMP$HOME/backup-data"

# database: dump dibuat dengan --clean, jadi tabel lama otomatis dihapus lalu dibuat ulang
docker compose exec -T db psql -U helpdesk -d helpdesk -v ON_ERROR_STOP=1 < "$SRC/db.sql"

# lampiran: kosongkan folder lama, salin dari backup, kembalikan kepemilikan ke user node
docker compose exec -T app sh -c 'rm -rf /app/uploads/*'
docker compose cp "$SRC/uploads/." app:/app/uploads
docker compose exec -T -u root app chown -R node:node /app/uploads

echo "Restore selesai dari snapshot: $SNAPSHOT"
