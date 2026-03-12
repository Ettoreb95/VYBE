#!/bin/bash
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/vybe/mongodb}"
MONGO_URI="${MONGO_URI:-mongodb://localhost:27017}"
DB_NAME="${DB_NAME:-vybe}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
BACKUP_PATH="$BACKUP_DIR/$TIMESTAMP"

echo "[$TIMESTAMP] Starting MongoDB backup..."
mkdir -p "$BACKUP_PATH"

mongodump \
  --uri="$MONGO_URI" \
  --db="$DB_NAME" \
  --out="$BACKUP_PATH" \
  --gzip

ARCHIVE="$BACKUP_DIR/vybe-backup-$TIMESTAMP.tar.gz"
tar -czf "$ARCHIVE" -C "$BACKUP_PATH" .
rm -rf "$BACKUP_PATH"

SIZE=$(du -sh "$ARCHIVE" | cut -f1)
echo "[$TIMESTAMP] Backup completed: $ARCHIVE ($SIZE)"

echo "[$TIMESTAMP] Removing backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -name "vybe-backup-*.tar.gz" \
  -mtime +$RETENTION_DAYS -delete

REMAINING=$(ls "$BACKUP_DIR"/*.tar.gz 2>/dev/null | wc -l)
echo "[$TIMESTAMP] Backup rotation done. $REMAINING backups retained."

