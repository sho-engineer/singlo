import { login } from "./tests/login.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { hits, matching } from "./hits.js";
assert.equal(hits.length, 303);
assert.equal(new Set(hits.map((x) => x.term)).size, hits.length);
assert.equal(matching("米津 ＬＥＭＯＮ")[0].title, "Lemon");
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/pw-browsers/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({
    viewport: { width: 360, height: 750 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(4000);
  await p.route("https://www.youtube-nocookie.com/**", (r) => r.abort());
  await p.addInitScript(() => {
    window.open = (url) => (window.lastLink = url);
  });
  await p.goto("http://localhost:3000");
  await login(p);
  assert.equal(
    await p
      .locator(".screen")
      .evaluate((e) => getComputedStyle(e).animationName),
    "none",
  );
  await p.getByText("全303曲").click();
  await p.getByLabel("次のページ").click();
  await p.getByRole("button", { name: "洋楽", exact: true }).click();
  assert(await p.locator(".hit-list").getByText("Shape of You").count());
  await p.locator(".search input").fill("米津 Lemon");
  await p.locator(".hit-list button").click();
  assert.equal(
    await p.evaluate(() =>
      new URL(window.lastLink).searchParams.get("search_query"),
    ),
    "米津玄師 Lemon カラオケ",
  );
  await p.locator("#yt-query").fill("https://youtu.be/M7lc1UVf-VE");
  await p.getByText("動画を開く", { exact: true }).click();
  p.on("dialog", (d) => d.accept(d.defaultValue()));
  await p.getByText("リンクを保存").click();
  await p.locator("aside .n0").click();
  await p.evaluate(() => (window.lastLink = null));
  await p.getByLabel("米津玄師 Lemon の保存動画を開く").click();
  assert.match(await p.locator("iframe").getAttribute("src"), /M7lc1UVf-VE/);
  assert.equal(await p.evaluate(() => window.lastLink), null);
  console.log(
    "303 titles, search, pagination, reduced motion, reopen saved link OK",
  );
} finally {
  await b.close();
}
