export function videoId(value) {
  try {
    const u = new URL(value.trim());
    if (!["https:", "http:"].includes(u.protocol)) return "";
    const [kind, code] = u.pathname.slice(1).split("/");
    const id = ["youtu.be", "www.youtu.be"].includes(u.hostname)
      ? kind
      : [
            "youtube.com",
            "www.youtube.com",
            "music.youtube.com",
            "m.youtube.com",
            "www.youtube-nocookie.com",
          ].includes(u.hostname)
        ? kind === "watch"
          ? u.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(kind)
            ? code
            : ""
        : "";
    return /^[\w-]{11}$/.test(id || "") ? id : "";
  } catch {
    return "";
  }
}
export function summarize(samples) {
  if (samples.length < 10) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const q = (f) => sorted[Math.floor(f * sorted.length)];
  return [q(0.05), q(0.95)];
}
export function deviation(window) {
  if (window.length < 10) return null;
  const mean = window.reduce((s, n) => s + n, 0) / window.length;
  return Math.round(
    100 *
      Math.sqrt(
        window.reduce((s, n) => s + (n - mean) ** 2, 0) / window.length,
      ),
  );
}
export function savedVideos() {
  try {
    const entries = Object.entries(
      JSON.parse(localStorage.singloVideos || "{}"),
    );
    return Object.fromEntries(
      entries.filter(
        ([name, id]) =>
          name && typeof id === "string" && /^[\w-]{11}$/.test(id),
      ),
    );
  } catch {
    return {};
  }
}
