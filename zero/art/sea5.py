# 海の絵: 鏡写しで2つになった船と係船柱を、1つにする
from clean import *
Z="../rpg-app/zero/img/"
for n,f,q,ms in(("rain","rain2.png",76,[(1030,440,1230,556),(1026,552,1150,655)]),("dawn","dawn1.png",80,[(1026,632,1120,740),(440,490,512,592)])):
    im=Image.open(f).convert("RGB").resize((2304,1536),Image.LANCZOS); s=im.resize((1536,1024),Image.LANCZOS); m=Image.new("L",s.size,0); d=ImageDraw.Draw(m)
    for b in ms: d.rectangle(b,fill=255)
    z=s.copy(); z.paste((0,0,0),(0,0),m); r=lama(z,m); im.paste(r.resize(im.size,Image.LANCZOS),(0,0),m.resize(im.size).filter(ImageFilter.GaussianBlur(5))); im.save(n+"5.png"); im.save(Z+n+".webp",quality=q,method=6)
