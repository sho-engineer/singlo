# 坂道の絵の、鏡写しだった左右を描き直す（street2x4.png → street5.png 3072x2048）。まんなかの絵（x 1024〜2048）はそのまま
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as N
rng=np.random.default_rng(11); W,H=3072,2048
O=np.asarray(Image.open("street2x4.png").convert("RGB").resize((W,H),Image.LANCZOS)).astype(np.float32); A=O.copy()
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
def fn(h,w,sy,sx):
    n=N.gaussian_filter(rng.normal(0,1,(h,w)).astype(np.float32),(sy,sx),mode="wrap"); return n/n.std()
def mask(draw,s=1.2):
    m=Image.new("L",(W,H),0); draw(ImageDraw.Draw(m)); return N.gaussian_filter(np.asarray(m).astype(np.float32)/255,s)[...,None]
def over(m,c):
    global A; A=A*(1-m)+c*m
def poly(pts,s=1.2): return mask(lambda d:d.polygon([tuple(p) for p in pts],fill=255),s)
def bez(p0,p1,p2,p3,n=40):
    t=np.linspace(0,1,n)[:,None]; p0,p1,p2,p3=map(np.array,(p0,p1,p2,p3)); return (1-t)**3*p0+3*(1-t)**2*t*p1+3*(1-t)*t*t*p2+t**3*p3
def glow(x,y,r,c,a):
    y0,y1,x0,x1=[int(v) for v in(max(0,y-3*r),min(H,y+3*r),max(0,x-3*r),min(W,x+3*r))]
    if y0>=y1 or x0>=x1: return
    A[y0:y1,x0:x1]+=np.exp(-((XX[y0:y1,x0:x1]-x)**2+(YY[y0:y1,x0:x1]-y)**2)/(2*r*r))[...,None]*np.array(c,np.float32)*a
def lit(im,x,y,k=1.,flip=False,rot=0,tint=(1,1,1),flr=16):  # 暗い地の絵を、明るい所だけ重ねる
    global A; p=Image.fromarray(im.clip(0,255).astype(np.uint8)); p=p.resize((int(p.width*k),int(p.height*k)),Image.LANCZOS); p=p.transpose(0) if flip else p; w,h=p.size
    e=np.minimum.reduce([*(np.meshgrid(np.minimum(np.arange(w),np.arange(w)[::-1]),np.minimum(np.arange(h),np.arange(h)[::-1])))]).clip(0,26)/26
    a=np.dstack([(np.asarray(p).astype(np.float32)-flr).clip(0)*e[...,None]*np.array(tint,np.float32),e*255]); q=Image.fromarray(a[...,:3].clip(0,255).astype(np.uint8)).rotate(rot,expand=True,resample=Image.BICUBIC); a=np.asarray(q).astype(np.float32); h,w=a.shape[:2]
    X0,Y0=int(x-w/2),int(y-h/2); x0,y0,x1,y1=max(0,X0),max(0,Y0),min(W,X0+w),min(H,Y0+h)
    if x0<x1 and y0<y1: A[y0:y1,x0:x1]=np.maximum(A[y0:y1,x0:x1],a[y0-Y0:y1-Y0,x0-X0:x1-X0])
def stamp(rgba,x,y,k=1.,flip=False,rot=0,tint=(1,1,1)):
    p=Image.fromarray(rgba); p=p.resize((int(p.width*k),int(p.height*k)),Image.LANCZOS); p=p.transpose(0) if flip else p; p=p.rotate(rot,expand=True,resample=Image.BICUBIC); a=np.asarray(p).astype(np.float32); h,w=a.shape[:2]
    X0,Y0=int(x-w/2),int(y-h/2); x0,y0,x1,y1=max(0,X0),max(0,Y0),min(W,X0+w),min(H,Y0+h)
    if x0<x1 and y0<y1: a=a[y0-Y0:y1-Y0,x0-X0:x1-X0]; m=a[...,3:]/255; A[y0:y1,x0:x1]=A[y0:y1,x0:x1]*(1-m)+a[...,:3]*np.array(tint,np.float32)*m
def leaf(x,y,L,ang,k=1.,rim=(196,140,34)):  # 濡れた葉を1枚
    w=L*.34; S=2; n=int(L*2.4*S); im=Image.new("RGBA",(n,n)); d=ImageDraw.Draw(im); c=n/2
    up=bez((0,0),(L*.25,-w*1.1),(L*.7,-w*.9),(L,w*.12)); lo=bez((L,w*.12),(L*.65,w*.95),(L*.2,w*.8),(0,0)); ca,sa=np.cos(ang),np.sin(ang)
    R=lambda p:[(c+(a*ca-b*sa)*S,c+(a*sa+b*ca)*S) for a,b in p]
    g=np.array([24,36,40])*k; d.polygon(R(np.vstack([up,lo])),fill=tuple(int(v) for v in g)+(255,)); d.polygon(R(np.vstack([bez((0,0),(L*.3,w*.05),(L*.7,w*.1),(L,w*.12)),lo])),fill=tuple(int(v) for v in g*.62)+(255,))
    d.line(R(lo),fill=tuple(int(v*k) for v in rim)+(255,),width=max(2,int(min(L,120)*.02*S))); d.line(R(bez((0,0),(L*.3,w*.05),(L*.7,w*.1),(L,w*.12))),fill=tuple(int(v*k*.45) for v in rim)+(255,),width=max(1,int(L*.014*S)))
    for f in(.3,.5,.7): d.line(R([(L*f,w*.07),(L*(f+.13),-w*.5)]),fill=(52,72,80,150),width=1*S)
    for _ in range(5): u=rng.uniform(.2,.85); v=rng.uniform(-.5,.4)*w; r=rng.uniform(1.2,3)*S; q=R([(L*u,v)])[0]; d.ellipse((q[0]-r,q[1]-r*.7,q[0]+r,q[1]+r*.7),fill=(170,196,220,190))
    stamp(np.asarray(im.resize((n//S,n//S),Image.LANCZOS)),x,y)
def rain(x0,x1,y0,y1,n,a=1.):  # もとの絵と同じ、細い縦の雨と、光る粒
    A[:]*=1-.16*(((XX-x0)/90).clip(0,1) if x0>0 else ((x1-XX)/90).clip(0,1))[...,None]; m=Image.new("L",(W,H),0); d=ImageDraw.Draw(m)
    for _ in range(n*3): x=rng.uniform(x0,x1); y=rng.uniform(y0,y1); l=rng.uniform(20,130); d.line((x,y,x,y+l),fill=int(rng.uniform(10,50)*a),width=2)
    for _ in range(n): x=rng.uniform(x0,x1); y=rng.uniform(y0,y1); l=rng.uniform(4,15); d.line((x,y,x,y+l),fill=int(rng.uniform(70,235)*a),width=int(rng.choice([2,3,3])))
    A[:]+=N.gaussian_filter(np.asarray(m).astype(np.float32)/255,(1.,.6))[...,None]*(((XX-x0+40)/90).clip(0,1) if x0>0 else ((x1+40-XX)/90).clip(0,1))[...,None]*np.array([140,164,204],np.float32)

# 絵の中から借りる品
fb=O[930:1200,1028:1298]; pur=(fb[...,2]>fb[...,1]+22)&(fb[...,0]>fb[...,1]+6)&(fb[...,2]>70); pur=N.binary_closing(pur,iterations=5); lb,_=N.label(pur); pur=N.binary_fill_holes(lb==np.argmax(np.bincount(lb.ravel())[1:])+1); FL=np.dstack([fb,N.gaussian_filter(N.binary_erosion(pur,iterations=1).astype(np.float32),1)*255]).clip(0,255).astype(np.uint8)
LV=O[1160:1284,1030:1250]; LB=O[1072:1160,1030:1096]; TOP=O[0:238,1030:1400]

# ================= 左: となりの暗い家、石垣、紫陽花
VP=(2500,880); sc=(VP[0]-XX)/(VP[0]-1080); sc=np.maximum(sc,.2); vy=880+(YY-880)/sc  # 店の壁と同じ向きの面
LX=XX<1090
b=fn(H,1400,70,1.3); b2=fn(H,1400,160,14); u=(1400*np.log(sc.clip(.5))*1.2).astype(int)%1400; V=vy.clip(-700,2047).astype(int)%H
wall=np.array([31,25,33],np.float32)*(1+.17*b[V,u]+.2*b2[V,u])[...,None]; wall*=np.where((1400*np.log(sc.clip(.5))*1.2)%46<3,.45,1)[...,None]
def band(y,h,c,edge=(70,84,118)):
    global wall; m=((vy>y)&(vy<y+h))[...,None]; wall=np.where(m,np.array(c,np.float32)*(1+.12*b[V,u])[...,None],wall); m=((vy>y)&(vy<y+4))[...,None]; wall=np.where(m,np.array(edge,np.float32)*(1+.5*b2[V,u]).clip(.3)[...,None],wall); wall=np.where(((vy>=y+h)&(vy<y+h+26))[...,None],wall*.45,wall)
band(352,44,(24,22,32)); band(612,26,(26,21,28)); band(1120,30,(26,21,28))
A[:]=np.where((XX<1040)[...,None],wall,A)
# 1階の窓: 店の窓ガラスを、同じ遠近で置く
g=O[826:1100,1268:1346]; g2=O[828:1096,1206:1254]
def quad(src,x0,x1,y0,y1,dim=1.):
    s0=(VP[0]-x0)/(VP[0]-1080); uu=np.log(sc.clip(.5)/((VP[0]-x1)/(VP[0]-1080)))/np.log(s0/((VP[0]-x1)/(VP[0]-1080))); m=(XX>=x0)&(XX<x1)&(vy>=y0)&(vy<y1); yy=(vy[m]-y0)/(y1-y0)*(src.shape[0]-1); xx=(1-uu[m])*(src.shape[1]-1)
    A[m]=np.stack([N.map_coordinates(src[...,c],[yy,xx],order=1) for c in range(3)],1)*dim
def frame(x0,x1,y0,y1,c=(20,16,20)): m=(XX>=x0)&(XX<x1)&(vy>=y0)&(vy<y1); A[m]=np.array(c,np.float32)
frame(236,734,690,1072); quad(np.clip(g*.82,0,255),262,408,712,1048); quad(np.clip(g2*.86,0,255),426,562,712,1048); quad(np.clip(g[:,::-1]*.74,0,255),578,712,712,1048)
for x0,x1 in((262,408),(426,562),(578,712)):
    for y in(800,884,966): frame(x0,x1,y,y+7,(38,24,18))
    xm=(x0+x1)//2; frame(xm-4,xm+4,712,1048,(38,24,18))
glow(480,900,260,(120,62,18),.33)
# ひさし
m=(XX>190)&(XX<800)&(vy>636)&(vy<690); t=((vy-636)/54); A[m]=(np.array([26,30,46],np.float32)*(1.5-t)[...,None]*(1+.25*np.sin(u*.27))[...,None])[m]; m=(XX>186)&(XX<804)&(vy>686)&(vy<692); A[m]=[84,102,140]
# 石垣（正面を向いた面）
y0=1326; h=H-y0; tile=O[1350:1800,1042:1200]; F=np.zeros((h,1100,3),np.float32); Wt=np.zeros((h,1100,1),np.float32)+1e-4
for gx in range(-60,1100,92):
    for gy in range(-40,h,300):
        t=tile[:,::-1] if rng.random()<.4 else tile; th,tw=t.shape[:2]; ox=gx+int(rng.integers(-14,14)); oy=gy+int(rng.integers(-60,20)); e=(np.minimum(np.arange(tw),np.arange(tw)[::-1])/40).clip(0,1)[None,:]*(np.minimum(np.arange(th),np.arange(th)[::-1])/80).clip(0,1)[:,None]
        a0,a1,b0,b1=max(0,oy),min(h,oy+th),max(0,ox),min(1100,ox+tw)
        if a0<a1 and b0<b1: s=np.s_[a0-oy:a1-oy,b0-ox:b1-ox]; F[a0:a1,b0:b1]+=t[s]*e[s][...,None]*rng.uniform(.86,1.1); Wt[a0:a1,b0:b1]+=e[s][...,None]
F/=Wt; lowf=N.gaussian_filter(F,(90,60,0)); F=(F-lowf)*.42+fn(h,1100,9,2)[...,None]*3.2+fn(h,1100,3,3)[...,None]*2.4+np.array([44,43,54],np.float32)*(1+.16*fn(h,1100,50,40))[...,None]; ys=np.arange(h)[:,None,None]/h; F*=1.12-.5*ys
row=0; y=0; jit=N.gaussian_filter(rng.normal(0,1,(h,1100)),(18,30)); jit/=jit.std(); Yf,Xf=np.mgrid[0:h,0:1100].astype(np.float32); Yj=Yf+jit*5; Xj=Xf+jit.T[:1,:1]*0+N.gaussian_filter(rng.normal(0,1,(h,1100)),(26,20))*120
for hh in(196,236,300):
    d=Yj-(y+hh); F*=(1-.72*np.exp(-(d/5)**2))[...,None]; F+=(np.exp(-((d-10)/4)**2)*(1+.6*fn(h,1100,3,8)).clip(0))[...,None]*np.array([40,50,74]); x=1100-rng.integers(40,120)-row*90
    while x>-100: inb=((Yj>y)&(Yj<y+hh)); d=Xj-x; F*=(1-.7*np.exp(-(d/4)**2)*inb)[...,None]; F+=(np.exp(-((d-8)/3.4)**2)*inb*.8)[...,None]*np.array([24,30,46]); x-=int(rng.integers(230,360))
    y+=hh; row+=1
for _ in range(16): x=rng.integers(0,1080); l=rng.uniform(90,320); F+=(np.exp(-((Xf-x-8*np.sin(Yf/40))/rng.uniform(8,26))**2)*np.exp(-(Yf/l)**2)*(.6+.5*fn(h,1100,9,3)).clip(0))[...,None]*np.array([22,26,2],np.float32)
face=np.zeros((H,W,3),np.float32); face[y0:,:1100]=F; edge=np.zeros((H,W),np.float32); jl=N.gaussian_filter1d(rng.normal(0,1,W),30); jl/=jl.std(); top=y0-4+jl*7; m=((YY-top[None,:])/3).clip(0,1); cap=np.exp(-((YY-top[None,:]-10)/11)**2)*(1+.7*fn(H,W,3,9)).clip(0)
face+=cap[...,None]*np.array([92,110,150],np.float32)*.8; mx=((1062-XX)/34).clip(0,1); over((m*mx)[...,None],face)
# 植え込み: 暗い茂みに、葉と花
jag=N.gaussian_filter1d(rng.normal(0,1,W),16); jag/=jag.std(); hill=np.interp(np.arange(W),[0,150,360,620,800,950,1060],[930,1010,1110,1140,1080,960,900])+jag*16
bush=(((YY-hill[None,:])/6).clip(0,1)*((1352+jl[None,:]*12-YY)/10).clip(0,1)*((1046-XX)/14).clip(0,1))[...,None]; over(bush,np.array([9,13,17],np.float32))
for x in range(-20,1050,26):
    for _ in range(2): xx=x+rng.uniform(-14,14); yy=hill[int(np.clip(xx,0,W-1))]+rng.uniform(-8,60); leaf(xx,yy,rng.uniform(56,120),rng.uniform(-2.7,-.4),rng.uniform(.55,1.),(150,112,34))
for _ in range(120): xx=rng.uniform(-20,1010); yy=rng.uniform(hill[int(max(0,xx))]+50,1340); leaf(xx,yy,rng.uniform(60,130),rng.uniform(.2,2.9),rng.uniform(.45,.85),(140,112,30))
for x,y,k,f,r in((900,1262,1.15,True,-6),(640,1290,1.35,False,8),(360,1275,1.5,True,4),(90,1262,1.6,False,-5),(780,1190,1.1,False,14),(210,1160,1.2,True,-16)): lit(LV,x,y,k,f,r)
for x,y,k,f,r,t in((872,1068,.95,True,8,(.94,.93,1)),(628,1204,1.12,False,16,(.86,.9,1)),(330,1168,1.3,True,-4,(.82,.8,.95)),(60,1050,1.45,False,22,(.66,.7,.92)),(452,1262,.72,True,34,(.8,.84,1))): stamp(FL,x,y,k,f,r,t)
for x,y,L,a in((1000,1010,120,2.6),(1012,1150,130,2.3),(985,1230,110,1.9),(740,1100,110,.5),(520,1130,120,2.4),(200,1080,140,.7),(720,1290,120,1.7),(250,1300,120,1.3),(1052,1296,120,2.2),(1050,1200,110,2.75),(1046,1085,110,2.5),(1040,1340,110,2.9),(985,905,110,-2.3),(1040,850,96,-1.9)): leaf(x,y,L,a,1.05)
# 上にかかる枝葉
for _ in range(90): x=rng.uniform(-20,1030); leaf(x,rng.uniform(-40,60+70*np.sin(x/170)**2),rng.uniform(70,130),rng.uniform(.5,2.6),rng.uniform(.3,.55),(120,92,30))
for _ in range(60): x=rng.uniform(-20,1020); leaf(x,rng.uniform(-30,90+90*np.sin(x/170)**2),rng.uniform(70,130),rng.uniform(.5,2.6),rng.uniform(.4,.8),(176,130,36))
rain(0,1030,0,H,2300,.8)

# ================= 右: 港へひらける
X0=2048; w=W-X0
col=np.median(O[:,1800:1990],1); prof=N.gaussian_filter1d(np.minimum(np.median(O[:,1760:2040],1),255),14,axis=0); sky=np.zeros((H,w,3),np.float32); ys=np.arange(H)
sky[:]=np.stack([np.interp(ys,[0,200,420,560,860],[c0,c1,c2,c3,c4]) for c0,c1,c2,c3,c4 in zip((20,32,62),(30,50,92),(44,72,122),(48,78,128),(44,70,112))],1)[:,None]
# 雲: 層になって右へ流れる
xs=np.arange(w); Xr,Yr=np.meshgrid(xs,ys)
def cloud(x0,y0,x1,y1,cx,cy,kx,ky,am,flip=False):
    c=O[y0:y1,x0:x1]; c=N.median_filter(c,(1,9,1)); c=N.gaussian_filter(c,(2.5,2,0)); base=np.quantile(c.reshape(-1,3),.12,axis=0); c=(c-base).clip(-8,90); h0,w0=c.shape[:2]; e=np.sin(np.linspace(0,np.pi,w0))[None,:]**.7*np.sin(np.linspace(0,np.pi,h0))[:,None]**.7; c=(c*e[...,None])[:,::-1] if flip else c*e[...,None]
    yy=(Yr-cy)/ky+h0/2; xx=(Xr-cx)/kx+w0/2; o=np.dstack([N.map_coordinates(c[...,q],[yy,xx],order=1,cval=0) for q in range(3)]); sky[:]+=o*am
n=fn(H,w,34,120); sky*=(1-.10*n*((Yr<470))+0)[...,None]
for a in((1725,292,1962,424,150,250,1.5,1.2,1.),(1880,214,2046,350,330,392,2.6,1.5,.9),(1725,292,1962,424,640,300,2.3,1.5,.85,True),(1880,214,2046,350,820,170,2.7,1.3,.7),(1725,292,1962,424,930,430,2.2,1.3,.7),(1725,292,1962,424,430,150,2.4,1.1,.5)): cloud(*a)
sky*=.9; R=sky.copy()
# 山と灯り
xh=np.arange(w); ridge=np.interp(xh,[0,60,170,300,430,560,700,830,960,1024],[506,508,530,575,590,640,716,780,832,846])+N.gaussian_filter1d(rng.normal(0,1,w),9)*9
ridge2=np.interp(xh,[0,200,420,640,820,1024],[690,640,676,716,742,700])+N.gaussian_filter1d(rng.normal(0,1,w),7)*8
def land(r,c0,c1,y1=884):
    global R; m=((Yr-r[None,:])/2.5).clip(0,1)*(Yr<y1); t=((Yr-r[None,:])/(y1-r[None,:]).clip(20)).clip(0,1)[...,None]; tx=1+.09*fn(H,w,10,20)+.05*fn(H,w,2,4); R=R*(1-m[...,None])+(np.array(c0)*(1-t)+np.array(c1)*t)*tx[...,None]*m[...,None]
land(ridge2,(34,50,84),(40,58,94)); land(ridge,(20,28,50),(30,42,70))
def rg(x,y,r,c,a):
    y0,y1,x0,x1=[int(v) for v in(max(0,y-3*r),min(H,y+3*r+1),max(0,x-3*r),min(w,x+3*r+1))]; 
    if x0<x1 and y0<y1: R[y0:y1,x0:x1]+=np.exp(-((Xr[y0:y1,x0:x1]-x)**2+(Yr[y0:y1,x0:x1]-y)**2)/(2*r*r))[...,None]*np.array(c)*a
for base,sl,n in((610,.05,14),(672,.03,24),(726,.02,24),(778,.0,24),(826,.0,28),(856,.0,46)):
    k=0
    while k<n:
        x=rng.uniform(-10,w); c=int(rng.integers(1,6))
        for j in range(c):
            xx=x+j*rng.uniform(9,20); y=base+sl*xx+12*np.sin(xx/80+base)+rng.normal(0,5); i=int(np.clip(xx,0,w-1))
            if y<ridge[i]+16 or y>876: continue
            s=rng.uniform(1.8,3.6)*(1+(base-600)/600); rg(xx,y,s,(255,186,100),rng.uniform(.45,.95)); rg(xx,y,s*3.2,(200,88,30),.13)
        k+=c
for x,y in((262,560),(706,706)): rg(x,y,4,(255,150,90),1.2); rg(x,y,15,(230,90,40),.45)
# 海
sea=np.stack([np.interp(ys,[880,980,1200,1500],v) for v in((38,30,26,16),(60,52,46,28),(98,88,78,48))],1)[:,None]*np.ones((1,w,1)); wv=fn(H,w,2,40)*.10+fn(H,w,1.4,14)*.07; sea=sea*(1+wv)[...,None]; m=(Yr>=884)[...,None]; R=np.where(m,sea,R)
R-=(np.exp(-((Yr-886)/7)**2)*.45)[...,None]*R
for x,l,a in((60,210,.8),(214,150,.55),(330,250,.95),(470,140,.5),(585,230,.8),(742,120,.45),(866,200,.7),(980,130,.5)):
    r=np.exp(-(((Xr-x-4*np.sin(Yr/7.))/(9+(Yr-884).clip(0)*.05))**2))*((Yr>890)&(Yr<890+l+60))*np.exp(-((Yr-890).clip(0)/l)**2)*(np.sin(Yr*.62+x)+.45+.5*fn(H,w,2,12)).clip(0,1.2); R+=r[...,None]*np.array([226,122,56])*a
# つなぎ目: 絵の端の色に合わせてから、はなれるほど新しい絵に
df=1.*N.gaussian_filter1d(np.median(O[:,2030:2046],1)-np.median(R[:,:14],1),46,axis=0).clip(-26,26); R+=df[:,None]*np.exp(-(xs/130.)**2)[None,:,None]*(ys<860)[:,None,None]
house=mask(lambda d:d.polygon([(2040,930),(2050,930),(2122,966),(2118,984),(2112,1016),(2090,1012),(2086,1110),(2110,1130),(2130,1200),(2040,1240)],fill=255),1.5)
new=A.copy(); new[:,X0:]=R; k=(((XX-2040)/12).clip(0,1))[...,None]; A[:]=A*(1-k*(XX>=2036)[...,None])+new*k*(XX>=2036)[...,None]; over(house*(XX>=2040)[...,None],O)
# 電線は、そのまま空の外へ
for y,s in((83,-.30),(129,-.30)):
    p=[(2040+t*1040,y+s*1040*t+70*t*t) for t in np.linspace(0,1,60)]; over(mask(lambda d:d.line(p,fill=255,width=8),1.),np.array([14,16,28],np.float32))
# 坂の下の屋根
def roof(x,y,wd,hh,k=1.,lamp=True):
    e=wd*.12; over(poly([(x-wd/2+e,y),(x+wd/2-e,y),(x+wd/2-e,y+hh*1.9),(x-wd/2+e,y+hh*1.9)]),np.array([25,24,36],np.float32)*k*(1+.12*fn(H,W,30,2))[...,None])
    if lamp:
        for j in(-1,1):
            x0=x+j*wd*.19-wd*.1; x1=x0+wd*.2; ya=y+hh*.35; yb=y+hh*1.25; over(poly([(x0,ya),(x1,ya),(x1,yb),(x0,yb)],1),(np.array([250,168,62],np.float32)*(1+.12*fn(H,W,16,8)-(YY-ya)/(yb-ya)*.3)[...,None])*k); 
            for q in(.5,): over(poly([(x0+wd*.2*q-3,ya),(x0+wd*.2*q+3,ya),(x0+wd*.2*q+3,yb),(x0+wd*.2*q-3,yb)],.8),np.array([44,26,20],np.float32))
            over(poly([(x0,(ya+yb)/2-3),(x1,(ya+yb)/2-3),(x1,(ya+yb)/2+3),(x0,(ya+yb)/2+3)],.8),np.array([44,26,20],np.float32))
        glow(x,y+hh*.8,wd*.34,(150,72,22),.4)
    sk=wd*.16*np.sin(x*.7); rp=[(x-wd*.36+sk,y-hh*.7),(x+wd*.32+sk,y-hh*.62),(x+wd*.56,y+hh*.16),(x-wd*.56,y+hh*.16)]; t=((YY-(y-hh*.62))/(hh*.78)).clip(0,1); sl=(XX-x)/(1+.42*t); rib=.8+.35*(np.sin(sl/wd*74)>.55); over(poly(rp),np.array([34,45,74],np.float32)*k*(rib*(1.15-.4*t))[...,None])
    over(mask(lambda d:d.line([rp[0],rp[1]],fill=255,width=9),1.),np.array([74,94,136],np.float32)*k); over(mask(lambda d:d.line([rp[3],rp[2]],fill=255,width=8),1.),np.array([12,13,22],np.float32)); over(mask(lambda d:d.line([(rp[3][0],rp[3][1]-6),(rp[2][0],rp[2][1]-6)],fill=255,width=3),.8),np.array([60,78,116],np.float32)*k)
for a in((2350,1128,190,70,.9,True),(2560,1100,210,80,.86,False),(2800,1140,270,96,.9,True),(2240,1216,200,76,.95,False),(2480,1236,270,104,.95,True),(3010,1230,300,116,.8,False)): roof(*a)
# 右の茂み
hr=np.interp(np.arange(W),[2048,2120,2260,2450,2650,2850,3072],[1330,1330,1400,1392,1300,1190,1040])+jag*16
bush=(((YY-hr[None,:])/6).clip(0,1)*((XX-2030)/10).clip(0,1))[...,None]*(1-poly([(1990,1100),(2046,1100),(2046,1700),(2090,2048),(1990,2048)],2)); over(bush,np.array([9,13,18],np.float32)*(1+.25*fn(H,W,30,40))[...,None])
def rl(n,y0f,y1,L,kk,lo,hi):
    for _ in range(n):
        xx=rng.uniform(2070,3080); yy=rng.uniform(hr[int(min(xx,W-1))]+y0f,y1); leaf(xx,yy,rng.uniform(*L),rng.uniform(lo,hi),rng.uniform(*kk),(158,116,36))
for x in range(2064,3090,24):
    for _ in range(2): xx=x+rng.uniform(-14,14); leaf(xx,hr[int(np.clip(xx,0,W-1))]+rng.uniform(-6,60),rng.uniform(56,120),rng.uniform(-2.8,-.35),rng.uniform(.55,1.),(150,112,34))
rl(150,40,1700,(64,130),(.45,.8),.2,2.9)
for x,y,k,f,r in((2260,1530,1.3,False,-8),(2560,1560,1.6,True,6),(2900,1420,1.7,False,10),(2700,1760,1.9,False,-6),(2380,1800,1.7,True,8),(3000,1800,2.,True,0)): lit(LV,x,y,k,f,r)
for x,y,k,f,r,t in((2420,1500,1.15,False,-18,(.8,.84,1)),(2700,1420,1.35,True,12,(.84,.8,.98)),(2960,1250,1.4,False,30,(.66,.7,.94)),(2900,1660,1.75,True,-10,(.62,.66,.92)),(2300,1700,1.2,True,20,(.7,.74,.98))): stamp(FL,x,y,k,f,r,t)
rl(150,420,2060,(90,170),(.28,.55),.2,2.9)
for x,y,L,a in((2190,1440,130,.6),(2560,1440,130,2.3),(2820,1390,150,.8),(2560,1660,170,2.4),(3000,1500,170,2.6),(2180,1640,150,.9),(2420,1930,170,.4),(2800,1900,170,2.5)): leaf(x,y,L,a,1.05)
over(poly([(2040,1690),(2064,1760),(2110,2048),(2040,2048)],3),N.gaussian_filter(O,(2,2,0))*.75)
# 手すりの端
def pipe(p,wd):
    p=[tuple(q) for q in p]; r=wd/2
    def ln(d,o,wd): d.line([(x+o[0],y+o[1]) for x,y in p],fill=255,width=int(wd),joint="curve"); [d.ellipse((x+o[0]-wd/2,y+o[1]-wd/2,x+o[0]+wd/2,y+o[1]+wd/2),fill=255) for x,y in(p[0],p[-1])]
    over(mask(lambda d:ln(d,(0,0),wd),1.),np.array([17,11,14],np.float32)); over(mask(lambda d:ln(d,(-r*.42,-r*.42),wd*.42),1.4),np.array([118,50,26],np.float32)*(1+.35*fn(H,W,26,8)).clip(.3)[...,None]); over(mask(lambda d:ln(d,(-r*.62,-r*.62),wd*.13),1.),np.array([226,170,150],np.float32)*(1+.6*fn(H,W,20,10)).clip(.1,1.3)[...,None])
pipe([(2046,1406),(2126,1400)],30); pipe([(2046,1650),(2090,1700),(2126,1742)],30)
pipe(np.vstack([[(2044,1174)],bez((2060,1170),(2106,1164),(2130,1176),(2130,1226)),[(2130,1820)]]),40)
for x,y,L,a in((2150,1780,130,2.7),(2120,1830,120,2.2),(2160,1700,110,2.9),(2110,1900,150,1.8)): leaf(x,y,L,a,.9)
rain(2050,W,0,H,2500,.85)
# 空の明るさを、もとの絵にそろえる
q=np.median(O[60:470,1730:2040],(0,1)); p=np.median(A[60:470,2070:2600],(0,1)); print("sky",q,p)
A=A.clip(0,255); img=Image.fromarray(A.astype(np.uint8)); img.save("street5.png"); img.resize((1536,1024),Image.LANCZOS).save("street5s.png")
