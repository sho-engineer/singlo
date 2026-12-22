// 利用規約・プライバシーポリシー・同意画面・データの書き出し・退会
import React, { useState } from "react";
import { clear } from "idb-keyval";
import { api } from "./api";
import { Action, Badge, useLoad } from "./ui";
export const TERMS = [
  ["サービス", "SINGLO はカラオケの採点・練習・交流のためのアプリです。内蔵曲は作者の死後長期間が経過したパブリックドメインの曲と新しい編曲だけで、権利が確認できない既存曲・音源・歌詞は収録・配信しません。"],
  ["アカウント", "登録せずに指定曲を試すか、ユーザー名とパスワード（または Google の匿名化した識別子）で登録して利用できます。1人で複数のアカウントを使ってランキングを操作すること、他人になりすますことは禁止です。"],
  ["採点と記録", "採点は端末で実際の歌声を解析して行い、サーバーは同じ版の配点で検算します。改ざん・自動化・録音の再生などによる記録は、確認のうえ非表示や利用停止にすることがあります。"],
  ["投稿", "アップロードする録音は、あなたが歌ったものに限ります。取り込んだ伴奏や歌詞は、あなたの端末内でのみ使え、他人への共有はできません。"],
  ["有料プラン", "有料プランは決済の設定が完了してから提供します。現在はテスト決済のみで、実際の請求は発生しません。解約はいつでもできます（テスト決済では、解約するとすぐに Free に戻ります）。"],
  ["禁止事項と対応", "嫌がらせ・差別・違法な内容は禁止です。通報を受けて運営が確認し、非表示・利用停止を行います。"],
  ["変更", "規約を変える場合は版を更新し、次の利用時に改めて同意をお願いします。"],
];
export const PRIVACY = [
  ["集める情報", "表示名・国（任意）・アバター設定・採点結果（6項目の点数と歌った時間）・アップロードした録音・フレンドとブロックの関係。メールアドレス・本名・電話番号は集めません。Google ログインでは、Google の利用者 ID をハッシュ化した値だけを保存します。"],
  ["登録せずに試すとき", "採点結果を一時的に預かり、登録・ログインのときに同意した場合だけアカウントへ移します。同意しない場合はその場で、ログインしない場合は7日で消します。"],
  ["端末内だけの情報", "録音・取り込んだ曲・音域・マイク遅延・練習履歴はこの端末に保存され、あなたがアップロードしない限りサーバーへ送りません。歌声の解析もすべて端末内で行います。"],
  ["IP アドレス", "連続投稿の制限とランキングの重複除外のため、ハッシュ化した値を短期間だけ使います。"],
  ["外部への送信", "初期状態では外部の AI・広告・解析サービスへは送りません。発音練習の音声認識は、端末内処理に対応しないブラウザではブラウザ提供元のサーバーで処理されるため、使う前に確認します。AI 相談（Codex）は運営が有効にした場合だけ、点数のみを送ります。"],
  ["公開範囲", "記録と録音は「公開・限定公開・非公開」から選べます。ブロックした相手には互いに表示されません。"],
  ["書き出しと削除", "設定からいつでも全データを JSON で書き出せます。退会するとアカウント・記録・録音・交流データをサーバーからすぐに削除します（バックアップからは最長30日で消えます）。"],
];
function Doc({ items }) {
  return (
    <dl className="legal">
      {items.map(([h, b]) => (
        <React.Fragment key={h}>
          <dt>{h}</dt>
          <dd>{b}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
// 同意画面: 現在の規約の版に同意するまで、オンライン機能を使えない（通常のカラオケは使える）
export function Consent({ t, done }) {
  const [legal] = useLoad(() => api("/legal"));
  const [ok, setOk] = useState(false);
  return (
    <section className="consent">
      <h3>利用規約とプライバシーポリシーへの同意</h3>
      <p className="muted">オンライン機能（ランキング・対戦・フレンド・共有）を使う前に確認してください。版 {legal ? legal.terms + " / " + legal.privacy : "…"}</p>
      <details open>
        <summary>利用規約</summary>
        <Doc items={TERMS} />
      </details>
      <details>
        <summary>プライバシーポリシー</summary>
        <Doc items={PRIVACY} />
      </details>
      <label>
        <input type="checkbox" checked={ok} onChange={() => setOk(!ok)} /> 内容を確認し、同意します
      </label>
      <Action className="primary" disabled={!ok || !legal} run={() => api("/me/consent", { method: "POST", body: legal }).then(done)}>
        {t("同意する")}
      </Action>
    </section>
  );
}
export function Legal({ t, me, refreshMe, config }) {
  const [confirm, setConfirm] = useState("");
  return (
    <section>
      <h3>利用規約</h3>
      <Doc items={TERMS} />
      <h3>プライバシーポリシー</h3>
      <Doc items={PRIVACY} />
      {me && (
        <>
          <p>
            同意した版: {me.consent?.version || "未同意"} {me.needsConsent && <Badge kind="warn">新しい版への同意が必要です</Badge>}
          </p>
          <h3>{t("データを書き出す")}</h3>
          <Action
            run={async () => {
              const data = await api("/me/export");
              const local = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage[k]]));
              const url = URL.createObjectURL(new Blob([JSON.stringify({ server: data, device: local }, null, 2)], { type: "application/json" }));
              const a = Object.assign(document.createElement("a"), { href: url, download: "singlo-export.json" });
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            JSON で書き出す
          </Action>
          <h3>{t("退会する")}</h3>
          <p className="muted">アカウント・記録・録音・フレンド・対戦・ギルドの所属をサーバーから削除します。元に戻せません。確認のため、ユーザー名「{me.name}」を入力してください。</p>
          <input aria-label="確認のユーザー名" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Action className="danger" disabled={confirm !== me.name} run={async () => {
              await api("/me", { method: "DELETE", body: { confirm } });
              location.reload();
            }}>
            退会してデータを削除
          </Action>
        </>
      )}
      <h3>この端末のデータ</h3>
      <p className="muted">録音・取り込んだ曲・設定など、この端末だけに保存したデータを消します。</p>
      <Action
        confirm="この端末の SINGLO のデータ（録音・履歴・設定）をすべて消しますか？"
        run={async () => {
          await clear();
          localStorage.clear();
          location.reload();
        }}
      >
        端末のデータを消す
      </Action>
      {config?.online && <p className="muted small">サーバー: {config.env} ・ v{config.version} ・ DB スキーマ {config.schema}</p>}
    </section>
  );
}
