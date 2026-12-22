// 非同期ジョブ: 重い処理を順番に実行し、進捗・結果・失敗理由を残す。失敗は自動で再試行（上限つき）、手動でも再試行できる。
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { id, fail, now } from "./core.js";
import { DATA_DIR } from "./media.js";
import { yin } from "../sound.js";

// サーバーで読める音声は WAV（PCM16 / Float32）。それ以外は端末側の解析を使う。
export function readWav(buf) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw Error("WAV ではありません");
  let off = 12,
    fmt,
    data;
  while (off + 8 <= buf.length) {
    const tag = buf.toString("ascii", off, off + 4),
      size = buf.readUInt32LE(off + 4);
    if (tag === "fmt ") fmt = { format: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), rate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (tag === "data") data = buf.subarray(off + 8, off + 8 + size);
    off += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw Error("WAV の中身が読めません");
  const step = (fmt.bits / 8) * fmt.channels,
    n = Math.floor(data.length / step),
    out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let ch = 0; ch < fmt.channels; ch++) {
      const at = i * step + (ch * fmt.bits) / 8;
      s += fmt.format === 3 && fmt.bits === 32 ? data.readFloatLE(at) : fmt.bits === 16 ? data.readInt16LE(at) / 32768 : NaN;
    }
    out[i] = s / fmt.channels;
  }
  if (out.length && !Number.isFinite(out[0])) throw Error("PCM16 / Float32 の WAV だけ読めます");
  return { rate: fmt.rate, samples: out };
}

export function audioStats({ rate, samples }) {
  let peak = 0,
    sum = 0,
    clip = 0,
    silent = 0;
  const win = Math.round(rate * 0.05);
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    peak = Math.max(peak, a);
    sum += a * a;
    if (a > 0.99) clip++;
  }
  const pitches = [];
  for (let i = 0; i + 2048 <= samples.length; i += win) {
    const frame = samples.subarray(i, i + 2048);
    let e = 0;
    for (const x of frame) e += x * x;
    if (Math.sqrt(e / frame.length) < 0.01) silent++;
    const { pitch } = yin(frame, rate);
    if (Number.isFinite(pitch)) pitches.push(pitch);
  }
  const frames = Math.max(1, Math.floor(samples.length / win));
  pitches.sort((a, b) => a - b);
  return {
    seconds: +(samples.length / rate).toFixed(2),
    rate,
    peakDb: +(20 * Math.log10(peak || 1e-9)).toFixed(1),
    rmsDb: +(10 * Math.log10(sum / (samples.length || 1) || 1e-12)).toFixed(1),
    clipping: +(clip / (samples.length || 1)).toFixed(5),
    silence: +(silent / frames).toFixed(3),
    range: pitches.length > 10 ? [pitches[Math.floor(pitches.length * 0.05)], pitches[Math.floor(pitches.length * 0.95)]].map((p) => +p.toFixed(1)) : null,
    voicedSeconds: +((pitches.length * win) / rate).toFixed(1),
  };
}

export function jobs(c, deps) {
  const { db } = c;
  const handlers = {
    // 個人データの書き出し（ファイルに保存し、本人だけが取得できる）
    export: async (job, progress) => {
      progress(0.3);
      const data = deps.social().exportData(job.user);
      mkdirSync(join(DATA_DIR, "exports"), { recursive: true });
      const path = join(DATA_DIR, "exports", job.id + ".json");
      writeFileSync(path, JSON.stringify(data, null, 1));
      progress(0.9);
      return { download: "/api/v1/jobs/" + job.id + "/download", bytes: JSON.stringify(data).length };
    },
    // 保存済み WAV 録音の解析（長さ・音量・クリップ・無音率・音域）
    "audio-stats": async (job, progress) => {
      const input = JSON.parse(job.input);
      const m = db.prepare("SELECT * FROM media WHERE id = ? AND owner = ?").get(input.media, job.user);
      if (!m) throw Error("録音が見つかりません");
      progress(0.2);
      const t0 = Date.now();
      const stats = audioStats(readWav(readFileSync(m.path)));
      c.count(job.user, "job_cpu_s", (Date.now() - t0) / 1000);
      return stats;
    },
    // 試験用: 指定回数だけ失敗してから成功する
    selftest: async (job) => {
      const input = JSON.parse(job.input || "{}");
      if (job.attempts <= (input.failTimes || 0)) throw Error("意図的な失敗（試験用）");
      return { ok: true, attempts: job.attempts };
    },
  };
  const view = (j) => ({
    id: j.id,
    type: j.type,
    status: j.status,
    progress: j.progress,
    attempts: j.attempts,
    max_attempts: j.max_attempts,
    result: j.result ? JSON.parse(j.result) : null,
    error: j.error,
    created: j.created,
    updated: j.updated,
  });
  let running = false;
  async function tick() {
    if (running) return;
    const j = db.prepare("SELECT * FROM jobs WHERE status = 'queued' ORDER BY created LIMIT 1").get();
    if (!j) return;
    running = true;
    db.prepare("UPDATE jobs SET status = 'running', attempts = attempts + 1, updated = ? WHERE id = ?").run(now(), j.id);
    const job = db.prepare("SELECT * FROM jobs WHERE id = ?").get(j.id);
    const progress = (p) => db.prepare("UPDATE jobs SET progress = ?, updated = ? WHERE id = ?").run(p, now(), j.id);
    try {
      const result = await handlers[job.type](job, progress);
      db.prepare("UPDATE jobs SET status = 'done', progress = 1, result = ?, error = NULL, updated = ? WHERE id = ?").run(JSON.stringify(result), now(), j.id);
    } catch (e) {
      const retry = job.attempts < job.max_attempts;
      db.prepare("UPDATE jobs SET status = ?, error = ?, updated = ? WHERE id = ?").run(retry ? "queued" : "failed", String(e.message).slice(0, 300), now(), j.id);
    } finally {
      running = false;
    }
  }
  const timer = setInterval(() => tick().catch(() => {}), 200);
  timer.unref?.();

  function enqueue(user, type, input, maxAttempts = 3) {
    const jid = id(10);
    db.prepare("INSERT INTO jobs(id, user, type, status, input, max_attempts, created, updated) VALUES(?, ?, ?, 'queued', ?, ?, ?, ?)").run(jid, user, type, JSON.stringify(input || {}), maxAttempts, now(), now());
    return jid;
  }

  function routes(r, wrap) {
    r.post(
      "/jobs",
      wrap((req) => {
        const u = c.access.login(req);
        const type = req.body?.type;
        if (!["export", "audio-stats", "selftest"].includes(type)) fail(400);
        deps.commerce().quota(u, "job", "jobsPerDay");
        c.count(u.id, "job");
        const jid = enqueue(u.id, type, req.body?.input, type === "selftest" ? 3 : 2);
        return view(db.prepare("SELECT * FROM jobs WHERE id = ?").get(jid));
      }),
    );
    r.get(
      "/jobs",
      wrap((req) => ({ jobs: db.prepare("SELECT * FROM jobs WHERE user = ? ORDER BY created DESC LIMIT 30").all(c.need(req).id).map(view) })),
    );
    r.get(
      "/jobs/:id",
      wrap((req) => {
        const j = db.prepare("SELECT * FROM jobs WHERE id = ? AND user = ?").get(req.params.id, c.need(req).id);
        if (!j) fail(404);
        return view(j);
      }),
    );
    r.post(
      "/jobs/:id/retry",
      wrap((req) => {
        const u = c.need(req);
        const ch = db.prepare("UPDATE jobs SET status = 'queued', attempts = 0, error = NULL, progress = 0, updated = ? WHERE id = ? AND user = ? AND status = 'failed'").run(now(), req.params.id, u.id).changes;
        if (!ch) fail(409, "失敗したジョブだけ再試行できます");
        return view(db.prepare("SELECT * FROM jobs WHERE id = ?").get(req.params.id));
      }),
    );
    r.get("/jobs/:id/download", (req, res) => {
      const u = c.user(req);
      const j = u && db.prepare("SELECT * FROM jobs WHERE id = ? AND user = ? AND type = 'export' AND status = 'done'").get(req.params.id, u.id);
      if (!j) return res.status(404).end();
      res.setHeader("Content-Disposition", 'attachment; filename="singlo-export.json"');
      res.type("application/json").sendFile(join(DATA_DIR, "exports", j.id + ".json"));
    });
  }
  return { routes, enqueue, view, tick };
}
