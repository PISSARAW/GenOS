#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
./start-model.sh > model-server.log 2>&1 & server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do if curl -fsS --noproxy '*' http://127.0.0.1:8088/health >/dev/null 2>&1; then break; fi; if ! kill -0 "$server" 2>/dev/null; then tail -80 model-server.log; exit 1; fi; sleep 1; done
curl -fsS --noproxy '*' http://127.0.0.1:8088/health
echo
node runner.cjs "$@"
