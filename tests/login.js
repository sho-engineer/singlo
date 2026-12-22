// ブラウザテスト用: 新しいアカウントを作ってログイン済みの状態にし、必要ならテスト決済でプランを契約する
export async function login(page, { plan, name = "t" + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 5) } = {}) {
  const errors = await page.evaluate(
    async ([name, plan]) => {
      const post = (url, body) =>
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => {
          if (!r.ok) throw Error(url + " " + r.status + " " + (await r.text()));
          return r.json();
        });
      try {
        await post("/api/auth/signup", { name, password: "password123" });
        await post("/api/v1/me/consent", await (await fetch("/api/v1/legal")).json());
        if (plan) await post("/api/v1/billing/test/complete", { session: (await post("/api/v1/billing/checkout", { plan })).session });
      } catch (e) {
        return e.message;
      }
    },
    [name, plan],
  );
  if (errors) throw Error(errors);
  await page.reload();
  return name;
}
