#!/usr/bin/env bash
# Build distributable zip from the extension directory
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
rm -rf "$DIST"
mkdir -p "$DIST/cde-web-navigator"
cp -r "$ROOT/extension/"* "$DIST/cde-web-navigator/"
cd "$DIST/cde-web-navigator"
zip -r "$DIST/cde-web-navigator.zip" . > /dev/null
echo "Built: $DIST/cde-web-navigator.zip ($(du -sh "$DIST/cde-web-navigator.zip" | cut -f1))"
