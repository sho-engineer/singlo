#!/bin/sh
# 使っている字だけを抜き出した書体を作る（どれも OFL）。文章を変えたら、もう一度実行する: sh zero/fonts.sh（fonttools と brotli が要る）
cd "$(dirname "$0")"; F=../node_modules/@fontsource; J=$(mktemp); Z=$(mktemp); A=' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz○'
cat *.js lang/ja.js ../index.html | tr -d '\n' > "$J"; printf '%s' "$A" >> "$J"; cat lang/zh.js | tr -d '\n' > "$Z"; printf '%s中文' "$A" >> "$Z"
cut_() { pyftsubset "$F/$1" --text-file="$2" --flavor=woff2 --output-file="font/$3.woff2"; }
cut_ yuji-boku/files/yuji-boku-japanese-400-normal.woff2 "$J" yuji; cut_ shippori-mincho-b1/files/shippori-mincho-b1-japanese-500-normal.woff2 "$J" shippori
cut_ ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2 "$Z" mashan; cut_ noto-serif-sc/files/noto-serif-sc-chinese-simplified-500-normal.woff2 "$Z" song
# タイ語の「ำ」は、表示のときに ํ と า に分かれるので、両方入れておく
H=$(mktemp); cat lang/th.js | tr -d '\n' > "$H"; printf 'ไทยํา' >> "$H"; for x in charm:700:charm noto-serif-thai:500:thai; do n=${x%%:*}; w=${x#*:}; pyftsubset "$F/$n/files/$n-thai-${w%%:*}-normal.woff2" --text-file="$H" --layout-features='*' --flavor=woff2 --output-file="font/${x##*:}.woff2"; done
cp $F/yuji-boku/files/yuji-boku-latin-400-normal.woff2 font/yuji-latin.woff2; cp $F/shippori-mincho-b1/files/shippori-mincho-b1-latin-500-normal.woff2 font/shippori-latin.woff2
# 最初の場面で見える字だけの、小さな書体
node first.mjs
