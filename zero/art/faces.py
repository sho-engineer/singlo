# 登場人物の一覧に使う顔の切り抜き → img/faces.webp（128px × 10人を横一列）
import os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img")
C = [("hero_f",189,74,170),("lolo",260,176,330),("shihan",198,83,180),("riku",184,72,165),("ai",148,80,165),("hibiki",227,72,165),("kanade",137,72,165),("noboru",193,68,165),("mio",130,83,165),("mute",292,98,200)]
o = Image.new("RGBA", (128 * len(C), 128))
for i, (n, x, y, s) in enumerate(C):
    m = Image.open(f"{D}/{n}.webp").convert("RGBA"); o.paste(m.crop((x - s // 2, max(0, y - s // 2), x + s // 2, max(0, y - s // 2) + s)).resize((128, 128), Image.LANCZOS), (128 * i, 0))
o.save(f"{D}/faces.webp", quality=86)
