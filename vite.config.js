// 本体（/）と、サビどろぼうの紹介サイト（/sabi/）の2ページを作る
export default { build: { rollupOptions: { input: { main: "index.html", sabi: "sabi/index.html" } } } };
