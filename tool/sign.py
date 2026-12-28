# 戦いの絵（縦）の店の看板を、町の絵と同じ「赤い板に、白い字」に描き直す: python3 -I tool/sign.py <もとの絵> <出す絵> <町の絵> [dry]
import sys
import cv2, numpy as np
from PIL import Image
src, out, town = sys.argv[1:4]; dry = len(sys.argv) > 4
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32); H, W = im.shape[:2]
# 板の中（ふちの内側）。クリーム色の所を囲む形
area = np.zeros((H, W), np.uint8); cv2.fillPoly(area, [np.int32([[712, 702], [1066, 500], [1088, 522], [1088, 736], [1066, 758], [728, 882], [714, 866]])], 1)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
cream = ((r > 205) & (g > 165) & (b > 95) & (area > 0)).astype(np.uint8); cream = cv2.morphologyEx(cream, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(cream); big = np.isin(lab, [k for k in range(1, n) if st[k, 4] > 60])
hull = cv2.convexHull(np.argwhere(big)[:, ::-1].astype(np.int32)); M = 4  # 4倍で描いて縮める
mask = np.zeros((H, W), np.float32); m4 = np.zeros((420 * M, 420 * M), np.uint8); o = np.array([690, 480]); cv2.fillPoly(m4, [((hull[:, 0] - o) * M + M // 2)], 255); m4 = cv2.dilate(m4, np.ones((7, 7), np.uint8))
w0, h0 = min(420, W - 690), 420; mask[480:900, 690:690 + w0] = cv2.resize(m4, (420, 420), interpolation=cv2.INTER_AREA)[:, :w0] / 255.0
# 平らな板に描いてから、絵の向きに合わせてゆがめる
FW, FH = 1240, 440; flat = Image.new("RGB", (FW, FH)); y = np.linspace(0, 1, FH)[:, None, None]; x = np.linspace(0, 1, FW)[None, :, None]
base = np.array([140, 25, 27]) * (1.24 - 0.5 * y) * (0.94 + 0.14 * x) + np.array([60, 34, 8]) * np.exp(-y * 5)
rnd = np.random.default_rng(4); grain = cv2.GaussianBlur(rnd.normal(0, 1, (1, FW, 1)).astype(np.float32), (9, 1), 0).reshape(1, FW, 1); base = base * (1 + grain * 0.07)
edge = np.minimum(np.minimum(np.arange(FH)[:, None], FH - 1 - np.arange(FH)[:, None]), np.minimum(np.arange(FW)[None], FW - 1 - np.arange(FW)[None]))[..., None]; base = base * (0.72 + 0.28 * np.clip(edge / 26, 0, 1))
flat = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)); # 字は、町の看板（bg-street-dry）の字を写す。大きくしてから、なめらかな形に切り出す
t = np.asarray(Image.open(town).convert("RGB")).astype(np.float32); K = 6; q = np.float32([[563.75, 252], [798, 313], [798, 380], [567, 340]])
t = cv2.resize(t[230:400, 545:815], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC); t = cv2.warpPerspective(t, cv2.getPerspectiveTransform((q - np.float32([545, 230])) * K, np.float32([[0, 0], [FW, 0], [FW, FH], [0, FH]])), (FW, FH), flags=cv2.INTER_CUBIC)
ink1 = cv2.GaussianBlur((t[..., 1] - 0.12 * t[..., 0]).astype(np.float32), (0, 0), 5); on = (ink1 > 92).astype(np.uint8); on[:46] = on[-40:] = 0; on[:, :60] = on[:, -30:] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats(on); keep = np.isin(lab, [k for k in range(1, n) if st[k, 4] > 900]).astype(np.uint8)
ys, xs = np.where(keep); soft = np.clip((ink1 - 84) / 16, 0, 1) * cv2.dilate(keep, np.ones((9, 9), np.uint8)); cut = soft[ys.min() - 6:ys.max() + 6, xs.min() - 6:xs.max() + 6]
tw, th = 1100, 262; L = Image.new("L", (FW, FH)); L.paste(Image.fromarray((cv2.resize(cut, (tw, th), interpolation=cv2.INTER_AREA) * 255).astype(np.uint8)), ((FW - tw) // 2, (FH - th) // 2 + 4))
sh = Image.new("RGB", (FW, FH), (60, 8, 12)); off = Image.new("L", (FW, FH)); off.paste(L, (5, 7)); flat = Image.composite(sh, flat, off.point(lambda v: int(v * .55)))
ink = Image.fromarray(np.clip(np.array([255, 232, 194]) * (1.04 - 0.14 * y) * np.ones((FH, FW, 1)), 0, 255).astype(np.uint8)); flat = Image.composite(ink, flat, L)
P = cv2.getPerspectiveTransform(np.float32([[0, 0], [FW, 0], [FW, FH], [0, FH]]), np.float32([[713, 699], [1088, 497], [1088, 748], [713, 884]]) * M - np.float32([690, 480]) * M)
sign = cv2.resize(cv2.warpPerspective(np.asarray(flat), P, (420 * M, 420 * M), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE), (420, 420), interpolation=cv2.INTER_AREA)[:, :w0].astype(np.float32)
if not dry:  # 雨のすじ
    s = np.zeros((420, 420), np.float32)
    for _ in range(26): a, c, l = rnd.integers(20, 400), rnd.integers(0, 400), rnd.integers(12, 34); cv2.line(s, (int(a), int(c)), (int(a - l * .1), int(c + l)), float(rnd.uniform(.12, .32)), 1, cv2.LINE_AA)
    sign = sign + (np.array([255, 214, 190]) - sign) * s[:, :w0, None]
res = im.copy(); m = mask[480:900, 690:690 + w0, None]; res[480:900, 690:690 + w0] = im[480:900, 690:690 + w0] * (1 - m) + sign * m
Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out, quality=86, method=6)
