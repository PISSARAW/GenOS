#!/usr/bin/env bash
set -euo pipefail
REPO=$(cd "$(dirname "$0")/../.." && pwd)
BASE=${TWIN_RUNTIME_ROOT:-$(dirname "$REPO")}
cd "$BASE"
exec runtime/llama-b13815/llama-server -m models/qwen2.5-3b-instruct-q4_k_m.gguf --alias qwen2.5-3b-instruct --host 127.0.0.1 --port 8088 --threads 7 --threads-batch 7 --ctx-size 4096 --parallel 1 --n-gpu-layers 0 --no-webui
