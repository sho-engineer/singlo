#!/bin/sh
# 使っている字だけを抜き出した書体を作る（OFL）。文章を変えたら、もう一度実行する: sh zero/fonts.sh（fonttools と brotli が要る）
cd "$(dirname "$0")"; T=$(mktemp); cat *.js index.html | tr -d '\n' > "$T"; printf ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' >> "$T"; F=../node_modules/@fontsource
pyftsubset $F/yuji-boku/files/yuji-boku-japanese-400-normal.woff2 --text-file="$T" --flavor=woff2 --output-file=font/yuji.woff2
pyftsubset $F/shippori-mincho-b1/files/shippori-mincho-b1-japanese-500-normal.woff2 --text-file="$T" --flavor=woff2 --output-file=font/shippori.woff2
