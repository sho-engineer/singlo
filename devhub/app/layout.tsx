import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./style.css";

export const metadata: Metadata = { title: "開発管理", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f1523" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  await headers(); // 毎回サーバーで作る（CSP の使い捨て番号を埋め込むため）
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
