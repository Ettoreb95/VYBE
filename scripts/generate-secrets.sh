#!/usr/bin/env bash
set -euo pipefail

OUT_FILE="${1:-.env.production}"

gen() {
  openssl rand -base64 32
}

if [[ -f "$OUT_FILE" ]]; then
  echo "Errore: $OUT_FILE esiste già. Passa un nome diverso o elimina il file." >&2
  exit 1
fi

{
  echo "JWT_ACCESS_SECRET=$(gen)"
  echo "JWT_REFRESH_SECRET=$(gen)"
  echo "MONGO_ROOT_PASSWORD=$(gen)"
  echo "REDIS_PASSWORD=$(gen)"
  echo "# CLOUDINARY_CLOUD_NAME="
  echo "# CLOUDINARY_API_KEY="
  echo "# CLOUDINARY_API_SECRET="
  echo "# CORS_ORIGIN=https://tuo-dominio.tld"
  echo "NODE_ENV=production"
} > "$OUT_FILE"

echo "Creato $OUT_FILE con segreti generati."
