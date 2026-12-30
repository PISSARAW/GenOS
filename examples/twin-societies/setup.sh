#!/usr/bin/env bash
set -euo pipefail
REPO=$(cd "$(dirname "$0")/../.." && pwd)
BASE=${TWIN_RUNTIME_ROOT:-$(dirname "$REPO")}
mkdir -p "$BASE"/{runtime,models,node-gyp,npm-cache}
cd "$BASE"
if [[ ! -x runtime/llama-b13815/llama-server ]]; then
 curl --fail --location --retry 2 -o runtime/llama.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b13815/llama-b13815-bin-ubuntu-x64.tar.gz
 echo 'db354ecef7315d0533835cd1c39cbd8ae2fece6976b3e6af6a8f0871075920ec  runtime/llama.tar.gz' | sha256sum -c
 tar -xzf runtime/llama.tar.gz -C runtime
fi
if [[ ! -f models/qwen2.5-3b-instruct-q4_k_m.gguf ]]; then
 curl --fail --location --retry 2 -o models/qwen2.5-3b-instruct-q4_k_m.gguf.part https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf
 echo '626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d  models/qwen2.5-3b-instruct-q4_k_m.gguf.part' | sha256sum -c
 mv models/qwen2.5-3b-instruct-q4_k_m.gguf.part models/qwen2.5-3b-instruct-q4_k_m.gguf
fi
cd "$REPO"
if [[ ! -d backend/node_modules/better-sqlite3 ]]; then
 npm_config_devdir="$BASE/node-gyp" npm ci --prefix backend --omit=optional --legacy-peer-deps --cache "$BASE/npm-cache" --no-audit --no-fund
fi
node -e "require('./backend/src/services/biomeCoordinationService'); console.log('GenOS Biome OK')"
