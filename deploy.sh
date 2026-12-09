#!/usr/bin/env bash
# Deploy TOEIC workspace on a small Ubuntu/Debian VM (GCP e2-micro).
# Run from the repo root:  sudo bash deploy.sh
set -euo pipefail

if [ "${EUID}" -ne 0 ]; then
  echo "Run as root: sudo bash deploy.sh"
  exit 1
fi

cd "$(dirname "$0")"

# --- 2GB swap (1GB RAM VM) -------------------------------------------------
if [ ! -f /swapfile ]; then
  echo "==> Adding 2GB swap"
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# --- Docker ----------------------------------------------------------------
if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker"
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

# --- PDF -------------------------------------------------------------------
PDF="READING ETS 2026.pdf"
if [ ! -f "$PDF" ]; then
  echo
  echo "!! Missing: $PDF"
  echo "   Upload the 353MB PDF into $(pwd) using the SSH browser UPLOAD FILE button,"
  echo "   then re-run: sudo bash deploy.sh"
  echo
  exit 1
fi

# --- Caddy basic auth ------------------------------------------------------
if [ ! -f Caddyfile ]; then
  PASSWORD="${TOEIC_PASSWORD:-$(openssl rand -base64 12)}"
  echo "==> Generating Caddy basic auth (user: hien)"
  HASH="$(docker run --rm caddy:2 caddy hash-password --plaintext "$PASSWORD")"
  sed "s|__HASH__|$HASH|" Caddyfile.example > Caddyfile
  chmod 600 Caddyfile
  echo
  echo "=============================================="
  echo " Basic auth user: hien"
  echo " Password:        $PASSWORD"
  echo " Save this now; it will not be shown again."
  echo "=============================================="
  echo
fi

# --- Build + start ---------------------------------------------------------
echo "==> Building and starting containers"
docker compose up -d --build

echo
echo "==> Status"
docker compose ps
echo
echo "Open: https://136-67-191-16.sslip.io"
echo "If HTTPS does not come up, check GCP VPC firewall allows 80/443."
