#!/bin/bash
# Saves the database and uploaded files to backups/. The app is offline for the few seconds it takes.
#   docker/backup.sh                      make a backup
#   docker/backup.sh restore <file.tgz>   replace everything with a backup
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backups; chmod 700 backups
run() { docker run --rm -v content-os_db:/data/db -v content-os_files:/data/files -v "$PWD/backups:/backups" alpine:3 sh -c "$1"; }
start() { docker compose up -d >/dev/null 2>&1; }
if [ "${1:-}" = "restore" ]; then
  f=$(basename "${2:?Which backup file?}"); [ -f "backups/$f" ] || { echo "backups/$f not found"; exit 1; }
  read -rp "This replaces ALL current data with $f. Type yes: " ok; [ "$ok" = "yes" ] || exit 1
  gzip -t "backups/$f"
  docker compose stop >/dev/null 2>&1; trap start EXIT
  run "find /data/db /data/files -mindepth 1 -delete && tar xzpf /backups/$f -C /data"
  echo "Restored $f"
else
  f="content-os-$(date +%Y%m%d-%H%M%S).tgz"
  docker compose stop >/dev/null 2>&1; trap start EXIT
  run "tar czpf /backups/$f -C /data db files && chmod 600 /backups/$f"
  echo "Saved backups/$f. Keep a copy on another machine, together with .env."
fi
