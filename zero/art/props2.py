from clean import *
import numpy as np,onnxruntime as o
R="../rpg-app/public/rpg/"; OUT="../rpg-app/zero/img/"; rng=np.random.default_rng(5)
def sv(im,n,q=84): im.save(OUT+n+".webp",quality=q,method=6)
def persp(src,quad,size):  # src image -> quad in an image of `size`
    A=[];B=[]; w,h=src.size
    for (x,y),(X,Y) in zip(quad,[(0,0),(w,0),(w,h),(0,h)]): A+=[[x,y,1,0,0,0,-X*x,-X*y],[0,0,0,x,y,1,-Y*x,-Y*y]]; B+=[X,Y]
    return src.convert("RGBA").transform(size,Image.PERSPECTIVE,np.linalg.solve(np.array(A,float),np.array(B,float)),Image.BICUBIC)
wood=Image.open("room2.png").convert("RGB").crop((930,190,1170,520))
yj=lambda s:ImageFont.truetype("yuji.ttf",s)
# --- 道場
D=Image.new("RGBA",(1536,1024),(20,13,12,255)); tile=Image.new("RGB",(960,330))
for i in range(4): tile.paste(wood if i%2==0 else wood.transpose(0),(i*240,0))
back=tile.resize((960,520),Image.LANCZOS); 
D.alpha_composite(persp(back,[(400,190),(1136,190),(1136,640),(400,640)],D.size))
side=tile.crop((0,0,600,330)).resize((900,600)); 
D.alpha_composite(persp(side,[(-120,-120),(400,190),(400,640),(-120,1080)],D.size)); D.alpha_composite(persp(side,[(1136,190),(1656,-120),(1656,1080),(1136,640)],D.size))
# floor boards run away from us
fl=Image.new("RGB",(1200,900),(96,58,34)); a=np.asarray(fl).astype(np.float32); pl=rng.normal(1,.13,12); 
for i in range(12): a[:,i*100:(i+1)*100]*=pl[i]; a[:,i*100:i*100+5]*=.35
a*=(1+rng.normal(0,.05,(1,1200,1)))*(1+rng.normal(0,.02,(900,1,1))); fl=Image.fromarray(a.clip(0,255).astype(np.uint8))
D.alpha_composite(persp(fl,[(400,640),(1136,640),(1900,1080),(-364,1080)],D.size)); D.alpha_composite(persp(Image.new("RGB",(100,100),(26,17,16)),[(-120,-120),(1656,-120),(1136,190),(400,190)],D.size))
d=ImageDraw.Draw(D)
for x in(400,1136): d.rectangle((x-9,180,x+9,648),fill=(34,21,18,255))
d.rectangle((380,182,1156,200),fill=(38,24,20,255)); d.rectangle((390,628,1146,646),fill=(44,27,21,255))
# scroll
d.rectangle((664,214,872,560),fill=(92,30,32,255)); d.rectangle((684,232,852,542),fill=(222,202,164,255)); d.rectangle((652,206,884,218),fill=(30,18,16,255)); d.rectangle((652,556,884,570),fill=(30,18,16,255))
for j,t in enumerate(["届くように","歌え"]):
    for i,ch in enumerate(t): d.text((808-j*78,268+i*54+j*50),ch,font=yj(52),fill=(34,24,24,255),anchor="mm")
im=D.convert("RGB"); a=np.asarray(im).astype(np.float32)
# lamps from the shop, hung left and right
lamp=Image.open("room2.png").convert("RGB").crop((512,0,664,150)); LM=Image.new("L",lamp.size,0); ld=ImageDraw.Draw(LM); ld.polygon([(0,62),(20,48),(48,36),(48,0),(84,0),(84,36),(116,52),(140,84),(152,128),(130,144),(0,146)],fill=255)
yy,xx=np.mgrid[0:1024,0:1536]; L=np.zeros((1024,1536))
for x in(530,1006): L+=np.exp(-(((xx-x)/330)**2+((yy-330)/360)**2))
L+=.35*np.exp(-(((xx-768)/420)**2+((yy-820)/200)**2)); a*=(.30+1.5*L)[...,None]; a+=L[...,None]*np.array([26,12,2]); im=Image.fromarray(a.clip(0,255).astype(np.uint8))
full=Image.new("RGB",(280,150)); fm=Image.new("L",(280,150),0); h=lamp.crop((36,0,152,150)); hm=LM.crop((36,0,152,150)); full.paste(h.transpose(0),(24,0)); fm.paste(hm.transpose(0),(24,0)); full.paste(h,(139,0)); fm.paste(hm,(139,0)); 
for x in(530,1006): im.paste(full,(x-140,60),fm.filter(ImageFilter.GaussianBlur(1))); ImageDraw.Draw(im).line((x,0,x,66),fill=(16,11,12),width=5)
im.save("dojo.png"); sv(im,"dojo",82)
z=np.zeros((512,768),np.float32); Y,X=np.mgrid[0:512,0:768]*2.0; f=((Y-640)/440).clip(0,1); s=np.maximum((400-X)/520,(X-1136)/520).clip(0,1); c=((190-Y)/310).clip(0,1); z=np.maximum(np.maximum(f,s),c); z=.12+.88*z; Image.fromarray(np.dstack([z*255,z*255,z*0]).astype(np.uint8)).save(OUT+"dojo-d.png")
# --- sliding door: the shop's own window, seen through frosted glass
g=Image.open("ref.png").convert("RGB"); q=[(42,405),(150,392),(150,560),(42,548)]
A=[];B=[]
for (X,Y),(x,y) in zip(q,[(0,0),(430,0),(430,900),(0,900)]): A+=[[x,y,1,0,0,0,-X*x,-X*y],[0,0,0,x,y,1,-Y*x,-Y*y]]; B+=[X,Y]
gl=g.transform((430,900),Image.PERSPECTIVE,np.linalg.solve(np.array(A,float),np.array(B,float)),Image.BICUBIC).filter(ImageFilter.GaussianBlur(9))
def door(flip):
    w,h=512,1024; im=Image.new("RGB",(w,h)); im.paste(wood.resize((w,h),Image.LANCZOS)); a=np.asarray(im).astype(np.float32)*.8; im=Image.fromarray(a.astype(np.uint8)); G=(gl.transpose(0) if flip else gl).resize((420,860)); n=np.asarray(G).astype(np.float32); n=n*.86+np.array([26,14,2]); st=rng.normal(0,1,(1,420,1)); st=np.convolve(st[0,:,0],np.ones(5)/5,"same")[None,:,None]; n*=1+.10*st+rng.normal(0,.05,(860,420,1)); G=Image.fromarray(n.clip(0,255).astype(np.uint8)); im.paste(G,(46,64)); d=ImageDraw.Draw(im,"RGBA")
    for i in range(190):  # rain on the glass
        x=rng.integers(50,462); y=rng.integers(66,920); r=rng.uniform(1,3.6); d.ellipse((x-r,y-r*1.2,x+r,y+r*1.2),fill=(20,14,14,70)); d.ellipse((x-r*.4,y-r,x+r*.3,y-r*.2),fill=(255,236,200,170))
        if r>3.0: d.line((x,y-rng.integers(40,150),x,y),fill=(255,230,190,38),width=2)
    for cx,cy in((330,560),(352,540),(372,552)): d.ellipse((cx-9,cy-14,cx+9,cy+14),fill=(255,240,214,22))
    for y in(300,640): d.rectangle((46,y,466,y+22),fill=(46,29,23,255)); d.line((46,y,466,y),fill=(122,80,48,255),width=2); d.line((46,y+22,466,y+22),fill=(12,8,8,255),width=3)
    d.rectangle((249,64,262,300),fill=(46,29,23,255)); d.rectangle((44,62,467,925),outline=(14,9,10,255),width=6); d.rectangle((0,0,w-1,h-1),outline=(14,9,10,255),width=7); d.line((8,8,8,1016),fill=(132,88,54,255),width=2)
    hx=478 if not flip else 14; d.rounded_rectangle((hx,470,hx+18,610),8,fill=(16,11,10,255),outline=(150,104,58,255),width=2); return im
sv(door(0),"door-l"); sv(door(1),"door-r")
# --- ロロ, asleep
l=Image.open(R+"lolo.webp").convert("RGBA"); a=np.array(l); Y,X=np.mgrid[0:a.shape[0],0:a.shape[1]]; f=(a[...,0].astype(int)+a[...,1]>200)&(a[...,2]<150)&(a[...,3]>200); bx=(X>.30*l.width)&(X<.62*l.width)&(Y>.18*l.height)&(Y<.46*l.height)
lab=Image.fromarray(((f&bx)*255).astype(np.uint8)); lab.save("lm.png")
# --- pair on the seawall
import os
if os.path.exists("pairx4.png"):
    s=o.InferenceSession("../models/isnet-anime.onnx",providers=["CPUExecutionProvider"]); im=Image.open("pairx4.png").convert("RGB"); r=im.resize((1024,1024),Image.LANCZOS); t=(np.asarray(r)/255-[.485,.456,.406]).astype(np.float32).transpose(2,0,1)[None]; m=s.run(None,{s.get_inputs()[0].name:t})[0][0,0]; m=(m-m.min())/(m.max()-m.min()); m=Image.fromarray((m*255).astype(np.uint8)).resize(im.size,Image.LANCZOS); im.putalpha(m); im.save("pair-cut.png")
