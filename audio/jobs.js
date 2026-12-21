// 端末内の重い処理（分離・補正・分析・書き出し）を順番に実行するジョブ管理。
// 進捗・キャンセル・失敗時の再試行（自動は最大2回）に対応する。
export class JobQueue {
  constructor({ retries = 2, onChange } = {}) {
    this.jobs = [];
    this.retries = retries;
    this.onChange = onChange || (() => {});
    this.running = false;
    this.seq = 0;
  }
  // onDone: 完了したとき（手動の再試行で後から完了した場合も）結果を受け取る
  add(name, run, onDone) {
    const job = { id: ++this.seq, name, run, onDone, status: "queued", progress: 0, attempts: 0, error: null, result: null };
    this.jobs.push(job);
    this.onChange(this.list());
    this.pump();
    return job;
  }
  list() {
    return this.jobs.map(({ run, onDone, ...j }) => j);
  }
  cancel(id) {
    const j = this.jobs.find((x) => x.id === id);
    if (j && ["queued", "running"].includes(j.status)) {
      j.status = "cancelled";
      j.cancelled = true;
      this.onChange(this.list());
    }
  }
  retry(id) {
    const j = this.jobs.find((x) => x.id === id);
    if (j && ["failed", "cancelled"].includes(j.status)) {
      Object.assign(j, { status: "queued", progress: 0, error: null, cancelled: false, attempts: 0 });
      this.onChange(this.list());
      this.pump();
    }
  }
  wait(id) {
    return new Promise((res) => {
      const check = () => {
        const j = this.jobs.find((x) => x.id === id);
        if (["done", "failed", "cancelled"].includes(j.status)) res(j);
        else setTimeout(check, 20);
      };
      check();
    });
  }
  async pump() {
    if (this.running) return;
    this.running = true;
    let job;
    while ((job = this.jobs.find((j) => j.status === "queued"))) {
      job.status = "running";
      this.onChange(this.list());
      while (true) {
        job.attempts++;
        try {
          const progress = (p) => {
            if (job.cancelled) throw Object.assign(Error("キャンセルしました"), { cancelled: true });
            job.progress = Math.max(0, Math.min(1, p));
            this.onChange(this.list());
          };
          job.result = await job.run(progress, () => job.cancelled);
          if (job.cancelled) throw Object.assign(Error("キャンセルしました"), { cancelled: true });
          job.status = "done";
          job.progress = 1;
          try {
            job.onDone?.(job.result);
          } catch {}
          break;
        } catch (e) {
          if (e.cancelled || job.cancelled) {
            job.status = "cancelled";
            break;
          }
          job.error = String(e.message || e);
          if (job.attempts > this.retries) {
            job.status = "failed";
            break;
          }
        }
      }
      this.onChange(this.list());
    }
    this.running = false;
  }
}
// 重い計算の途中で画面を止めないよう、ときどき処理を譲る
export const breathe = () => new Promise((r) => setTimeout(r, 0));
