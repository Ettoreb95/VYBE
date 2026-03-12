#!/bin/bash
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/vybe/redis}"
REDIS_CLI="${REDIS_CLI:-redis-cli}"
RETENTION_DAYS="${RETENTION_DAYS:-3}"

mkdir -p "$BACKUP_DIR"

echo "[$TIMESTAMP] Triggering Redis BGSAVE..."
$REDIS_CLI BGSAVE
sleep 3

RDB_PATH=$(redis-cli CONFIG GET dir | tail -1)/$(redis-cli CONFIG GET dbfilename | tail -1)
DEST="$BACKUP_DIR/redis-$TIMESTAMP.rdb"

cp "$RDB_PATH" "$DEST"
gzip "$DEST"
echo "[$TIMESTAMP] Redis backup saved: ${DEST}.gz"

find "$BACKUP_DIR" -name "redis-*.rdb.gz" -mtime +$RETENTION_DAYS -delete

