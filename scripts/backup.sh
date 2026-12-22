#!/bin/sh
# DB の一貫したコピーを作り、壊れていないことを確かめる。
# 使い方: scripts/backup.sh <DBファイル> <保存先フォルダー> [残す世代数=14]
# 録音（DATA_DIR/uploads）は別ファイルなので、必要なら同じ時刻に rsync などで控える。
# 戻すとき: サーバーを止め、DBファイル（と -wal / -shm）を退避してから、控えを元の場所へ置く。
set -eu
DB="${1:?DBファイルを指定してください}"; OUT="${2:?保存先を指定してください}"; KEEP="${3:-14}"
[ -f "$DB" ] || { echo "見つかりません: $DB" >&2; exit 1; }
mkdir -p "$OUT"; umask 077
FILE="$OUT/singlo-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
node --no-warnings -e '
const { DatabaseSync } = require("node:sqlite");
const [db, out] = process.argv.slice(1);
const a = new DatabaseSync(db); a.exec("VACUUM INTO \x27" + out.replace(/\x27/g, "\x27\x27") + "\x27");
const b = new DatabaseSync(out, { readOnly: true });
const ok = b.prepare("PRAGMA integrity_check").get().integrity_check;
if (ok !== "ok") throw Error("控えが壊れています: " + ok);
const n = (d) => d.prepare("SELECT count(*) n FROM users").get().n;
console.log("OK " + out + "（利用者 " + n(b) + "）");
' "$DB" "$FILE"
ls -1t "$OUT"/singlo-*.sqlite | tail -n +"$((KEEP + 1))" | while read -r f; do rm -- "$f"; done
