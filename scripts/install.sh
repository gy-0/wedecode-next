#!/usr/bin/env bash
set -euo pipefail

URL="${WEDECODE_TARBALL_URL:-https://github.com/gy-0/wedecode-next/releases/latest/download/wedecode-next.tgz}"

if ! command -v npm >/dev/null 2>&1; then
  echo "需要先安装 Node.js 和 npm（Node.js >= 18）：https://nodejs.org/" >&2
  exit 1
fi

echo "正在安装 wedecode..."
npm install -g "$URL"
echo "安装完成：$(wedecode --version 2>/dev/null || echo wedecode)"
