#!/bin/bash
# Writes .env with fresh passwords and a signing certificate. Usage:
#   ./setup.sh                               try it on this computer (http://localhost:3300)
#   ./setup.sh sign.youragency.com           a real server, behind HTTPS
set -euo pipefail
cd "$(dirname "$0")"
[ -e .env ] && { echo ".env already exists. Keep it: its keys unlock your signed documents."; exit 1; }
command -v openssl >/dev/null || { echo "Install openssl first."; exit 1; }
domain=${1:-}
[[ -z "$domain" || ( "$domain" =~ ^[A-Za-z0-9.-]+$ && "$domain" == *.* ) ]] || { echo "That doesn't look like a domain."; exit 1; }

umask 077
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
pass=$(openssl rand -hex 16)
openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=${domain:-Content OS local}" -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
legacy=$(openssl pkcs12 -help 2>&1 | grep -q -- '-legacy' && echo -legacy || true)
openssl pkcs12 -export $legacy -inkey "$tmp/key.pem" -in "$tmp/cert.pem" -out "$tmp/cert.p12" -passout "pass:$pass"

if [ -n "$domain" ]; then
  mail="# Any SMTP server. Without it, Documenso can't confirm your account or send the signed copy.
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_ADDRESS=contracts@$domain"
else
  mail="# The app's local test inbox: http://localhost:54324 (npm run dev). With the Docker demo, see docs/DOCUMENSO.md
SMTP_HOST=host.docker.internal
SMTP_PORT=54325
SMTP_IGNORE_TLS=true
SMTP_FROM_ADDRESS=contracts@example.com"
fi
cat > .env <<EOF
DOCUMENSO_URL=${domain:+https://$domain}
PORT=3300${domain:+
COMPOSE_FILE=docker-compose.yml:docker-compose.server.yml}
DISABLE_SIGNUP=false
$mail

# Keep these private, and back this file up together with the database.
DB_PASSWORD=$(openssl rand -hex 24)
NEXTAUTH_SECRET=$(openssl rand -hex 32)
ENCRYPTION_KEY_1=$(openssl rand -hex 32)
ENCRYPTION_KEY_2=$(openssl rand -hex 32)
CERT_PASSWORD=$pass
CERT_P12=$(openssl base64 -A -in "$tmp/cert.p12")
EOF
[ -n "$domain" ] || { sed 's|^DOCUMENSO_URL=.*|DOCUMENSO_URL=http://localhost:3300|' .env > "$tmp/env" && cat "$tmp/env" > .env; }
if [ -n "$domain" ]; then # the app's Caddy also serves this address
  printf '%s {\n\treverse_proxy documenso:3000\n}\n' "$domain" > ../sites/documenso.caddy; chmod 644 ../sites/documenso.caddy
fi
echo "Wrote .env. Next: docker compose up -d"
