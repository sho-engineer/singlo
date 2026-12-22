// 利用権限の定義（サーバーと画面で共通）。初期値はここ、変更は管理画面（server/access.js が保存・判定）。
import { hits, genres as hitGenres } from "./hits.js";
import { songs } from "./songdata.js";

export const TIERS = ["guest", "free", "plus", "pro", "family"];
export const TIER_NAME = { guest: "ゲスト", free: "無料ログイン", plus: "Plus", pro: "Pro", family: "Family" };

// 機能の一覧。from: 初期設定で使えるようになる最初の段階（guest = ログイン不要）
export const FEATURES = [
  ["search", "楽曲検索・閲覧", "guest"],
  ["preview", "試聴（冒頭）", "guest"],
  ["score", "簡易採点・音程バー・歌詞・コンボ", "guest"],
  ["keyTempo", "キー・テンポ変更", "guest"],
  ["allSongs", "指定曲以外の歌唱", "free"],
  ["history", "歌唱履歴の保存", "free"],
  ["growth", "成長記録（基本）", "free"],
  ["library", "お気に入り・プレイリストのクラウド保存", "free"],
  ["ranking", "ランキング登録", "free"],
  ["friends", "フレンド・プロフィール", "free"],
  ["rpg", "RPG の成長保存・ギルド", "free"],
  ["trainer", "AIボイトレ（基本の練習メニュー）", "free"],
  ["import", "自分の素材の取り込み・分析", "free"],
  ["battleJoin", "対戦への参加・応答", "free"],
  ["detail", "詳細採点", "plus"],
  ["record", "録音と保存", "plus"],
  ["battle", "対戦を開く", "plus"],
  ["duet", "デュエット", "plus"],
  ["trainerPro", "高度AIボイトレ（苦手分析・AI相談）", "pro"],
  ["separate", "音声分離", "pro"],
  ["correct", "音程補正", "pro"],
  ["harmony", "ハモリ", "pro"],
  ["pronounce", "発音分析", "pro"],
  ["edit", "録音編集", "pro"],
  ["profiles", "複数プロフィール", "family"],
  ["familyBattle", "家族対戦", "family"],
  ["familyGrowth", "家族別の成長管理", "family"],
].map(([key, label, from]) => ({ key, label, from }));
export const FEATURE_KEYS = FEATURES.map((f) => f.key);
const upTo = (tier) => FEATURES.filter((f) => TIERS.indexOf(f.from) <= TIERS.indexOf(tier)).map((f) => f.key);

export const PLAN_DEFAULTS = {
  free: { name: "Free", price: 0, limits: { uploadsPerDay: 3, storageMB: 50, trainerPerDay: 3, jobsPerDay: 5, family: 1 }, features: upTo("free") },
  plus: { name: "Plus", price: 480, limits: { uploadsPerDay: 20, storageMB: 1000, trainerPerDay: 20, jobsPerDay: 30, family: 1 }, features: upTo("plus") },
  pro: { name: "Pro", price: 980, limits: { uploadsPerDay: 100, storageMB: 10000, trainerPerDay: 100, jobsPerDay: 200, family: 1 }, features: upTo("pro") },
  family: { name: "Family", price: 1480, limits: { uploadsPerDay: 50, storageMB: 5000, trainerPerDay: 50, jobsPerDay: 100, family: 6 }, features: upTo("family") },
};
export const GUEST_FEATURES = upTo("guest");

// ゲストが歌える指定曲: 楽曲カテゴリごと・ゲームモードごとに最大3曲
export const GUEST_MAX = 3;
export const NORMAL = "精密採点";
export const MODES = ["サバイバル", "サビ", "ブラインド", "アカペラ", "ライブ", "アドベンチャー"];
export const SONG_CATEGORIES = ["定番", "日本語", "English"];
export const inCategory = (s, name) => s.genre === name || s.lang === name;
const firstHits = (g) => hits.filter((h) => h.genre === g).slice(0, GUEST_MAX).map((h) => "h:" + h.term);
export const GUEST_DEFAULTS = {
  categories: {
    定番: ["s:0", "s:8", "s:4"],
    日本語: songs.filter((s) => s.lang === "日本語").slice(0, GUEST_MAX).map((s) => "s:" + s.id),
    English: ["s:0", "s:2", "s:5"],
    ...Object.fromEntries(hitGenres.map((g) => ["YouTube " + g, firstHits(g)])),
  },
  modes: {
    サバイバル: ["s:0", "s:4", "s:8"],
    サビ: ["s:1", "s:7", "s:9"],
    ブラインド: ["s:0", "s:2", "s:3"],
    アカペラ: ["s:0", "s:1", "s:8"],
    ライブ: ["s:4", "s:6", "s:9"],
    アドベンチャー: ["s:0", "s:1", "s:2"],
  },
};
// そのカテゴリ・モードに入れてよい曲か（管理画面の保存時に確認）
export function validGuestSong(section, name, key) {
  if (key.startsWith("s:")) {
    const s = songs[+key.slice(2)];
    return !!s && "s:" + s.id === key && (section === "modes" ? MODES.includes(name) : inCategory(s, name));
  }
  const h = hits.find((x) => "h:" + x.term === key);
  return !!h && section === "categories" && name === "YouTube " + h.genre;
}
// ゲストがその曲をそのモードで歌えるか
export function guestMaySing(guest, key, mode = NORMAL) {
  if (mode === NORMAL) return Object.values(guest.categories).some((l) => l.includes(key));
  return Object.hasOwn(guest.modes, mode) && guest.modes[mode].includes(key);
}
export const needText = (need) => (need === "login" ? "ログインすると利用可能" : TIER_NAME[need] + "プランで利用可能");
