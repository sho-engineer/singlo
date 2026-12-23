// 試験用の「にせの端末」。本物のパスキーと同じ形の署名を作る
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
export function fakeDevice(origin) {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" }), id = randomBytes(24).toString("base64url"), client = (type, challenge, o = origin) => Buffer.from(JSON.stringify({ type, challenge, origin: o, crossOrigin: false }));
  return { id, create: (c, key, o) => ({ do: "add", key, id, pk: publicKey.export({ format: "der", type: "spki" }).toString("base64url"), name: "試験", client: client("webauthn.create", c, o).toString("base64url") }),
    get: (c, { o, flags = 5, rp = new URL(origin).hostname } = {}) => { const d = client("webauthn.get", c, o), a = Buffer.concat([createHash("sha256").update(rp).digest(), Buffer.from([flags, 0, 0, 0, 0])]); return { do: "enter", id, client: d.toString("base64url"), auth: a.toString("base64url"), sig: sign("sha256", Buffer.concat([a, createHash("sha256").update(d).digest()]), privateKey).toString("base64url") }; } };
}
// 動いているサーバーに端末を登録して、入った状態の見出しを返す
export async function enterOffice(base, key) {
  const origin = new URL(base).origin, d = fakeDevice(origin), H = { "Content-Type": "application/json", "sec-fetch-site": "same-origin" }, post = (b) => fetch(origin + "/api/office", { method: "POST", headers: H, body: JSON.stringify(b) }), { c } = await (await post({ do: "challenge" })).json(), r = await post(d.create(c, key)); if (!r.ok) throw Error("office " + r.status); return { ...H, "x-office": "1", cookie: r.headers.get("set-cookie").split(";")[0] };
}
