set -euo pipefail

umask 077

cd "$(dirname "$0")/.."
export RESTIC_REPOSITORY="$HOME/backups/restic"
export RESTIC_PASSWORD_FILE="$HOME/.restic-password"
DATA="$HOME/backup-data"

rm -rf "$DATA" && mkdir -p "$DATA"
trap 'rm -rf "$DATA"' EXIT

docker compose exec -T db pg_dump -U helpdesk --clean --if-exists helpdesk > "$DATA/db.sql"

docker compose cp app:/app/uploads "$DATA/uploads"

restic cat config >/dev/null 2>&1 || restic init
restic backup "$DATA" --tag helpdesk

restic forget --tag helpdesk --keep-daily 7 --keep-weekly 4 --keep-monthly 3 --prune
