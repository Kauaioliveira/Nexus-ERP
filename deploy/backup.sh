#!/bin/sh
# Backup do banco em /backups.
#   loop: um agora e outro a cada 24 h (padrao do servico "backup")
#   once: um backup so
set -eu
umask 077

run_backup() {
  file="/backups/nexus-$(date -u +%Y%m%d-%H%M%S).dump"
  # Grava num temporario e so renomeia se deu certo: um arquivo .dump
  # existente e sempre um backup completo.
  if pg_dump --format=custom --file="$file.tmp" && pg_restore --list "$file.tmp" >/dev/null; then
    mv "$file.tmp" "$file"
    echo "Backup pronto: $file"
    # So apaga os antigos depois de um backup novo dar certo.
    find /backups -name 'nexus-*.dump' -mtime "+${BACKUP_KEEP_DAYS:-14}" -delete
  else
    rm -f "$file.tmp"
    echo "FALHA no backup." >&2
    return 1
  fi
}

case "${1:-}" in
  once) run_backup ;;
  loop)
    while true; do
      if run_backup; then sleep 86400; else sleep 600; fi
    done
    ;;
  *) echo "Uso: backup.sh once|loop" >&2; exit 2 ;;
esac
