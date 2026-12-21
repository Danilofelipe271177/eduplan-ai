#!/bin/sh
# EDU-05: volume do Fly monta como root; garante escrita p/ o app e
# executa o processo como usuário não-root (eduplan).
set -e
mkdir -p "${EDUPLAN_DATA_DIR:-/data}"
chown -R eduplan:eduplan "${EDUPLAN_DATA_DIR:-/data}" 2>/dev/null || true
exec su eduplan -s /bin/sh -c 'exec "$@"' -- "$@"
