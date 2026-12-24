// 場面を、奥行きのついた絵として WebGL2 で描く。背景・動く物・判定領域は、すべて place() と同じ座標で決まる。
// 絵の座標は 1536×1024（u = 横、v = 縦）。cam = { x, y: 横と縦の移動, z: 前進, f: 望遠, vx, vy: 視線の向き }
export const W = 1536, H = 1024;
const far = { street: 5, room: 3.6, dawn: 3, rain: 3, dojo: 4 }, ROWS = 160, COLS = 240;
export const depth = (scene, d) => 1 / (1 / far[scene] + d * (1 - 1 / far[scene]));
export const still = () => ({ x: 0, y: 0, z: 0, f: 1, vx: 0, vy: 0 });
export const mixCam = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };

const V = `#version 300 es
in vec2 q; uniform sampler2D D; uniform vec4 cam; uniform vec2 look, fit; uniform float farZ, back; out vec2 uv; out float vd;
void main(){ uv=q; vec4 t=textureLod(D,q,0.); float d=back>.5?t.g:t.r; vd=d; float Z=1./(1./farZ+d*(1.-1./farZ)); vec2 p=vec2((q.x-.5)*3.,(.5-q.y)*2.);
 float w=Z-cam.z; gl_Position=vec4((cam.w*(p*Z-cam.xy)-look*w)*fit, w-(back>.5?.0985:.1), w); }`;
const F = `#version 300 es
precision highp float; in vec2 uv; in float vd; uniform sampler2D T, D; uniform float moved, back, alpha, warm, dim; out vec4 o;
void main(){ vec3 c=texture(T,uv).rgb; float e=back>.5?0.:texture(D,uv).b; float a=1.-e*moved; if(a<.22) discard; a=smoothstep(.22,.6,a);
 float w=smoothstep(.10,.34,c.r-c.b); c*=mix(1.,warm,w); o=vec4(c*dim,1.)*a*alpha; }`;
const SV = `#version 300 es
in vec2 q; uniform vec4 cam, box; uniform vec2 look, fit; uniform float Z, rot; uniform vec4 clip; out vec2 uv;
void main(){ vec2 c=(q-.5)*box.zw, r=vec2(c.x*cos(rot)-c.y*sin(rot), c.x*sin(rot)+c.y*cos(rot)); uv=mix(clip.xy,clip.zw,q); vec2 p=vec2((box.x+r.x)/512.-1.5, 1.-(box.y+r.y)/512.); float w=Z-cam.z; gl_Position=vec4((cam.w*(p*Z-cam.xy)-look*w)*fit,0.,w); }`;
const SF = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D T; uniform float alpha, dim, warm; uniform vec3 tint; out vec4 o;
void main(){ vec4 c=texture(T,uv); float w=c.a>0.?smoothstep(.10,.34,(c.r-c.b)/c.a):0.; c.rgb*=tint*dim*mix(1.,warm,w); o=c*alpha; }`;
const PV = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;
const PF = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D A,B,C; uniform float mixB, sat, expo, grain, time, memA, asp, flash; uniform vec3 tint, mem; uniform float vig;
float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 c=mix(texture(A,uv).rgb, texture(B,uv).rgb, mixB);
 if(memA>0.){ vec2 d=vec2((uv.x-mem.x)*asp, uv.y-mem.y); float r=length(d)/mem.z, a=memA*(1.-smoothstep(.93,1.,r)); vec2 u=uv+d/vec2(asp,1.)*(.05*smoothstep(.5,1.,r));
  vec3 m=texture(C,u).rgb; m+=vec3(.10,.09,.08)*smoothstep(.35,0.,abs(d.x+d.y*.7+mem.z*.25)/mem.z*3.)*(1.-smoothstep(1.,3.,mem.z)); c=mix(c,m,a); }
 float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,sat)*tint*expo; vec2 k=uv-.5; c*=1.-vig*smoothstep(.25,.85,length(k)*1.25);
 c+=(n(uv*vec2(913.,717.)+fract(time)*7.)-.5)*grain; c=mix(c,vec3(1.,.93,.82),flash); o=vec4(c,1.); }`;

export class World {
  constructor(canvas) {
    const how = { alpha: false, antialias: false, powerPreference: "high-performance" }; this.cv = canvas;
    // soft = 絵を描く専用の部品（GPU）が使えない端末。同じ絵を、動きのない軽い描き方で見せる。?check は部品があるものとして試験する（?check&soft で軽いほう）
    const ask = new URLSearchParams(location.search), sure = ask.has("check") && !ask.has("soft"); if (!sure) this.gl = canvas.getContext("webgl2", { ...how, failIfMajorPerformanceCaveat: true }); this.soft = !sure && !this.gl; this.gl ||= canvas.getContext("webgl2", how);
    if (!sure && this.gl) { const x = this.gl.getExtension("WEBGL_debug_renderer_info"); this.soft ||= /swiftshader|llvmpipe|softpipe|software|basic render/i.test(x ? this.gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ""); }
    this.tex = {}; this.size = {}; this.fresh = []; this.src = {}; this.ok = !!this.gl; // boot() は、はじめる側が手の空いた時に呼ぶ
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.lost = false; const s = this.src; this.tex = {}; this.boot(); for (const k in s) this.put(k, s[k]); this.fresh.push(""); });
  }
  boot() {
    const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(p, 0, "q"); gl.linkProgram(p); return p; };
    // 3つとも頼んでから、できあがりを受け取る（1つずつ待つと、そのぶん画面が止まる）
    const done = (p) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x)).join("") || gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    [this.mesh, this.spr, this.post] = [prog(V, F), prog(SV, SF), prog(PV, PF)].map(done);
    const g = [], ix = []; for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) g.push(x / COLS, y / ROWS);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const a = y * (COLS + 1) + x, b = a + COLS + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
    this.grid = buf(gl.ARRAY_BUFFER, new Float32Array(g)); this.ix = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix)); this.nix = ix.length; this.quad = buf(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    gl.enableVertexAttribArray(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); this.fb = null; if (this.w) this.resize(this.w, this.h, true); // 準備より先に大きさが決まっていたら、合わせ直す
  }
  spread(name) { return { premultiplyAlpha: /-d$/.test(name) ? "none" : "premultiply", colorSpaceConversion: "none" }; }
  // 裏側で広げた絵が、上下も透け方も正しく写る端末か。小さな絵（上は半分すけた赤、下は青）を1枚写して確かめる
  async quick() {
    if (!this.ok || !window.createImageBitmap) return false;
    try {
      const c = document.createElement("canvas"); c.width = c.height = 2; const x = c.getContext("2d"); x.fillStyle = "rgba(255,0,0,.5)"; x.fillRect(0, 0, 2, 1); x.fillStyle = "#00f"; x.fillRect(0, 1, 2, 1);
      const b = await createImageBitmap(await new Promise((r) => c.toBlob(r)), this.spread("")), gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(), o = new Uint8Array(16);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.readPixels(0, 0, 2, 2, gl.RGBA, gl.UNSIGNED_BYTE, o);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); return [128, 0, 0, 128, 0, 0, 255, 255].every((v, k) => Math.abs(o[k < 4 ? k : k + 4] - v) < 4);
    } catch { return false; }
  }
  put(name, img, live, flat) {
    if (flat) (this.flats ||= {})[name] = flat; // 写し終えるまで持っておく
    this.fresh.push(name); this.src[name] = img; this.size[name] = [img.naturalWidth || img.width, img.naturalHeight || img.height]; if (!this.ok || this.lost) return;
    if (this.soft && !live && !this.using) { if (this.tex[name]) { this.gl.deleteTexture(this.tex[name]); delete this.tex[name]; } return; } // 軽いほうでは、画面に出る時に渡す
    const gl = this.gl, t = this.tex[name] || (this.tex[name] = gl.createTexture()), data = /-d$/.test(name); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !data); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.flats?.[name] || img); this.flats?.[name]?.close(); if (this.flats) delete this.flats[name];
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!live && !data && !this.soft) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  has(n) { return !!this.src?.[n]; }
  // まだ渡していない絵を、描く前に渡す
  need(names) { this.using = true; for (const n of names) if (!this.tex[n] && this.src[n]) this.put(n, this.src[n]); this.using = false; }
  // 前に描いてから届いた絵のうち、いま映っているものがあるか（now = いま映している物の一覧）
  stale(now) { const a = this.fresh; this.fresh = []; return a.some((n) => !n || now.includes(`"${n.replace(/-(d|bg)$/, "")}"`)); }
  drop(n) { if (this.tex[n]) { this.gl.deleteTexture(this.tex[n]); delete this.tex[n]; } if (this.src) delete this.src[n]; }
  resize(w, h, force) {
    if (!force && w === this.w && h === this.h) return; this.fresh.push(""); this.w = w; this.h = h; this.cv.width = w; this.cv.height = h; if (!this.ok) return;
    const gl = this.gl; (this.fb || []).forEach((f) => { gl.deleteTexture(f.t); gl.deleteRenderbuffer(f.d); gl.deleteFramebuffer(f.f); });
    this.fb = [0, 1, 2].map(() => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); return { t, f, d }; });
  }
  // 画面に絵を合わせる倍率（1単位 = 絵の512px が画面の何pxか）
  unit(w = this.w, h = this.h) { return Math.max(h / 2, w / 2.9) * 1.06; }
  // 絵の上の点 → 画面の位置。判定領域も動く物も、これだけを使う
  place(cam, x, y, Z, w = this.w, h = this.h) { const s = this.unit(w, h), k = cam.f / Math.max(.05, Z - cam.z), u = x / 512 - 1.5, v = 1 - y / 512; return { x: w / 2 + s * ((u * Z - cam.x) * k - cam.vx), y: h / 2 - s * ((v * Z - cam.y) * k - cam.vy), k: s / 512 * Z * k, on: Z - cam.z > .08 }; }
  // 点 (x, y) を、画面の中心から (ox, oy) の所に s 倍で見るカメラ。push = 前進で寄る割合（残りは望遠）
  aim(x, y, Z, s, ox = 0, oy = 0, push = .5) { const near = 1 + (s - 1) * push, f = s / near, z = Z * (1 - 1 / near), u = x / 512 - 1.5, v = 1 - y / 512, w = Z - z; return { x: u * Z - ox * w / f, y: v * Z - oy * w / f, z, f, vx: 0, vy: 0 }; }
  // 立ち位置 c のまま、首の向きと望遠だけで見る（手前の物を通りぬけない）
  gaze(c, x, y, Z, s, ox = 0, oy = 0) { const w = Z - c.z, f = s * w / Z, u = x / 512 - 1.5, v = 1 - y / 512; return { x: c.x, y: c.y, z: c.z, f, vx: (u * Z - c.x) * f / w - ox, vy: (v * Z - c.y) * f / w - oy }; }
  scene(slot, name, cam, sprites = [], o = {}) {
    if (!this.ok || this.lost) return this.flat(slot, name, cam, sprites, o); const gl = this.gl, s = this.unit(); if (this.soft) this.need([name, name + "-d", name + "-bg", ...sprites.filter((q) => q && q.a > .003).map((q) => q.t)]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[slot].f); gl.viewport(0, 0, this.w, this.h); gl.clearColor(.03, .035, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fit = [2 * s / this.w, 2 * s / this.h], C = [cam.x, cam.y, cam.z, cam.f];
    if (this.tex[name] && this.tex[name + "-d"]) {
      const { p, u } = this.mesh; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, this.grid); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ix);
      gl.uniform4fv(u.cam, C); gl.uniform2f(u.look, cam.vx, cam.vy); gl.uniform2fv(u.fit, fit); gl.uniform1f(u.farZ, far[name]); gl.uniform1f(u.alpha, 1); gl.uniform1f(u.warm, o.warm ?? 1); gl.uniform1f(u.dim, o.dim ?? 1); gl.uniform1i(u.T, 0); gl.uniform1i(u.D, 1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex[name + "-d"]); gl.activeTexture(gl.TEXTURE0);
      const moved = Math.min(1, (Math.abs(cam.z) + Math.hypot(cam.x, cam.y)) * 9);
      for (const b of this.tex[name + "-bg"] ? [1, 0] : [0]) { gl.bindTexture(gl.TEXTURE_2D, this.tex[b ? name + "-bg" : name]); gl.uniform1f(u.back, b); gl.uniform1f(u.moved, this.tex[name + "-bg"] ? moved : 0); gl.drawElements(gl.TRIANGLES, this.nix, gl.UNSIGNED_SHORT, 0); }
    }
    gl.disable(gl.DEPTH_TEST); const { p, u } = this.spr; gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform4fv(u.cam, C); gl.uniform2f(u.look, cam.vx, cam.vy); gl.uniform2fv(u.fit, fit); gl.uniform1i(u.T, 0);
    for (const q of sprites) { if (!q || q.a <= .003 || !this.tex[q.t] || q.Z - cam.z < .06) continue; gl.bindTexture(gl.TEXTURE_2D, this.tex[q.t]); gl.uniform4f(u.box, q.x, q.y, q.w, q.h ?? q.w * this.size[q.t][1] / this.size[q.t][0]); gl.uniform1f(u.Z, q.Z); gl.uniform1f(u.rot, q.rot || 0); gl.uniform1f(u.alpha, q.a ?? 1); gl.uniform1f(u.dim, q.dim ?? 1); gl.uniform1f(u.warm, q.warm ?? 1); gl.uniform3fv(u.tint, q.tint || [1, 1, 1]); gl.uniform4fv(u.clip, q.clip || [0, 0, 1, 1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
  show(o) {
    if (!this.ok || this.lost) return; const gl = this.gl, { p, u } = this.post; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ["A", "B", "C"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.fb[i].t); gl.uniform1i(u[n], i); }); gl.activeTexture(gl.TEXTURE0);
    const m = o.mem || { x: 0, y: 0, r: 1, a: 0 }; gl.uniform1f(u.mixB, o.mix || 0); gl.uniform1f(u.sat, o.sat ?? 1); gl.uniform1f(u.expo, o.expo ?? 1); gl.uniform1f(u.grain, o.grain ?? .035); gl.uniform1f(u.time, o.time || 0); gl.uniform1f(u.memA, m.a); gl.uniform3f(u.mem, m.x / this.w, 1 - m.y / this.h, m.r / this.h); gl.uniform1f(u.asp, this.w / this.h); gl.uniform1f(u.flash, o.flash || 0); gl.uniform3fv(u.tint, o.tint || [1, 1, 1]); gl.uniform1f(u.vig, o.vig ?? .55);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // WebGL2 が無い端末: 奥行きなしで、同じ座標の絵を重ねる
  flat(slot, name, cam, sprites) {
    const g = this.g2 || (this.g2 = this.cv.getContext("2d")); if (!g || slot > 1) return; g.globalAlpha = slot ? this.flatMix || 0 : 1; if (!g.globalAlpha) return;
    const a = this.src?.[name], b = this.place(cam, 768, 512, 2.2); if (a) g.drawImage(a, b.x - 768 * b.k, b.y - 512 * b.k, W * b.k, H * b.k);
    for (const q of sprites) { const i = q && this.src[q.t]; if (!i || q.a <= .003) continue; const c = this.place(cam, q.x, q.y, 2.2), h = q.h ?? q.w * this.size[q.t][1] / this.size[q.t][0]; g.save(); g.globalAlpha *= q.a ?? 1; g.translate(c.x, c.y); g.rotate(q.rot || 0); g.drawImage(i, -q.w / 2 * c.k, -h / 2 * c.k, q.w * c.k, h * c.k); g.restore(); }
    g.globalAlpha = 1;
  }
}
