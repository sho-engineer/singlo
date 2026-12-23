# 5番ルームの「ひとことノート」: 開いたノートとペンを、机の奥行きに合わせて描く → img/note.webp
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); rng = np.random.default_rng(3)
F = os.environ.get("YUJI", "yuji.ttf"); S = 2; W, H = 760 * S, 520 * S
p = Image.new("RGB", (W, H), (226, 207, 170)); a = np.asarray(p).astype(np.float32); x = np.abs(np.linspace(-1, 1, W))[None, :, None]
a *= .80 + .24 * np.clip(x * 2.6, 0, 1) - .12 * x ** 3; g = Image.fromarray((rng.random((60, 90)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC); a *= .95 + .09 * np.asarray(g)[..., None] / 255; p = Image.fromarray(a.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(p)
for y in range(80, 510, 44): d.line((26 * S, y * S, 360 * S, y * S), fill=(150, 132, 120), width=2 * S); d.line((400 * S, y * S, 734 * S, y * S), fill=(150, 132, 120), width=2 * S)
f = lambda s: ImageFont.truetype(F, s * S)
for i, t in enumerate(["また来ます。", "となりの部屋の歌、", "ずっと聴いてた。", "ありがとう！", "", "雨、やむといいね"]): d.text((44 * S, (72 + i * 44) * S), t, font=f(35), fill=[(52, 40, 70), (52, 40, 70), (52, 40, 70), (150, 44, 34), 0, (40, 60, 84)][i], anchor="ls")
d.text((420 * S, 72 * S), "ひとこと、どうぞ。", font=f(37), fill=(150, 44, 34), anchor="ls"); d.line((380 * S, 0, 380 * S, H), fill=(120, 96, 72), width=5 * S)
def persp(src, q, size):
    A = []; B = []; w, h = src.size
    for (x, y), (X, Y) in zip(q, [(0, 0), (w, 0), (w, h), (0, h)]): A += [[x, y, 1, 0, 0, 0, -X * x, -X * y], [0, 0, 0, x, y, 1, -Y * x, -Y * y]]; B += [X, Y]
    return src.convert("RGBA").transform(size, Image.PERSPECTIVE, np.linalg.solve(np.array(A, float), np.array(B, float)), Image.BICUBIC)
C = (1040, 560); q = [(250, 96), (880, 60), (980, 420), (110, 470)]; o = Image.new("RGBA", C)
sh = Image.new("RGBA", C); ImageDraw.Draw(sh).polygon([(x + 6, y + 34) for x, y in q], fill=(0, 0, 0, 190)); o.alpha_composite(sh.filter(ImageFilter.GaussianBlur(20)))
k = [(236, 92), (892, 54), (998, 430), (92, 484)]; dd = ImageDraw.Draw(o); dd.polygon([(x, y + 14) for x, y in k], fill=(58, 20, 20, 255)); dd.polygon(k, fill=(112, 36, 32, 255)); dd.polygon([(110, 470), (980, 420), (982, 432), (108, 482)], fill=(186, 164, 126, 255))
o.alpha_composite(persp(p, q, C))
n = Image.new("RGBA", C); nd = ImageDraw.Draw(n); nd.line((640, 392, 866, 210), fill=(20, 16, 20, 255), width=26); nd.line((646, 384, 862, 206), fill=(96, 46, 40, 255), width=12); nd.line((612, 414, 640, 392), fill=(206, 170, 110, 255), width=14); nd.line((790, 262, 812, 246), fill=(226, 184, 110, 255), width=26)
s = Image.new("RGBA", C); s.paste((0, 0, 0, 150), (8, 16), n.split()[3]); o.alpha_composite(s.filter(ImageFilter.GaussianBlur(7))); o.alpha_composite(n)
b = np.asarray(o).astype(np.float32); X = np.linspace(0, 1, C[0])[None, :, None]; b[..., :3] *= np.array([.92, .70, .50]) * (.56 + .5 * X); o = Image.fromarray(b.clip(0, 255).astype(np.uint8), "RGBA")
o.resize((780, 420), Image.LANCZOS).save(D + "/../img/note.webp", quality=88)
