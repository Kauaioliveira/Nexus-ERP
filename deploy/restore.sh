#!/bin/sh
# Restaura um backup, SUBSTITUINDO os dados atuais do banco.
#   sh deploy/restore.sh backups/nexus-AAAAMMDD-HHMMSS.dump
set -eu
cd "$(dirname "$0")/.."

file="${1:?informe o arquivo de backup}"
[ -f "$file" ] || { echo "Arquivo nao encontrado: $file" >&2; exit 1; }

dc() { docker compose --env-file .env.prod -f docker-compose.prod.yml "$@"; }

printf 'Isso apaga os dados atuais e volta para %s. Digite RESTAURAR: ' "$file"
read -r answer
[ "$answer" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }

# Guarda o estado atual antes de sobrescrever.
dc run --rm -T backup once </dev/null
dc stop web api
# Uma transacao so: se falhar no meio, o banco fica como estava.
dc exec -T postgres pg_restore --username=nexus --dbname=nexus_erp \
  --clean --if-exists --no-owner --single-transaction <"$file"
dc up -d
echo "Restaurado."
