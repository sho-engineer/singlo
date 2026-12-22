#!/bin/sh
# 再現できるソースZIPを作る。git に入っているファイルだけを入れるので、鍵・DB・録音・node_modules は混ざらない。
set -eu
cd "$(dirname "$0")"
OUT="${1:-SINGLO.zip}"
[ -z "$(git status --porcelain)" ] || echo "注意: コミットしていない変更は入りません" >&2
git archive --format=zip --prefix=SINGLO/ -o "$OUT" HEAD
echo "$OUT $(git rev-parse --short HEAD)"
