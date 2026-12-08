#!/bin/bash
# ---------------------------------------------------------------------------
# Backup MongoDB di VYBE con verifica di integrità e restore di prova.
#
#   MONGO_URI="mongodb://user:pass@host:27017/?authSource=admin" \
#   BACKUP_DIR=/var/backups/vybe/mongodb \
#   bash scripts/backup/mongodb-backup.sh
#
# Variabili:
#   MONGO_URI       URI di origine (default mongodb://localhost:27017)
#   DB_NAME         Database da esportare (default vybe)
#   BACKUP_DIR      Cartella di destinazione (default /var/backups/vybe/mongodb)
#   RETENTION_DAYS  Giorni di conservazione (default 7)
#   VERIFY_RESTORE  true|false — ripristina l'archivio in un DB temporaneo
#                   per validarlo, poi lo elimina (default true)
#   VERIFY_DB       Nome del DB temporaneo di verifica (default vybe_restore_verify)
#
# Esito: exit 0 solo se dump, integrità e (se abilitato) restore di prova
# sono andati a buon fine.
# ---------------------------------------------------------------------------
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/vybe/mongodb}"
MONGO_URI="${MONGO_URI:-mongodb://localhost:27017}"
DB_NAME="${DB_NAME:-vybe}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
VERIFY_RESTORE="${VERIFY_RESTORE:-true}"
VERIFY_DB="${VERIFY_DB:-vybe_restore_verify}"
BACKUP_PATH="$BACKUP_DIR/$TIMESTAMP"

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

mongosh_eval() {
  mongosh "$MONGO_URI" --quiet --eval "$1"
}

echo "[$TIMESTAMP] Starting MongoDB backup (db=$DB_NAME)..."
mkdir -p "$BACKUP_PATH"

mongodump \
  --uri="$MONGO_URI" \
  --db="$DB_NAME" \
  --out="$BACKUP_PATH" \
  --gzip

ARCHIVE="$BACKUP_DIR/vybe-backup-$TIMESTAMP.tar.gz"
tar -czf "$ARCHIVE" -C "$BACKUP_PATH" .
rm -rf "$BACKUP_PATH"

# ── Verifica di integrità dell'archivio ────────────────────────────────────
tar -tzf "$ARCHIVE" > /dev/null
BSON_FILES=$(tar -tzf "$ARCHIVE" | grep -c '\.bson\.gz$' || true)
if [ "$BSON_FILES" -eq 0 ]; then
  echo "[$TIMESTAMP] ERROR: l'archivio non contiene collection (.bson.gz)" >&2
  exit 1
fi

DIGEST=$(sha256_of "$ARCHIVE")
echo "$DIGEST" > "$ARCHIVE.sha256"
SIZE=$(du -sh "$ARCHIVE" | cut -f1)
echo "[$TIMESTAMP] Backup OK: $ARCHIVE ($SIZE, $BSON_FILES collection, sha256=$DIGEST)"

# ── Restore di prova su un database temporaneo ─────────────────────────────
if [ "$VERIFY_RESTORE" = "true" ]; then
  echo "[$TIMESTAMP] Verifica restore in $VERIFY_DB..."
  TMP_RESTORE=$(mktemp -d)
  trap 'rm -rf "$TMP_RESTORE"' EXIT
  tar -xzf "$ARCHIVE" -C "$TMP_RESTORE"

  mongorestore \
    --uri="$MONGO_URI" \
    --gzip \
    --drop \
    --nsFrom="$DB_NAME.*" \
    --nsTo="$VERIFY_DB.*" \
    "$TMP_RESTORE"

  DOCS=$(mongosh_eval "
    const target = db.getSiblingDB('$VERIFY_DB');
    let total = 0;
    target.getCollectionNames().forEach((c) => { total += target.getCollection(c).countDocuments(); });
    total;
  ")

  mongosh_eval "db.getSiblingDB('$VERIFY_DB').dropDatabase()" > /dev/null

  if [ "${DOCS:-0}" -eq 0 ]; then
    echo "[$TIMESTAMP] ERROR: il restore di prova non ha ripristinato documenti" >&2
    exit 1
  fi
  echo "[$TIMESTAMP] Restore verificato: $DOCS documenti ripristinati e DB temporaneo rimosso"
fi

# ── Rotazione ──────────────────────────────────────────────────────────────
echo "[$TIMESTAMP] Removing backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -name "vybe-backup-*.tar.gz" -mtime "+$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -name "vybe-backup-*.tar.gz.sha256" -mtime "+$RETENTION_DAYS" -delete

REMAINING=$(find "$BACKUP_DIR" -name "vybe-backup-*.tar.gz" | wc -l | tr -d ' ')
echo "[$TIMESTAMP] Backup rotation done. $REMAINING backups retained."
