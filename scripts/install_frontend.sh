#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONTEND_DIR="$ROOT_DIR/frontend"

# Use a local npm prefix so we never touch /usr/local
export NPM_CONFIG_PREFIX="$ROOT_DIR/.npm-global"
mkdir -p "$NPM_CONFIG_PREFIX/bin"
export PATH="$NPM_CONFIG_PREFIX/bin:$PATH"

echo "Installing frontend dependencies in $FRONTEND_DIR"
cd "$FRONTEND_DIR"

# Force npm to be pulled via npx so we don't rely on the system-wide npm binary
npx --yes npm@10.9.0 install

