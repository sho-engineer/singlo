#!/usr/bin/env python3
"""はじめの画面と、かな・数字・英字だけを入れた小さな書体と、物語と町の字をまとめた書体（…2）を作る（rpg/font/*.woff2 と rpg/font/first.css）。
使い方: pip install fonttools brotli のあと、google/fonts の ttf を置いたフォルダーを渡す
  python tool/firstfont.py <フォルダー>   （YujiBoku-Regular.ttf, ShipporiMinchoB1-SemiBold.ttf, ShipporiMinchoB1-ExtraBold.ttf, NotoSansJP-var.ttf）
ここに入っていない字は、これまでどおり @fontsource の書体が必要な分だけ読まれるので、文を変えても字が欠けることはない。"""
import re, sys, pathlib, subprocess
SRC, ROOT = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent
read = lambda *names: "".join(re.sub(r"(?m)(^|\s)//.*$", "", (ROOT / "rpg" / n).read_text(encoding="utf8")) for n in names)
story = read("story.js"); episodes = story[story.index("EPISODES"):story.index("];", story.index("EPISODES"))]
kana = "".join(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FF)])) + "　、。・「」『』（）！？…―〜～：々"
latin = "".join(map(chr, range(0x20, 0x7F)))
ep1 = read("ep1.js"); first = "".join(ep1.split("\n")[:60])  # 1話のはじめの数場面
wide = {c for c in read("Rpg.jsx", "Before.jsx", "Safe.jsx", "Settings.jsx", "ui.jsx", "Opening.jsx") + episodes + first + "ソラハル白帯黄緑青茶黒" if ord(c) > 0x7E}
brush = {c for c in episodes + "第一二三四五六章はじめる前に設定" if ord(c) > 0x7E}
han = lambda t: {c for c in t if 0x3400 < ord(c) < 0xA000}
# 物語と町で使う字。まとめておかないと、細切れの書体を何十個も読むことになる
tale = han(read("story.js", "ep1.js", "ep2.js", "ep3.js", "townmap.js", "errands.js", "Town.jsx", "TownMap.jsx", "people.js", "words.js", "Story.jsx", "Closing.jsx", "hero.js", "ui.jsx"))
labels = han("".join(re.findall(r'(?:name|sign|veil|hint|title): "([^"]*)"', read("story.js", "ep1.js", "ep2.js", "ep3.js", "townmap.js", "errands.js", "people.js", "foe.js"))) + "".join(re.findall(r'\["[a-z]+", "[a-z]+", "([^"]*)"', read("townmap.js"))) + read("TownMap.jsx") + "区千反存択旅春求育装証試適量香楽器工房豆腐話調入行進拾向町案内寄道終経験値")
FACES = [("yuji", "YujiBoku-Regular.ttf", "Yuji First", "400", set(kana) | brush), ("mincho600", "ShipporiMinchoB1-SemiBold.ttf", "Shippori First", "600", set(kana + latin) | wide),
         ("mincho800", "ShipporiMinchoB1-ExtraBold.ttf", "Shippori First", "800", set(kana + latin) | wide), ("noto", "NotoSansJP-var.ttf", "Noto First", "100 900", set(kana + latin) | wide),
         ("yuji2", "YujiBoku-Regular.ttf", "Yuji First", "400", labels - brush), ("mincho600b", "ShipporiMinchoB1-SemiBold.ttf", "Shippori First", "600", tale - wide), ("mincho800b", "ShipporiMinchoB1-ExtraBold.ttf", "Shippori First", "800", labels - wide)]
def ranges(codes):
    out, codes = [], sorted(codes)
    for c in codes:
        if out and out[-1][1] == c - 1: out[-1][1] = c
        else: out.append([c, c])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in out)
css = ["/* tool/firstfont.py が作る。手で直さない。SIL Open Font License 1.1（Yuji Boku / Shippori Mincho B1 / Noto Sans JP の一部の字） */"]
from fontTools.ttLib import TTFont
for name, file, family, weight, chars in FACES:
    have = set(TTFont(SRC / file).getBestCmap()); codes = {ord(c) for c in chars if ord(c) >= 0x20} & have
    out = ROOT / "rpg/font" / f"{name}.woff2"
    subprocess.run([sys.executable, "-m", "fontTools.subset", str(SRC / file), "--unicodes=" + ",".join(f"{c:X}" for c in codes), "--flavor=woff2", "--layout-features=palt,kern,liga", f"--output-file={out}"], check=True)
    css.append(f'@font-face {{ font-family: "{family}"; src: url("./{name}.woff2") format("woff2"); font-weight: {weight}; font-display: swap; unicode-range: {ranges(codes)}; }}'); print(name, len(codes), out.stat().st_size)
(ROOT / "rpg/font/first.css").write_text("\n".join(css) + "\n", encoding="utf8")
