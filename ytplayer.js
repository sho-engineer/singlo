// YouTube 公式の IFrame Player API。プレーヤーは公式のまま表示し、音の取り出し・録音・上への重ね表示はしない
let loading;
function api() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (loading ||= new Promise((ok, no) => {
    const s = document.createElement("script"), fail = () => { loading = null; s.remove(); no(Error("load")); }, timer = setTimeout(fail, 12000), before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { before?.(); clearTimeout(timer); ok(window.YT); };
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { clearTimeout(timer); fail(); };
    document.head.append(s);
  }));
}
export const ERRORS = { 2: "動画のリンクが正しくありません。", 5: "この動画は、このブラウザでは再生できません。", 100: "動画が見つかりません。削除されたか、非公開です。", 101: "この動画は、ほかのサイトでの再生が許可されていません。別の動画を選んでください。", 150: "この動画は、ほかのサイトでの再生が許可されていません。別の動画を選んでください。" };
export async function createPlayer(box, videoId, { onReady, onState, onError }) {
  const YT = await api();
  if (!box.isConnected) return null;
  const el = box.appendChild(document.createElement("div"));
  return new YT.Player(el, {
    videoId, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
    playerVars: { playsinline: 1, rel: 0, origin: location.origin },
    events: { onReady: () => onReady?.(), onStateChange: (e) => onState?.(e.data), onError: (e) => onError?.(ERRORS[e.data] || "動画を再生できません。別の動画を選んでください。") },
  });
}
