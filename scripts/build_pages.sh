#!/bin/sh
set -eu

if [ $# -ne 1 ]; then
  echo "Usage: scripts/build_pages.sh <empty output directory>" >&2
  exit 1
fi

cd "$(dirname "$0")/.."
OUT="$1"
mkdir -p "$OUT"

BASE_PATH=/shadowbox/ \
  pnpm exec vite build --outDir "$OUT" --sourcemap false

for page in faq pads song patterns mixer export backups guide about; do
  cp "$OUT/index.html" "$OUT/$page.html"
done
mkdir "$OUT/pads"
for page in index play chop kits samples; do
  cp "$OUT/index.html" "$OUT/pads/$page.html"
done
cp "$OUT/index.html" "$OUT/404.html"
rm -f "$OUT/_redirects"
cp LICENSE "$OUT/LICENSE.txt"
touch "$OUT/.nojekyll"
