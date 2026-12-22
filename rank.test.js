// node rank.test.js（サーバー起動後）: みんなのランキング（数えるだけ・連打は1回）と、選曲タブの検索
import assert from "node:assert/strict";
import { login } from "./tests/login.js";
import { chromium } from "playwright-core";
import { validKey, week } from "./rank.js";
const url = "http://localhost:" + (process.env.PORT || 3000);
assert(validKey("s:0") && validKey("h:米津玄師 Lemon"));
assert(!validKey("s:999") && !validKey("s:10") && !validKey("h:だれか 知らない曲") && !validKey("x"));
assert.match(week(new Date("2026-12-21T00:00:00Z")), /^2026-W52$/);
const H = { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" };
const post = (key, h = H) => fetch(url + "/api/rank", { method: "POST", headers: h, body: JSON.stringify({ key }) });
const count = async () => (await (await fetch(url + "/api/rank")).json()).items.find((x) => x.key === "s:0")?.count || 0;
assert.equal((await post("s:0")).status, 200);
const once = await count();
assert(once >= 1);
assert.equal((await post("s:0")).status, 200); // 30分以内の同じ曲は数えない
assert.equal((await post("s:999")).status, 400);
assert.equal((await post("s:0", { ...H, "Sec-Fetch-Site": "cross-site" })).status, 403);
assert.equal(await count(), once);

const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await p.goto(url);
  await login(p);
  await p.getByRole("navigation").getByText("探す").first().click().catch(() => p.locator("aside").getByText("探す").click());
  await p.getByRole("tab", { name: "歌詞" }).click();
  await p.getByLabel("歌詞で探す").fill("diamond");
  assert.match(await p.locator(".k-list").innerText(), /きらきら星/);
  await p.getByRole("tab", { name: "歌手名" }).click();
  await p.getByRole("button", { name: "A", exact: true }).click();
  await p.locator(".finder-artists button").first().waitFor();
  await p.getByRole("tab", { name: "曲名" }).click();
  await p.getByLabel("曲名で探す").fill("lemon");
  assert.match(await p.locator(".k-list").innerText(), /Lemon/);
  await p.getByRole("tab", { name: "ランキング" }).click();
  await p.locator(".ranking .k-row").first().waitFor();
  assert.match(await p.locator(".ranking").innerText(), /きらきら星[\s\S]*今週/);
  await p.screenshot({ path: "screenshot-ranking.png" });
  console.log("ranking API and search tabs OK");
} finally {
  await b.close();
}
