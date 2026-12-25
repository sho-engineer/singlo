import assert from "node:assert/strict";
import { forgets, inApp, outside, micWhy } from "./mic.js";
const I = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)", A = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko)", PC = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
  SAFARI = I + " Version/18.1 Mobile/15E148 Safari/604.1", LINE = I + " Mobile/15E148 Safari Line/15.1.0", X = I + " Mobile/15E148 Twitter for iPhone/10.0", INSTA = A.replace("Pixel 9", "Pixel 9; wv") + " Version/4.0 Chrome/140.0 Mobile Safari/537.36 Instagram 350.0 Android", CHROME = A + " Chrome/140.0 Mobile Safari/537.36", WV = A.replace("Pixel 9", "Pixel 9; wv") + " Version/4.0 Chrome/140.0 Mobile Safari/537.36", CRIOS = I + " CriOS/140.0 Mobile/15E148 Safari/604.1";
for (const [u, want] of [[SAFARI, null], [CHROME, null], [CRIOS, null], [PC, null], [LINE, "LINE"], [X, "X"], [INSTA, "Instagram"], [WV, "アプリ"], [I + " Mobile/15E148", "アプリ"]]) assert.equal(inApp(u), want, u);
const here = "https://example.com/app/?from=line";
assert.equal(outside(here, SAFARI), null); assert.equal(outside(here, LINE), here + "&openExternalBrowser=1"); assert.equal(outside(here, X), null); assert.match(outside(here, INSTA), /^intent:\/\/example\.com\/app\/\?from=line#Intent;scheme=https;end$/);
const e = (name) => Object.assign(Error(), { name });
assert.match(micWhy(e("NotFoundError"), PC), /見つかりません/); assert.match(micWhy(e("NotReadableError"), PC), /ほかのアプリ/); assert.match(micWhy(e("NotAllowedError"), PC), /アドレスの左/); assert.match(micWhy(e("NotAllowedError"), SAFARI), /Webサイトの設定/); assert.match(micWhy(e("NotAllowedError"), CHROME), /権限/); assert.match(micWhy(e("NotAllowedError"), X), /Xの中では[\s\S]*Safariで開く/); assert.match(micWhy(new TypeError(), LINE), /LINEの中/); assert.match(micWhy(new TypeError(), PC), /確認/);
assert(forgets(SAFARI, false) && forgets(LINE, false) && !forgets(SAFARI, true) && !forgets(PC, false) && !forgets(INSTA, false), "記録が消えることのある端末だけに、案内を出す");
console.log("mic ok");
