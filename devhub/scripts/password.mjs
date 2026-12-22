// 使い方: npm run password
// パスワードを画面から受け取り、.env に書く値を表示する。パスワードそのものは保存しない。
import { randomBytes } from "node:crypto";
import readline from "node:readline/promises";
import { hashPassword } from "../lib/auth.ts";
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const pw = await rl.question("管理者のパスワード（12文字以上）: ");
rl.close();
const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const totp = [...randomBytes(32)].map((b) => abc[b % 32]).join("");
console.log("\nDEVHUB_PASSWORD_HASH=" + (await hashPassword(pw)));
console.log("DEVHUB_SECRET=" + randomBytes(48).toString("base64url"));
console.log("DEVHUB_TOTP_SECRET=" + totp + "\n\n認証アプリには、次の鍵を手で登録してください: " + totp);
