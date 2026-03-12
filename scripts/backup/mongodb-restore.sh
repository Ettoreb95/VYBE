#!/bin/bash
set -euo pipefail

BACKUP_FILE="${1:-}"
MONGO_URI="${MONGO_URI:-mongodb://localhost:27017}"
DB_NAME="${DB_NAME:-vybe}"

if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: $0 <backup-file.tar.gz>"
  exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Error: file not found: $BACKUP_FILE"
  exit 1
fi

RESTORE_DIR=$(mktemp -d)
echo "Extracting backup to $RESTORE_DIR..."
tar -xzf "$BACKUP_FILE" -C "$RESTORE_DIR"

echo "Restoring database $DB_NAME..."
mongorestore \
  --uri="$MONGO_URI" \
  --db="$DB_NAME" \
  --drop \
  --gzip \
  "$RESTORE_DIR/$DB_NAME"

rm -rf "$RESTORE_DIR"
echo "Restore completed successfully."

