// アカウント機能の本体（保存先に依存しない）。
// 手元のサーバーは SQLite（auth.js）、Vercel では Redis（kvstore.js）を保存先にして同じ処理を使う。
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
  createPublicKey,
  verify as verifySignature,
} from "node:crypto";

// いまの住所（sabidorobou.vercel.app）が、Google側に登録されていないID。押してもエラーになるので、ボタンを出さない（それ以外の仕組みは、そのまま）
// GOOGLE_CLIENT_ID が新しいIDに変われば、ボタンは自動で戻る。このIDに住所を足した場合は、UNREADY を空にする。どちらのときも、privacy/index.html の Google ログインの行の hidden を外す
const UNREADY = ["125808736704-"];
const shown = (id) => (id && !UNREADY.some((x) => id.startsWith(x)) ? id : null);
export const DAYS = 30,
  COOKIE = "singlo_session";
const NAME = /^[\p{L}\p{N}_.-]{3,20}$/u;
const WAIT = { error: "しばらくしてから、もう一度お試しください。" };

const hash = (pw, salt) => scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
export const digest = (t) => createHash("sha256").update(t).digest("hex");

function cookies(headers) {
  const out = {};
  for (const part of (headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

/*
  store（すべて async）:
    byName(name) / byGoogle(key) → {id, name, salt, hash, data} | null
    create({name, salt, hash, google}) → id（名前が使用中なら null）
    remove(id)            利用者・保存データ・ログイン状態をすべて消す
    open(tokenHash, id, expiresMs) / find(tokenHash) → {id, name} | null / close(tokenHash)
    read(id) → JSON文字列 | null / write(id, json)
    readGame(id) → JSON文字列 | null / writeGame(id, json)   サビどろぼうの続き。上の data とは別の場所に置き、互いに消し合わない
    blocked(ip) → boolean / failed(ip)
  req: {method, path, headers, ip, secure, body}
  戻り値: {status, json?, cookie?}
*/
// サーバーに預けてよいもの: 物語の進み・歌本・歌ごとのキー・自分で残したセーブ・応援コード。声の録音は、名前ごと入れていない
const GAME = ["rpg", "rpgSongs", "rpgKeys", "rpgSlots", "rpgShop"];
export function authHandler(store) {
  const secure = (req) =>
    req.secure || req.headers["x-forwarded-proto"] === "https";
  const session = (req, id) => {
    const t = randomBytes(32).toString("base64url");
    return store
      .open(digest(t), id, Date.now() + DAYS * 864e5)
      .then(
        () =>
          `${COOKIE}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}` +
          (secure(req) ? "; Secure" : ""),
      );
  };
  const clear = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  const current = (req) => {
    const t = cookies(req.headers)[COOKIE];
    return t ? store.find(digest(t)) : null;
  };
  const parse = (s) => (s ? JSON.parse(s) : null);

  const routes = {
    "GET me": async (req) => {
      const u = await current(req);
      return { json: { user: u ? { name: u.name } : null } };
    },

    "GET config": async () => ({
      json: { google: shown(process.env.GOOGLE_CLIENT_ID?.trim()) },
    }),

    "POST signup": async (req) => {
      const { name, password } = req.body || {};
      if (await store.blocked(req.ip)) return { status: 429, json: WAIT };
      if (typeof name !== "string" || !NAME.test(name))
        return {
          status: 400,
          json: {
            error: "ユーザー名は3〜20文字で入力してください。使える記号は _ . - です。",
          },
        };
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128
      )
        return {
          status: 400,
          json: { error: "パスワードは8〜128文字で入力してください。" },
        };
      const salt = randomBytes(16);
      const id = await store.create({
        name,
        salt,
        hash: hash(password, salt),
      });
      if (id == null) {
        await store.failed(req.ip);
        return {
          status: 409,
          json: { error: "このユーザー名はすでに使われています。別の名前を入力してください。" },
        };
      }
      return {
        cookie: await session(req, id),
        json: { user: { name }, data: null },
      };
    },

    "POST login": async (req) => {
      const { name, password } = req.body || {};
      if (await store.blocked(req.ip)) return { status: 429, json: WAIT };
      const u = typeof name === "string" && (await store.byName(name));
      const ok =
        u &&
        typeof password === "string" &&
        password.length <= 128 &&
        timingSafeEqual(hash(password, u.salt), u.hash);
      if (!ok) {
        await store.failed(req.ip);
        return {
          status: 401,
          json: { error: "ユーザー名かパスワードが違います。" },
        };
      }
      return {
        cookie: await session(req, u.id),
        json: { user: { name: u.name }, data: parse(u.data) },
      };
    },

    // Googleログイン: IDトークンの署名・発行元・宛先・期限を確かめ、sub（利用者ID）のハッシュだけを使う。
    // メールアドレス・名前・顔写真は読み取らず保存もしない。
    "POST google": async (req) => {
      const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
      if (!clientId) return { status: 503 };
      if (await store.blocked(req.ip)) return { status: 429, json: WAIT };
      const sub = await googleSubject(req.body?.credential, clientId);
      if (!sub) {
        await store.failed(req.ip);
        return {
          status: 401,
          json: { error: "Googleでのログインを確認できませんでした。" },
        };
      }
      const key = digest("google:" + sub);
      let u = await store.byGoogle(key);
      if (!u) {
        let id = null,
          name;
        while (id == null) {
          name = "user-" + randomBytes(4).toString("hex");
          id = await store.create({
            name,
            salt: randomBytes(16),
            hash: randomBytes(64),
            google: key,
          });
          // 同時に2回押した場合などは、先にできた方を使う
          if (id == null && (u = await store.byGoogle(key))) break;
        }
        u ||= { id, name, data: null };
      }
      return {
        cookie: await session(req, u.id),
        json: { user: { name: u.name }, data: parse(u.data) },
      };
    },

    "DELETE account": async (req) => {
      const u = await current(req);
      if (!u) return { status: 401 };
      await store.remove(u.id);
      return { cookie: clear, json: { ok: true } };
    },

    "POST logout": async (req) => {
      const t = cookies(req.headers)[COOKIE];
      if (t) await store.close(digest(t));
      return { cookie: clear, json: { ok: true } };
    },

    "GET data": async (req) => {
      const u = await current(req);
      if (!u) return { status: 401 };
      return { json: { data: parse(await store.read(u.id)) } };
    },

    "PUT data": async (req) => {
      const u = await current(req);
      if (!u) return { status: 401 };
      const d = req.body;
      if (!d || typeof d !== "object" || Array.isArray(d))
        return { status: 400 };
      for (const v of Object.values(d))
        if (typeof v !== "string") return { status: 400 };
      await store.write(u.id, JSON.stringify(d));
      return { json: { ok: true } };
    },

    // サビどろぼうの続き。rev = 何回目の保存か。ほかの端末が先に進めていたら、だまって上書きせず 409 で今の内容を返す
    "GET game": async (req) => {
      const u = await current(req);
      if (!u) return { status: 401 };
      return { json: { game: parse(await store.readGame(u.id)) } };
    },
    "PUT game": async (req) => {
      const u = await current(req);
      if (!u) return { status: 401 };
      const { d, rev, force } = req.body || {};
      if (!Number.isInteger(rev) || rev < 0 || !d || typeof d !== "object" || Array.isArray(d) || typeof d.rpg !== "string") return { status: 400 };
      for (const [k, v] of Object.entries(d)) {
        if (!GAME.includes(k) || typeof v !== "string") return { status: 400 };
        try { JSON.parse(v); } catch { return { status: 400 }; }
      }
      const now = parse(await store.readGame(u.id));
      if (now && now.rev !== rev && force !== true) return { status: 409, json: { game: now } };
      const game = { rev: (now?.rev || 0) + 1, at: Date.now(), d };
      await store.writeGame(u.id, JSON.stringify(game));
      return { json: { rev: game.rev, at: game.at } };
    },
  };

  return async (req) => {
    // 他サイトからの書き込み要求を拒否
    if (req.method !== "GET" && req.headers["sec-fetch-site"] !== "same-origin")
      return { status: 403 };
    const route = routes[req.method + " " + req.path.replace(/^\/+|\/+$/g, "")];
    if (!route) return { status: 404 };
    return route(req);
  };
}

// Googleの公開鍵（1時間キャッシュ）
let keys = { at: 0, list: [] };
async function googleKeys() {
  if (Date.now() - keys.at < 3600e3 && keys.list.length) return keys.list;
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("jwks");
  keys = { at: Date.now(), list: (await r.json()).keys || [] };
  return keys.list;
}
export async function googleSubject(token, clientId) {
  try {
    if (typeof token !== "string" || token.length > 4096) return null;
    const [h, p, sig] = token.split(".");
    const header = JSON.parse(Buffer.from(h, "base64url"));
    const body = JSON.parse(Buffer.from(p, "base64url"));
    if (header.alg !== "RS256") return null;
    const jwk = (await googleKeys()).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const ok = verifySignature(
      "RSA-SHA256",
      Buffer.from(h + "." + p),
      createPublicKey({ key: jwk, format: "jwk" }),
      Buffer.from(sig, "base64url"),
    );
    const now = Date.now() / 1000;
    if (
      !ok ||
      !["accounts.google.com", "https://accounts.google.com"].includes(
        body.iss,
      ) ||
      body.aud !== clientId ||
      !(body.exp > now) ||
      (body.iat && body.iat > now + 300) ||
      typeof body.sub !== "string" ||
      !body.sub
    )
      return null;
    return body.sub;
  } catch {
    return null;
  }
}
