// 共通エージェントインターフェース。新しい AI を足すときは、これを満たす定義を1つ書いて registry.ts に並べる。
import type { HarnessV2 } from "@ai-sdk/harness";
import type { HarnessAgent } from "@ai-sdk/harness/agent";
import type { AgentId, Billing } from "../types.ts";

export type CallOptions = { taskId: string; model: string; priceIn: number; priceCached: number; priceOut: number; turnCap: number };

export interface DevAgent {
  id: AgentId;
  label: string;
  /** 作業ブランチの接頭辞。AI ごとに分け、同じブランチを同時に編集しないようにする */
  branchPrefix: string;
  enabled: boolean;
  models(billing: Billing): string[];
  /** 使える支払い方法。未接続なら理由を返す */
  billings(): Array<{ id: Billing; ready: boolean; why: string }>;
  // 実行・中断・再開・取消・途中経過は HarnessAgent の共通の形をそのまま使う
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  agent: HarnessAgent<HarnessV2<any>, {}, any, never, CallOptions>;
}
