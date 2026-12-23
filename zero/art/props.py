from clean import *
import glob
F=glob.glob("*.ttf"); 
im=Image.open("room2.png")
# clock: take the hands off (they become a separate moving layer)
cx,cy=516*k,128*k
def crop(im,b,mask,up=2):
    c=im.crop(b).resize(((b[2]-b[0])*up,(b[3]-b[1])*up),Image.LANCZOS); m=mask(c.size); z=c.copy(); z.paste((0,0,0),(0,0),m); r=Image.composite(lama(z,m),c,m.filter(ImageFilter.GaussianBlur(2))); im.paste(r.resize((b[2]-b[0],b[3]-b[1]),Image.LANCZOS),b[:2])
b=(680,80,912,312)
import math
CX,CY=795,193
def mk(sz):
    m=Image.new("L",sz,0); d=ImageDraw.Draw(m); X,Y=(CX-b[0])*2,(CY-b[1])*2; d.ellipse((X-26,Y-26,X+26,Y+26),fill=255)
    for a,l,w in((102,150,20),(128.5,150,30),(102+180,40,24),(128.5+180,40,24),(90,150,22),(91,185,12),(123,120,34)): t=math.radians(a-90); d.line((X,Y,X+math.cos(t)*l,Y+math.sin(t)*l),fill=255,width=w)
    return m
im.crop((680,80,912,312)).resize((464,464)).save("ck0.png")
crop(im,b,mk); im.crop((680,80,912,312)).resize((464,464)).save("ck1.png")
im.save("room3.png")
S=3
c=im.crop((680,80,912,312)).resize((464*2,464*2),Image.LANCZOS)
def cr2(shapes):
    global c
    m=Image.new("L",c.size,0); d=ImageDraw.Draw(m)
    for s in shapes: d.polygon(s,fill=255) if isinstance(s,list) else d.ellipse(s,fill=255)
    z=c.copy(); z.paste((0,0,0),(0,0),m); c=Image.composite(lama(z,m),c,m.filter(ImageFilter.GaussianBlur(3)))
cr2([[(640,420),(872,420),(872,488),(640,488)],(620,520,690,620),(742,380,856,532)])
g=ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",106); d=ImageDraw.Draw(c); d.text((798,450),"3",font=g,fill=(40,24,20),anchor="mm")
im.paste(c.resize((232,232),Image.LANCZOS),(680,80))
# the way down to the dojo, behind the sofa on the right
W,H=170,440; X,Y=1150,122
d0=Image.new("RGB",(W*S,H*S),(12,8,10)); dr=ImageDraw.Draw(d0); w=W*S; h=H*S
a=np.zeros((h,w,3),np.float32); yy,xx=np.mgrid[0:h,0:w]; g1=np.exp(-(((xx-w/2)/(w*.42))**2+((yy-h*.98)/(h*.62))**2)); a+=g1[...,None]*np.array([176,92,34]); a+=np.array([14,9,12]); 
d0=Image.fromarray(a.clip(0,255).astype(np.uint8)); dr=ImageDraw.Draw(d0)
for i in range(7):  # treads going down, smaller and brighter with depth
    t=i/7; y=h*(.60+.055*i); ww=w*(.30+.10*i*.75); col=tuple(int(v*(1-.45*t)) for v in(150,84,40)); dr.polygon([(w/2-ww/2,y),(w/2+ww/2,y),(w/2+ww/2+9,y+14),(w/2-ww/2-9,y+14)],fill=col); dr.rectangle((w/2-ww/2-9,y+14,w/2+ww/2+9,y+30),fill=(34,20,18))
dr.polygon([(0,0),(w*.2,h*.30),(w*.2,h*.62),(0,h)],fill=(30,19,20)); dr.polygon([(w,0),(w*.8,h*.30),(w*.8,h*.62),(w,h)],fill=(26,16,18)); dr.line([(10,h*.52),(w*.2,h*.42),(w*.2,h*.62)],fill=(120,72,40),width=8)
yj=ImageFont.truetype("yuji.ttf",104)
for i in range(3):  # noren
    x0=w*i/3+6; x1=w*(i+1)/3-6; hh=h*.27+(i%2)*10; dr.polygon([(x0,30),(x1,30),(x1-6,hh),(x0+4,hh+8)],fill=(96,22,26)); 
    for j in range(5): dr.line([(x0+18+j*24,40),(x0+14+j*24,hh)],fill=(78,16,22) if j%2 else (110,28,30),width=5)
for i,ch in enumerate("道場"): dr.text((w*(.33+.34*i),h*.155),ch,font=yj,fill=(240,216,178),anchor="mm")
dr.rectangle((0,18,w,34),fill=(74,46,28))
fr=Image.new("RGB",(w+84,h+60),(52,33,26)); fd=ImageDraw.Draw(fr)
rng=np.random.default_rng(3); q=np.array(fr).astype(np.float32)*(1+rng.normal(0,.10,(1,w+84,1))); q=q*(1+rng.normal(0,.04,(h+60,1,1))); fr=Image.fromarray(q.clip(0,255).astype(np.uint8)); fd=ImageDraw.Draw(fr); fd.rectangle((0,0,w+83,h+59),outline=(96,62,38),width=5); fr.paste(d0,(42,46)); fd.rectangle((38,42,w+46,h+62),outline=(18,11,12),width=6)
fr=fr.resize((fr.width//S,fr.height//S),Image.LANCZOS)
tx=np.asarray(Image.open("room2.png").crop((940,180,940+130,180+330)).resize(fr.size,Image.LANCZOS)).astype(np.float32).mean(2,keepdims=True); tx=tx/tx.mean(); tx=.55+.45*tx.clip(.2,2.6); yy=np.linspace(.72,1.12,fr.height)[:,None,None]; q=np.asarray(fr).astype(np.float32)*tx*yy; q=q*.92+np.array([4,3,8]); q[...,1]*=.96; fr=Image.fromarray(q.clip(0,255).astype(np.uint8))
top=im.copy(); im.paste(fr,(X-14,Y-15))
# the sofa stays in front of it: put the original back where it is red or bright, below its top edge
b0=np.array(top).astype(int); red=(b0[...,0]>b0[...,1]*1.55)&(b0[...,0]>58); m=np.zeros(b0.shape[:2],np.uint8); 
for x in range(X-20,X+W+20):
    col=np.where(red[525:580,x])[0]; y=525+(col[0] if len(col) else 20); m[y:,x]=255
ym=[np.argmax(m[:,x]>0) for x in range(X-20,X+W+20)]; ys=np.convolve(np.pad(ym,8,"edge"),np.ones(17)/17,"valid").astype(int); m[:]=0
for i,x in enumerate(range(X-20,X+W+20)): m[ys[i]:,x]=255
im.paste(top,(0,0),Image.fromarray(m).filter(ImageFilter.GaussianBlur(1)))
# dead screen; what plays on it is drawn live
sc=[(686,384),(790,382),(796,392),(797,456),(790,466),(684,467),(679,458),(679,392)]; m=Image.new("L",im.size,0); ImageDraw.Draw(m).polygon(sc,fill=255); t=np.zeros((1024,1536,3),np.float32); yy,xx=np.mgrid[0:1024,0:1536]; t+=np.array([18,26,36]); t+=np.exp(-(((xx-705)/26)**2+((yy-398)/16)**2))[...,None]*np.array([40,52,62]); im.paste(Image.fromarray(t.clip(0,255).astype(np.uint8)),(0,0),m.filter(ImageFilter.GaussianBlur(1.2)))
im.save("room4.png")
