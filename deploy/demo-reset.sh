#!/bin/sh
# Servico "demo-reset" (docker-compose.demo.yml): recria os dados da
# demonstracao ao subir e a cada DEMO_RESET_HOURS.
set -u

while true; do
  if node dist/demo/seed-demo.js --reset; then
    touch /tmp/demo-ok
    sleep "$((DEMO_RESET_HOURS * 3600))"
  else
    echo "FALHA ao recriar os dados; nova tentativa em 1 minuto." >&2
    sleep 60
  fi
done
