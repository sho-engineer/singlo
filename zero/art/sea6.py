# 海の絵（雨の夜・朝やけ）の、鏡写しだった左右を描き直す（rain2.png, dawn1.png → *6.png 3072x2048）
import sys
exec(open("street5.py").read().split("# 絵の中から借りる品")[0])
xs=np.arange(W); ys=np.arange(H); Q=quad=None
def load(f): return np.asarray(Image.open(f+".png").convert("RGB").resize((W,H),Image.LANCZOS)).astype(np.float32)
def rowprof(O,a,b,s,q=.5): return N.gaussian_filter1d(np.quantile(O[:,a:b],q,axis=1),s,axis=0)
def ripple(O,a,b,y0,y1,hi):  # 水面の細かい筋を、高さの帯ごとに、ちがう所から借りる
    Hf=(O-N.gaussian_filter(O,(0,34,0))).clip(-40,hi); D=np.zeros_like(O); Wt=np.zeros((H,1,1),np.float32)+1e-4; y=y0; w0=b-a
    while y<y1:
        h=int(rng.integers(26,44)+(y-y0)*.03); e=np.sin(np.linspace(.05,np.pi-.05,h))[:,None,None]; row=np.concatenate([(lambda t:t[:,::-1] if rng.random()<.5 else t)(Hf[y:y+h,a:b]) for _ in range(W//w0+2)],1); o=int(rng.integers(0,w0)); r=row[:min(h,H-y),o:o+W]; D[y:y+h]+=r*e[:len(r)]; Wt[y:y+h]+=e[:len(r)]; y+=h//2
    return D/Wt
def water(R,O,a,b,HZ,r0,r1,wmin,wmax,hi):  # 水面: もとの絵の、灯りの少ない所を、縦のつながりを保って並べる
    S=O[:,a:b].copy(); q=(r0+r1)//2
    for y in range(r0,r1): n0=r0-HZ-8; z=(r0-y)%(2*n0); S[y]=O[HZ+6+(z if z<n0 else 2*n0-z),a:b] if y<q else O[min(H-1,2*r1-y),a:b]
    S=np.minimum(S,N.median_filter(S,(1,91,1))+hi); lowx=N.gaussian_filter(S,(6,60,0)); S=S-lowx*.7+lowx.mean(1,keepdims=True)*.7; D=np.zeros_like(O); Wt=np.zeros((1,W,1),np.float32)+1e-4; x=-60
    while x<W:
        w=int(rng.integers(wmin,wmax)); o=int(rng.integers(0,b-a-w)); t=S[:,o:o+w]; t=t[:,::-1] if rng.random()<.5 else t; e=np.minimum(np.arange(w),np.arange(w)[::-1])/(w*.3); e=e.clip(.01,1)[None,:,None]; x0,x1=max(0,x),min(W,x+w)
        if x1>x0: D[:,x0:x1]+=(t*e)[:,x0-x:x1-x]; Wt[:,x0:x1]+=e[:,x0-x:x1-x]
        x+=int(w*.62)
    k=((YY-HZ)/3).clip(0,1)[...,None]; return R*(1-k)+D/Wt*k
def reflect(R,x,y0,l,a,c,w=10,grow=.05,sl=0.):
    n=fn(H,W,1.6,16); n2=fn(H,W,3,5); X=x+sl*(YY-y0).clip(0)+5*np.sin(YY/9.+x); ww=w+(YY-y0).clip(0)*grow
    r=np.exp(-((XX-X)/ww)**2)*((YY>y0)&(YY<y0+l*2.4))*np.exp(-((YY-y0).clip(0)/l)**2)*(.42+.36*np.sin(YY*.55+x)+.5*n+.22*n2).clip(0,1.3)*((YY-y0)/8).clip(0,1); return R+r[...,None]*np.array(c,np.float32)*a
def lightsAt(R,pts,c,g):
    for x,y,s in pts:
        y0,y1,x0,x1=[int(v) for v in(max(0,y-10*s),min(H,y+10*s+1),max(0,x-10*s),min(W,x+10*s+1))]
        if x0<x1 and y0<y1: d=(XX[y0:y1,x0:x1]-x)**2+(YY[y0:y1,x0:x1]-y)**2; R[y0:y1,x0:x1]+=np.exp(-d/(2*s*s))[...,None]*np.array(c)*rng.uniform(.5,1)+np.exp(-d/(2*(s*3.2)**2))[...,None]*np.array(g)
def puff(R,O,box,cx,cy,kx,ky,am,flip=False,hi=90):  # 雲をひとつ、もとの絵から
    x0,y0,x1,y1=box; c=N.gaussian_filter(O[y0:y1,x0:x1],(1.2,1.2,0)); base=N.gaussian_filter1d(np.quantile(c,.3,axis=1),20,axis=0)[:,None]; c=(c-base).clip(-22,hi); h0,w0=c.shape[:2]; e=(np.sin(np.linspace(0,np.pi,w0))[None,:]**.6*np.sin(np.linspace(0,np.pi,h0))[:,None]**.6)[...,None]; c=c*e; c=c[:,::-1] if flip else c
    X0,X1,Y0,Y1=int(max(0,cx-w0*kx/2)),int(min(W,cx+w0*kx/2)),int(max(0,cy-h0*ky/2)),int(min(H,cy+h0*ky/2))
    if X0>=X1 or Y0>=Y1: return
    yy=(YY[Y0:Y1,X0:X1]-cy)/ky+h0/2; xx=(XX[Y0:Y1,X0:X1]-cx)/kx+w0/2; R[Y0:Y1,X0:X1]+=np.dstack([N.map_coordinates(c[...,q],[yy,xx],order=1,cval=0) for q in range(3)])*am
def beam(R,p,th,dark,top,posts,ph,pw):
    y=np.interp(xs,[a for a,_ in p],[b for _,b in p]); lo,hi=p[0][0],p[-1][0]; m=(((YY-y[None])/1.5).clip(0,1)*((y[None]+th-YY)/1.5).clip(0,1)*((XX>=lo)&(XX<=hi)))[...,None]; tx=(1+.2*fn(H,W,3,30))[...,None]
    R=R*(1-m)+np.array(dark,np.float32)*tx*m; hl=np.exp(-((YY-y[None]-2)/2.2)**2)*((XX>=lo)&(XX<=hi))*(.45+.5*fn(H,W,4,22)).clip(.08,1.3); R=R+hl[...,None]*np.array(top,np.float32)
    sh=np.exp(-((YY-y[None]-th)/(th*1.3)).clip(0)**2)*(YY>y[None]+th)*((XX>=lo)&(XX<=hi)); R=R*(1-.5*sh[...,None])
    for x in posts:
        yy=np.interp(x,xs,y); m=poly([(x-pw/2,yy-ph*.45),(x+pw/2,yy-ph*.45),(x+pw/2,yy+ph),(x-pw/2,yy+ph)],1.2); R=R*(1-m)+np.array(dark,np.float32)*tx*.9*m; m=poly([(x-pw/2-3,yy-ph*.52),(x+pw/2+3,yy-ph*.52),(x+pw/2+3,yy-ph*.52+9),(x-pw/2-3,yy-ph*.52+9)],1.4); R=R+m*np.array(top,np.float32)*.42; R=R+poly([(x-pw/2,yy-ph*.4),(x-pw/2+5,yy-ph*.4),(x-pw/2+5,yy+ph*.8),(x-pw/2,yy+ph*.8)],1.5)*np.array(top,np.float32)*.3; m=poly([(x-pw/2,yy+ph),(x+pw/2,yy+ph),(x+pw/2,yy+ph*3),(x-pw/2,yy+ph*3)],6); R=R*(1-.45*m)
    return R
def join(R,O,a,b,f,ytop,ybot,keep):  # まんなか a〜b は、もとの絵
    for x0,sgn in((a,-1),(b,1)):
        s=np.s_[:,x0-60:x0+60]; df=N.gaussian_filter1d(np.median(O[s],1)-np.median(R[s],1),36,axis=0).clip(-70,70); w=np.exp(-((XX[0]-x0)*sgn).clip(0)/520.)*((XX[0]-x0)*sgn>=-200); R=R+df[:,None]*w[None,:,None]
    k=((XX-a)/f).clip(0,1)*((b-XX)/f).clip(0,1); ks=((XX-a)/190).clip(0,1)*((b-XX)/(70 if ytop else 150)).clip(0,1); v=((ybot-YY)/60).clip(0,1); k=k*(1-v)+ks*v; k=k*k*(3-2*k); k=k[...,None]; k=np.maximum(k,keep); return R*(1-k)+O*k

# ================= 雨の夜
def rainy():
    global A; O=load("rain2"); a,b=1180,2044; HZ=1054
    p=rowprof(O,1200,2040,16,.45); R=np.repeat(p[:,None],W,1).astype(np.float32); sk=rowprof(O,1060,1400,60,.5); t=((YY-840)/60).clip(0,1)[...,None]; R=np.repeat(sk[:,None],W,1)*(1-t)+R*t
    sk2=sk.copy(); sk2[840:]=sk[800:840].mean(0)*np.linspace(1,1.14,H-840)[:,None]; sk2=N.gaussian_filter1d(sk2,24,axis=0); m=(YY<HZ); R[m]=np.repeat(sk2[:,None],W,1)[m]
    n=fn(H,W,60,260); R*=(1+.10*n*(YY<900))[...,None]
    for c in((560,170,900,420),): 
        for q in((420,300,1.9,1.3,.9),(2500,250,2.2,1.4,.9,True),(1010,470,1.7,1.1,.5,True),(2900,520,1.6,1.,.6),(120,560,1.4,1.,.5,True)): puff(R,O,(1060,150,1460,440),*q)
    # 遠くの岸と、丘
    def land(R,r,c0,c1):
        r=r+N.gaussian_filter1d(rng.normal(0,1,W),6)*7+N.gaussian_filter1d(np.abs(rng.normal(0,1,W)),5)*-9; m=(((YY-r[None])/2.5).clip(0,1)*(YY<HZ))[...,None]; t=((YY-r[None])/(HZ-r[None]).clip(20)).clip(0,1)[...,None]; tx=1+.10*fn(H,W,8,14)+.05*fn(H,W,2,4); return R*(1-m)+(np.array(c0)*(1-t)+np.array(c1)*t)*tx[...,None]*m,r
    R,_=land(R,np.interp(xs,[0,420,900,1300,2100,2500,3072],[960,985,1022,1040,985,975,940]),(24,40,70),(28,46,76))
    R,r=land(R,np.interp(xs,[0,1400,1700,2000,2048,2160,2300,2480,2700,2860,3072],[1060,1060,960,892,888,900,934,970,1010,1036,1056]),(16,24,42),(24,34,56))
    pts=[]
    for _ in range(330):
        x=rng.uniform(2040,2840) if rng.random()<.75 else rng.uniform(2840,3072); y=rng.uniform(900,1042) if rng.random()<.4 else rng.uniform(980,1042)
        if y>r[int(x)]+14: pts.append((x,y,rng.uniform(1.4,3.4)))
    for _ in range(90): x=rng.uniform(0,1200); pts.append((x,rng.uniform(1022,1046),rng.uniform(1.3,3)))
    lightsAt(R,pts,(236,160,84),(30,13,4))
    for _ in range(46):  # 岸の家の窓
        x=2060+780*rng.random()**1.6; y=rng.uniform(972,1026); w0=rng.uniform(5,15); h0=rng.uniform(5,9)
        if y<r[int(x)]+24: continue
        m=poly([(x,y),(x+w0,y),(x+w0,y+h0),(x,y+h0)],1.2); R=R*(1-m)+np.array([236,150,74],np.float32)*rng.uniform(.4,.95)*m
    lightsAt(R,[(2330,968,6),(2610,1004,5),(340,1010,5),(820,1026,4)],(255,206,130),(56,26,8))
    m=((YY>HZ-14)&(YY<HZ-4)&((XX>2040)&(XX<2900)))[...,None]; R=np.where(m,np.array([20,24,40],np.float32),R)
    # 水と、ぬれた岸
    R=water(R,O,1258,1428,HZ,1104,1262,120,165,20); gp=rowprof(O,1240,1850,70,.24)*np.array([.86,.92,1.06]); gn=1+.16*fn(H,W,1.6,13)+.12*fn(H,W,2.2,44)+.07*fn(H,W,34,2.2)+.10*fn(H,W,50,170); gk=((YY-1180)/50).clip(0,1)[...,None]; R=R*(1-gk)+np.repeat(gp[:,None],W,1)*gn[...,None]*gk; gs=(fn(H,W,1.3,5)-2.1).clip(0,1.6)*(YY>1200); R=R+gs[...,None]*np.array([52,66,96],np.float32)
    for x,l,aa,w in((90,90,.6,9),(340,120,.9,12),(820,110,.8,10),(610,70,.5,8),(1010,80,.4,7),(2140,90,.9,14),(2330,120,1.,13),(2480,70,.6,9),(2610,110,.9,11),(2790,70,.5,8),(2960,90,.45,8)): R=reflect(R,x,HZ+3,l*.62,aa,(230,140,66),w,.04)
    R=beam(R,[(0,1168),(600,1158),(1230,1154)],17,(17,15,22),(120,80,40),(150,560,905),34,40)
    R=beam(R,[(2036,1226),(2300,1206),(2700,1190),(3072,1184)],20,(19,14,18),(190,126,52),(2250,2560,2950),40,46)
    for x,l,aa,w,sl in((300,420,.95,17,-.01),(470,230,.4,10,0),(800,340,.75,15,.02),(1040,260,.5,11,0),(2180,240,.7,14,0),(2350,470,1.,20,.03),(2610,330,.8,16,.0),(2790,200,.45,11,0),(2990,420,.7,18,-.02)): R=reflect(R,x,1262,l*1.25,aa*1.35,(232,136,54),w*1.25,.06,sl); R=reflect(R,x+7,1262,l,aa*.35,(170,70,22),w*3,.10,sl)
    # つなぐ。もやい綱の右の端は、左の端から
    mr=O.copy(); C=1972; mx=(2*C-xs).clip(0,W-1); mr=O[:,mx]; rope=mask(lambda d:d.ellipse((1838,1222,2106,1296),fill=255),2)*((XX>=2030)[...,None]); 
    R=join(R,O,a,b,44,1,860,np.zeros((H,W,1),np.float32)); k=((XX-2030)/16).clip(0,1)[...,None]*rope; R=R*(1-k)+mr*k; k=mask(lambda d:d.ellipse((1850,1280,2094,1316),fill=255),9)*((XX>=2030)[...,None]); R*=1-.6*k
    A[:]=R
    sp=[(1110,1434,140,72),(1150,1610,120,60),(1220,1750,170,76),(1360,1656,130,62),(1400,1480,170,90),(1450,1800,140,60),(1720,1476,130,72),(1640,1690,130,60)]
    for i in range(24):
        x=rng.uniform(0,1130) if i%2 else rng.uniform(2110,W); y=1400+620*rng.random(); cx,cy,w0,h0=sp[rng.integers(len(sp))]; s=O[cy-h0//2:cy+h0//2,cx-w0//2:cx+w0//2]; s=(s-np.quantile(s,.6,axis=(0,1))).clip(0)*1.1; s=np.minimum(s,s[...,2:]*1.05); lit(s,x,y,.6+(y-1400)/760,bool(rng.integers(2)),0,(.92,1.02,1.2),4)
    m=Image.new("L",(W,H),0); d=ImageDraw.Draw(m)
    for _ in range(1500):
        x=rng.uniform(-20,1200) if rng.random()<.53 else rng.uniform(2030,W+20); y=rng.uniform(-60,HZ+40); l=rng.uniform(16,90); d.line((x,y,x-l*.10,y+l),fill=int(rng.uniform(12,62)),width=2)
    for _ in range(900): x=rng.uniform(0,1200) if rng.random()<.53 else rng.uniform(2030,W); y=rng.uniform(0,H); d.ellipse((x-1.6,y-1.6,x+1.6,y+1.6),fill=int(rng.uniform(40,170)))
    A+=N.gaussian_filter(np.asarray(m).astype(np.float32)/255,.7)[...,None]*np.array([140,166,206],np.float32); Image.fromarray(A.clip(0,255).astype(np.uint8)).save("rain6.png")

# ================= 朝やけ
def dawny():
    global A; O=load("dawn1"); a,b=1050,2040; HZ=1166
    R=np.repeat(rowprof(O,1240,2000,70,.4)[:,None],W,1).astype(np.float32)
    sky=(YY<1040); g=np.exp(-((XX-1854)/900)**2)*np.exp(-((YY-1020)/210)**2); R=np.where(sky[...,None],R*(1+.012*fn(H,W,7,160)+.02*fn(H,W,40,200))[...,None]+(g[...,None]-.45*np.exp(-((YY-1020)/210)**2)[...,None])*np.array([26,30,-10],np.float32),R)
    for q in((300,150,1.3,1.1,1.),(820,330,1.1,.9,.8,True),(2420,130,1.4,1.1,1.,True),(2860,330,1.2,1.,.9),(60,420,1.,.8,.8,True),(2260,400,.9,.7,.6),(620,80,1.,.8,.9,True),(2980,90,1.1,.9,.9,True)): puff(R,O,(1640,0,2040,480),*q)
    for q in((420,560,1.5,.9,.5),(2700,620,1.7,.8,.5,True),(960,640,1.2,.7,.4,True),(2300,760,1.4,.6,.4)): puff(R,O,(1240,40,1660,330),*q)
    # 山なみと、町
    def land(R,r,c0,c1,am=5):
        r=r+N.gaussian_filter1d(rng.normal(0,1,W),14)*am*3; m=(((YY-r[None])/3).clip(0,1)*(YY<HZ))[...,None]; t=((YY-r[None])/(HZ-r[None])).clip(0,1)[...,None]; return R*(1-m)+(np.array(c0)*(1-t)+np.array(c1)*t)*(1+.03*fn(H,W,6,30))[...,None]*m
    R=land(R,np.interp(xs,[0,200,420,700,1000,2048,2230,2480,2700,2900,3072],[1010,1052,1022,1066,1040,1052,1066,1024,1062,1036,1064]),(170,122,150),(150,118,156)); R=land(R,np.interp(xs,[0,300,700,1100,2040,2160,2400,2800,3072],[1096,1112,1090,1108,1090,1112,1120,1098,1110]),(122,98,142),(112,94,140),3)
    pts=[]
    for _ in range(420): x=rng.uniform(0,1080) if rng.random()<.5 else rng.uniform(2030,W); pts.append((x,rng.uniform(1112,1158),rng.uniform(1.2,2.8)))
    lightsAt(R,pts,(104,66,24),(14,7,1))
    m=((YY>HZ-9)&(YY<HZ+1))[...,None]; R=np.where(m,R*.0+np.array([84,70,116],np.float32),R)
    R=water(R,O,1090,1400,HZ,1384,1530,170,280,46)
    for x,l,aa,w in((210,120,.55,13),(520,190,.8,16),(820,130,.5,12),(2150,200,.7,18),(2440,170,.7,15),(2720,130,.55,13),(2960,180,.6,14)): R=reflect(R,x,HZ+4,l,aa,(120,84,10),w,.05)
    R=beam(R,[(0,1452),(520,1470),(1100,1486)],26,(44,34,48),(200,120,64),(230,640,985),38,46)
    R=beam(R,[(2030,1440),(2420,1448),(2760,1462),(3072,1456)],24,(44,34,48),(210,130,64),(2210,2560,2890),38,42)
    for x,l,aa,w,sl in((230,330,.7,20,0),(500,470,.95,26,.01),(790,250,.5,16,0),(2200,420,.8,24,.02),(2470,520,.95,28,0),(2740,280,.55,18,0),(2990,420,.75,22,-.02)): R=reflect(R,x,1520,l,aa,(134,88,8),w,.05,sl)
    keep=np.zeros((H,W,1),np.float32); mr=O[:,(2*1957-xs).clip(0,W-1)]; R=join(R,O,a,b,46,0,940,keep)
    k=mask(lambda d:d.ellipse((1846,1414,2068,1488),fill=255),2)*(((XX-2026)/12).clip(0,1))[...,None]; R=R*(1-k)+mr*k
    # 島の右のすそ
    r=np.interp(xs,[2020,2048,2110,2170,2210],[1094,1094,1108,1136,1166]); m=(((YY-r[None])/3).clip(0,1)*(YY<HZ)*((XX-2022)/24).clip(0,1)*(XX<2210))[...,None]; R=R*(1-m)+np.median(O[1100:1125,2020:2044],(0,1))*(1+.05*fn(H,W,5,9))[...,None]*m; lightsAt(R,[(rng.uniform(2050,2170),rng.uniform(1126,1158),rng.uniform(1.6,3)) for _ in range(20)],(150,100,44),(20,10,2))
    A[:]=R; Image.fromarray(A.clip(0,255).astype(np.uint8)).save("dawn6.png")
rainy(); dawny()
a=Image.new("RGB",(1536,2060)); a.paste(Image.open("rain6.png").resize((1536,1024),Image.LANCZOS),(0,0)); a.paste(Image.open("dawn6.png").resize((1536,1024),Image.LANCZOS),(0,1034)); a.save("v9/sea.png")
