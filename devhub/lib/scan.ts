// 公開前の点検。追加された行だけを見る
const RULES: Array<[string, RegExp]> = [
  ["GitHub トークン", /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/],
  ["OpenAI / Anthropic の鍵", /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}/],
  ["AWS の鍵", /\bAKIA[0-9A-Z]{16}\b/],
  ["Google の鍵", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Stripe の本番鍵", /\b[rs]k_live_[0-9A-Za-z]{16,}/],
  ["秘密鍵", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
];
export function scanDiff(diff: string) {
  const found = new Set<string>();
  let file = "";
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(6);
    else if (line.startsWith("+")) for (const [name, re] of RULES) if (re.test(line)) found.add(`${file}: ${name}らしき文字列`);
  }
  return [...found];
}
/** 記録に残す文章から、鍵らしいものを消す */
export const redact = (s: string) => RULES.reduce((t, [, re]) => t.replace(new RegExp(re.source, "g"), "［伏せ字］"), s);
