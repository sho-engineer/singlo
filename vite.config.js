// 本体（/）と、サビどろぼうの紹介サイト（/sabi/）、第0話の体験型予告（/zero/）の3ページを作る
export default { build: { rollupOptions: { input: { main: "index.html", sabi: "sabi/index.html", zero: "zero/index.html" } } } };
