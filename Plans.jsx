// プラン（Free / Plus / Pro / Family）。決済はアダプター経由で、未設定のあいだはテスト決済だけ（実際の請求なし）。
import React from "react";
import { api } from "./api";
import { FEATURES as ACCESS } from "./accessdefs.js";
import { Action, Badge, Err, useLoad } from "./ui";
import { Lock } from "./Access";
const FEATURES = {
  uploadsPerDay: "録音のアップロード（1日）",
  storageMB: "保存容量（MB）",
  trainerPerDay: "AI相談（1日・外部AI接続時）",
  jobsPerDay: "サーバー処理（1日）",
  family: "利用できる人数",
};
export function Plans({ t, me, config }) {
  const [data, err, reload] = useLoad(() => api("/plans"), [me?.name]);
  if (config && !config.online) return <p>{t("サーバー未接続")}: プランの確認と変更はサーバーで動かしたときに使えます。通常のカラオケ・練習はすべて無料で使えます。</p>;
  if (!data) return <Err e={err} />;
  return (
    <section>
      <p>
        決済: {data.provider.label} {data.provider.id === "test" ? <Badge kind="warn">{t("テスト決済（実際の請求は発生しません）")}</Badge> : <Badge>本番</Badge>} ・ Stripe{" "}
        {data.stripe.connected ? <Badge>{t("接続済み")}</Badge> : <Badge kind="off">{t("未接続")}（キー未設定）</Badge>}
      </p>
      <p className="muted">登録なしでは、カテゴリとゲームモードごとに指定の3曲まで歌えます。無料ログイン（Free）にすると、無料対象の全曲と履歴・ランキング・基本の練習が使えます。</p>
      <div className="plans">
        {data.plans.map((p, i) => (
          <div key={p.id} className={"card plan" + (data.current?.id === p.id ? " current" : "")}>
            <h4>
              {p.name} {data.current?.id === p.id && <Badge>{t("現在のプラン")}</Badge>}
            </h4>
            <b className="price">{p.price ? "¥" + p.price + " / 月" : "無料"}</b>
            <ul>
              {Object.entries(p.limits).map(([k, v]) => (
                <li key={k}>
                  {FEATURES[k] || k}: {v}
                </li>
              ))}
            </ul>
            <p>
              <b>{i ? data.plans[i - 1].name + " の機能に加えて" : "ログインすると使える機能"}</b>
            </p>
            <ul className="plan-features">
              {ACCESS.filter((f) => f.from !== "guest" && p.features.includes(f.key) && !(i && data.plans[i - 1].features.includes(f.key))).map((f) => (
                <li key={f.key}>{f.label}</li>
              ))}
            </ul>
            {me && !me.guest && p.price > 0 && data.current?.id !== p.id && (
              <Action
                className="primary"
                run={async () => {
                  const r = await api("/billing/checkout", { method: "POST", body: { plan: p.id } });
                  location.href = r.url;
                }}
              >
                {data.provider.id === "test" ? "テスト決済で試す" : "申し込む"}
              </Action>
            )}
          </div>
        ))}
      </div>
      {(!me || me.guest) && <Lock need="login">プランの申し込みは</Lock>}
      {data.usage && (
        <p>
          今日の利用: アップロード {data.usage.uploads} ・ AI相談 {data.usage.trainer} ・ 処理 {data.usage.jobs} ・ 保存 {data.usage.storageMB}MB
        </p>
      )}
      {data.subscription?.status === "active" && (
        <p>
          契約中: {data.subscription.plan} {data.subscription.test ? "（テスト）" : ""}{" "}
          <Action confirm="解約しますか？" run={() => api("/billing/cancel", { method: "POST" }).then(reload)}>
            {t("解約")}
          </Action>
        </p>
      )}
    </section>
  );
}
