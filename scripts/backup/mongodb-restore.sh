#!/bin/bash
# ---------------------------------------------------------------------------
# Restore MongoDB di VYBE da un archivio prodotto da mongodb-backup.sh.
#
#   MONGO_URI="mongodb://user:pass@host:27017/?authSource=admin" \
#   bash scripts/backup/mongodb-restore.sh /var/backups/vybe/mongodb/vybe-backup-20260101_020000.tar.gz
#
# Uso in caso di rollback: ripristina il database di produzione.
#   bash scripts/backup/mongodb-restore.sh <archivio.tar.gz> [db_destinazione]
#
# Variabili:
#   MONGO_URI    URI di destinazione (default mongodb://localhost:27017)
#   SOURCE_DB    Nome del DB presente nell'archivio (default vybe)
#   TARGET_DB    Nome del DB da sovrascrivere (default = SOURCE_DB)
#   VERIFY_SHA   true|false — verifica il checksum se presente (default true)
#
# ATTENZIONE: usa --drop, i dati presenti nel TARGET_DB vengono sostituiti.
# ---------------------------------------------------------------------------
set -euo pipefail

ARCHIVE="${1:?Uso: mongodb-restore.sh <backup.tar.gz> [db_destinazione]}"
MONGO_URI="${MONGO_URI:-mongodb://localhost:27017}"
SOURCE_DB="${SOURCE_DB:-vybe}"
TARGET_DB="${2:-${TARGET_DB:-$SOURCE_DB}}"
VERIFY_SHA="${VERIFY_SHA:-true}"

if [ ! -f "$ARCHIVE" ]; then
  echo "ERROR: archivio non trovato: $ARCHIVE" >&2
  exit 1
fi

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

if [ "$VERIFY_SHA" = "true" ] && [ -f "$ARCHIVE.sha256" ]; then
  EXPECTED=$(cat "$ARCHIVE.sha256" | tr -d '[:space:]')
  ACTUAL=$(sha256_of "$ARCHIVE")
  if [ "$EXPECTED" != "$ACTUAL" ]; then
    echo "ERROR: checksum non corrispondente. Atteso=$EXPECTED Calcolato=$ACTUAL" >&2
    exit 1
  fi
  echo "Checksum verificato."
fi

tar -tzf "$ARCHIVE" > /dev/null

TMP_RESTORE=$(mktemp -d)
trap 'rm -rf "$TMP_RESTORE"' EXIT
tar -xzf "$ARCHIVE" -C "$TMP_RESTORE"

echo "Restore di $SOURCE_DB -> $TARGET_DB ..."
mongorestore \
  --uri="$MONGO_URI" \
  --gzip \
  --drop \
  --nsFrom="$SOURCE_DB.*" \
  --nsTo="$TARGET_DB.*" \
  "$TMP_RESTORE"

echo "Restore completato in $TARGET_DB."
