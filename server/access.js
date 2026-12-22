// 利用権限: ゲスト → 無料ログイン → Plus → Pro → Family。
// 判定はすべてここに集め、各 API は need() / song() を呼ぶ。画面側の表示は GET /access の結果を写すだけ。
// 設定（価格・上限・機能・指定曲）は管理画面から変更でき、settings テーブルに保存する。初期値は accessdefs.js。
import { TIERS, FEATURES, FEATURE_KEYS, PLAN_DEFAULTS, GUEST_FEATURES, GUEST_DEFAULTS, GUEST_MAX, NORMAL, MODES, SONG_CATEGORIES, guestMaySing, validGuestSong, needText } from "../accessdefs.js";
import { genres } from "../hits.js";
import { songs } from "../music.js";
import { harmonySong, INTERVALS } from "../audio/harmony.js";
import { chartOf, previewOf } from "../chartdata.js";
import { fail, now, HttpError } from "./core.js";

const deny = (need) => {
  const e = new HttpError(need === "login" ? 401 : 402, needText(need));
  e.need = need;
  throw e;
};
export function access(c, commerce) {
  const { db } = c;
  const member = (u) => !!u && !u.guest;
  const plans = () => commerce.plans();
  const guestSongs = () => {
    const saved = c.setting("guestSongs", {});
    return { categories: { ...GUEST_DEFAULTS.categories, ...saved.categories }, modes: { ...GUEST_DEFAULTS.modes, ...saved.modes } };
  };
  // その機能が使えない理由: null（使える） / "login" / 必要なプラン名
  function missing(u, feature) {
    if (!FEATURE_KEYS.includes(feature)) return "login";
    if (GUEST_FEATURES.includes(feature)) return null;
    if (!member(u)) return "login";
    if (commerce.plan(u).features.includes(feature)) return null;
    const all = plans();
    return TIERS.find((t) => t !== "guest" && all[t].features.includes(feature)) || "family";
  }
  // ログインと機能の両方を確認する。使えなければ 401 / 402（need つき）
  function need(req, feature) {
    const u = c.user(req);
    const m = missing(u, feature);
    if (m) deny(m);
    return u;
  }
  // ゲストではない、登録済みの利用者
  function login(req) {
    const u = c.user(req);
    if (!member(u)) deny("login");
    return u;
  }
  // 曲の権利（地域・期間）と、ゲストの指定曲・プラン別の曲を確認する
  function songMissing(u, key, mode = NORMAL) {
    if (!member(u)) return guestMaySing(guestSongs(), key, mode) ? null : "login";
    if (key.startsWith("h:")) return missing(u, "allSongs");
    const tier = commerce.license(key)?.plan || "free";
    return TIERS.indexOf(commerce.plan(u).id) >= TIERS.indexOf(tier) ? missing(u, "allSongs") : tier;
  }
  function song(req, key, mode) {
    const u = c.user(req);
    if (!commerce.playable(key, u?.country || "JP", "play")) fail(403, "この曲は現在この地域では歌えません");
    const m = songMissing(u, key, mode);
    if (m) deny(m);
    return u;
  }

  function summary(u) {
    const g = guestSongs();
    return {
      who: !u ? "none" : u.guest ? "guest" : "member",
      plan: member(u) ? commerce.plan(u).id : "guest",
      features: Object.fromEntries(FEATURES.map((f) => [f.key, missing(u, f.key)])),
      songs: Object.fromEntries(songs.map((s) => ["s:" + s.id, member(u) ? songMissing(u, "s:" + s.id) : (commerce.license("s:" + s.id)?.plan || "free")])),
      guest: g,
    };
  }

  function routes(r, wrap) {
    r.get("/access", wrap((req) => summary(c.user(req))));
    // 譜面（旋律・和音）: 権限を確かめてから渡す。ブラウザ側の曲一覧には旋律が入っていない
    r.get(
      "/songs/:id/chart",
      wrap((req) => {
        const s = songs[Number(req.params.id)];
        if (!s) fail(404);
        c.limit("chart:" + (c.user(req)?.id ?? req.ip), 60, 60);
        const key = "s:" + s.id;
        if (req.query.preview === "1") {
          if (!commerce.playable(key, c.user(req)?.country || "JP", "play")) fail(403, "この曲は現在この地域では歌えません");
          return previewOf(s);
        }
        const mode = String(req.query.mode || NORMAL);
        const u = song(req, key, mode);
        if (req.query.harmony != null) {
          if (!Object.hasOwn(INTERVALS, req.query.harmony)) fail(400);
          need(req, "harmony");
          return chartOf(harmonySong(s, req.query.harmony));
        }
        if (u && !u.guest) c.count(u.id, "play");
        return chartOf(s);
      }),
    );
    // 端末内で動く機能（分離・補正・発音分析など）を始める前の確認。使った回数も数える
    r.post(
      "/features/:key/use",
      wrap((req) => {
        const u = need(req, req.params.key);
        if (u) c.count(u.id, "feature:" + req.params.key);
        return { ok: true, at: now() };
      }),
    );

    // --- 管理画面 ---
    r.get(
      "/admin/access",
      wrap((req) => {
        c.admin(req);
        return { features: FEATURES, plans: plans(), guest: guestSongs(), max: GUEST_MAX, modes: MODES, categories: [...SONG_CATEGORIES, ...genres.map((g) => "YouTube " + g)] };
      }),
    );
    r.put(
      "/admin/guest-songs",
      wrap((req) => {
        const a = c.admin(req);
        const { section, name, songs: list } = req.body || {};
        if (!["categories", "modes"].includes(section) || !Object.hasOwn(GUEST_DEFAULTS[section], String(name))) fail(400, "カテゴリかモードが不明です");
        if (!Array.isArray(list) || list.length > GUEST_MAX) fail(400, `指定できるのは${GUEST_MAX}曲までです`);
        const keys = [...new Set(list.map(String))];
        const bad = keys.find((k) => !validGuestSong(section, name, k));
        if (bad) fail(400, "この枠に入れられない曲です: " + bad);
        const saved = c.setting("guestSongs", {});
        c.setSetting("guestSongs", { ...saved, [section]: { ...saved[section], [name]: keys } });
        c.audit(a.id, "admin.guestSongs", section + ":" + name, keys);
        return { guest: guestSongs() };
      }),
    );
    r.put(
      "/admin/plans/:id",
      wrap((req) => {
        const a = c.admin(req);
        const pid = req.params.id;
        if (!Object.hasOwn(PLAN_DEFAULTS, pid)) fail(404);
        const b = req.body || {},
          old = plans()[pid];
        const price = b.price == null ? old.price : Number(b.price);
        if (!Number.isInteger(price) || price < 0 || price > 100000) fail(400, "価格は0〜100000円の整数にしてください");
        if (pid === "free" && price !== 0) fail(400, "Free の価格は0円のままにしてください");
        if (pid !== "free" && price === 0) fail(400, "有料プランの価格は1円以上にしてください");
        const limits = { ...old.limits };
        for (const [k, v] of Object.entries(b.limits || {})) {
          if (!Object.hasOwn(limits, k)) fail(400, "不明な上限です: " + k);
          if (!Number.isInteger(v) || v < 0 || v > 1e6) fail(400, "上限は0以上の整数にしてください");
          limits[k] = v;
        }
        const features = b.features == null ? old.features : b.features;
        if (!Array.isArray(features) || features.some((f) => !FEATURE_KEYS.includes(f))) fail(400, "不明な機能が含まれています");
        const list = [...new Set([...GUEST_FEATURES, ...features])];
        c.setSetting("plans", { ...c.setting("plans", {}), [pid]: { price, limits, features: list } });
        c.audit(a.id, "admin.plan", pid, { price, limits, features: list });
        return { plans: plans() };
      }),
    );
  }
  return { member, missing, need, login, song, songMissing, guestSongs, summary, routes };
}
