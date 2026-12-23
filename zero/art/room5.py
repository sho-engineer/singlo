# 店内の絵の、鏡写しのつなぎ目を直す（room4x4.png → room5.png 3072x2048）
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as N
rng=np.random.default_rng(5); W,H=3072,2048
src=Image.open("room4x4.png").convert("RGB").resize((W,H),Image.LANCZOS); O=np.asarray(src).astype(np.float32); A=O.copy()
rain=np.asarray(Image.open("rain2.png").convert("RGB").resize((2304,1536),Image.LANCZOS)).astype(np.float32)
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
def soft(m,s): return N.gaussian_filter(m.astype(np.float32),s)[...,None]
def poly(pts,s=1.2):
    m=Image.new("L",(W,H),0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts],fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(s))).astype(np.float32)[...,None]/255
def over(a,b,m): return a*(1-m)+b*m
def samp(a,y,x): return np.dstack([N.map_coordinates(a[...,c],[y,x],order=1,mode="nearest") for c in range(3)])
def wood(w,h,k=1.,vert=True):
    n=N.gaussian_filter(rng.normal(0,1,(h,w)),(60,1.2) if vert else (1.2,60)); n/=n.std(); m=N.gaussian_filter(rng.normal(0,1,(h,w)),(140,12) if vert else (12,140)); m/=m.std(); return (np.array([62,38,31],np.float32)*(1+.16*n+.16*m)[...,None]*k)
# 手前の品（これは動かさない）
props=np.maximum.reduce([poly([(1325,1330),(1420,1290),(1930,1318),(1942,1335),(1938,1500),(1885,1570),(1340,1542),(1325,1500)]),poly([(1125,1385),(1155,1368),(1240,1368),(1282,1385),(1274,1540),(1250,1556),(1160,1556),(1140,1535),(1100,1520),(1082,1480),(1086,1440),(1130,1420)]),poly([(1100,1610),(1390,1555),(1430,1625),(1610,1615),(1690,1580),(1715,1575),(2010,1625),(2006,1665),(1960,1815),(1910,1810),(1700,1780),(1705,1815),(1400,1868),(1385,1855),(1340,1750),(1160,1790),(1140,1770),(1098,1640)])])

# --- ランプ（右の1つだけにする）
cx=1158; L=O[0:310,980:1340].copy(); xs=np.arange(980,1340); mir=O[0:310,np.clip(2*cx-xs,0,W-1)]; k=np.clip((xs-1030)/16,0,1)[None,:,None]; L=mir*(1-k)+L*k
def lampmask(s=1.6):
    half=[(0,-6),(26,-6),(28,46),(38,58),(60,66),(60,82),(92,98),(124,130),(148,172),(165,218),(170,246),(158,262),(120,280),(70,290),(0,293)]
    m=Image.new("L",(360,310),0); ImageDraw.Draw(m).polygon([(178+a,b) for a,b in half]+[(178-a,b) for a,b in half[::-1]],fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(s))).astype(np.float32)[...,None]/255
LM=lampmask(); Image.fromarray(np.dstack([L,LM*255]).clip(0,255).astype(np.uint8)).save("lamp1.png")

# --- 壁と窓
wall=O.copy()
z=np.s_[0:470,690:1330]; w=O[0:470,30:670].copy(); w*=.92
m=np.zeros((H,W),np.float32); m[0:470,712:1334]=1; big=A.copy(); big[z]=w; A=over(A,big,soft(m,10))
beam=wood(640,60,.42,False); beam[-5:]*=.4; beam[-9:-6]*=1.5
# 傾いた枠を、まっすぐに
u=np.abs(XX-1024); k=np.clip(1-u/262,0,1); T=[330,385,432,972,1000,1062]; yy=YY.copy(); so=[330-0*k,385-58*k,432-53*k,972+17*k,1000+24*k,1062+0*k]
for i in range(5):
    s=(YY>=T[i])&(YY<T[i+1]); f=(YY-T[i])/(T[i+1]-T[i]); yy=np.where(s,so[i]*(1-f)+so[i+1]*f,yy)
st=samp(O,yy,XX); m=np.zeros((H,W),np.float32); m[440:1058,738:1310]=1; A=over(A,st,soft(m,2))
# 外の景色: 予告の港の絵から、鏡写しでない所だけを使う
x0,x1,y0,y1=780,1269,432,973; c=Image.fromarray(rain.astype(np.uint8)).crop((1050,335,1532,869)).resize((x1-x0,y1-y0),Image.LANCZOS); v=np.asarray(c).astype(np.float32)*1.18+np.array([4,8,16])
def streaks(h,w,n,a=60):
    o=np.zeros((h,w),np.float32)
    for _ in range(n):
        x=rng.integers(0,w); y=rng.integers(-60,h); l=int(rng.integers(12,90)); o[max(0,y):y+l,x:x+int(rng.integers(1,3))]+=rng.uniform(.15,1)
    for _ in range(n//2): x=rng.integers(0,w-4); y=rng.integers(0,h-6); r=rng.integers(2,4); o[y:y+r+1,x:x+r]+=rng.uniform(.4,1)
    return N.gaussian_filter(o,.7)[...,None]*np.array([.78,.9,1.08],np.float32)*a
v+=streaks(v.shape[0],v.shape[1],420,70); sh=np.ones(v.shape[:2],np.float32); sh[:16]*=np.linspace(.35,1,16)[:,None]; sh[:,:12]*=np.linspace(.4,1,12); v*=sh[...,None]; A[y0:y1,x0:x1]=v
u0,u1=214,378; p=np.asarray(Image.fromarray(rain.astype(np.uint8)).crop((900,60,1389,60+u1-u0))).astype(np.float32)*1.05+np.array([4,8,16]); p+=streaks(*p.shape[:2],150,80); A[u0:u1,x0:x1]=p
def rail(a,b,c,d,vert):
    t=wood(c-a,d-b,.5,vert); 
    if vert: t[:,:3]*=1.7; t[:,-4:]*=.35
    else: t[:3]*=1.7; t[-4:]*=.35
    A[b:d,a:c]=t
rail(744,186,780,980,True); rail(1269,186,1305,980,True); rail(736,180,1313,214,False); rail(780,378,1269,432,False)
# --- 写真
ph=np.asarray(Image.open("dawn1.png").convert("RGB").resize((2304,1536),Image.LANCZOS).crop((800,520,1500,1000)).resize((226,155),Image.LANCZOS)).astype(np.float32); g=ph.mean(2,keepdims=True); ph=(ph*.35+g*np.array([.72,.6,.5]))*.62
fr=np.array([150,112,92],np.float32)*(1+.10*N.gaussian_filter(rng.normal(0,1,(187,258)),2)[...,None]*2.5); fr=fr*np.linspace(1.05,.86,187)[:,None,None]; fr[16:171,16:242]=ph; fr[14:16,14:244]*=.5; f=Image.fromarray(fr.clip(0,255).astype(np.uint8)); f=f.convert("RGBA").rotate(-1.6,Image.BICUBIC,expand=True)
m=np.zeros((H,W),np.float32); m[30:252,1905:2192]=1; big=A.copy(); t=O[258:480,2200:2487]; w2=wood(287,222,.60)*(np.linspace(.7,.85,222)[:,None,None]); w2[:,70:74]*=.35; w2[:,190:194]*=.4; big[30:252,1905:2192]=w2; A=over(A,big,soft(m,6))
im=Image.fromarray(A.clip(0,255).astype(np.uint8)); s=Image.new("L",(W,H),0); s.paste(f.getchannel("A"),(1926,56)); A*=1-.55*(np.asarray(s.filter(ImageFilter.GaussianBlur(9))).astype(np.float32)/255)[...,None]; im=Image.fromarray(A.clip(0,255).astype(np.uint8)); im.paste(f,(1918,46),f); d=ImageDraw.Draw(im)
for x,y in((1988,54),(2110,57)): d.ellipse((x-9,y-9,x+9,y+9),fill=(38,22,18)); d.ellipse((x-7,y-8,x+5,y+4),fill=(150,60,44)); d.ellipse((x-4,y-6,x,y-2),fill=(236,170,140))
A=np.asarray(im).astype(np.float32)

# --- 階段: 下の道場へおりていく
FL=1290; X0,X1,Y0,Y1=2302,2643,250,FL; fx0,fx1,fy0,fy1=2424,2522,640,800
a=np.zeros((Y1-Y0,X1-X0,3),np.float32); yy2,xx2=np.mgrid[Y0:Y1,X0:X1].astype(np.float32); gl=np.exp(-(((xx2-2473)/150)**2+((yy2-760)/210)**2))
def quad(pts): m=Image.new("L",((X1-X0)*3,(Y1-Y0)*3),0); ImageDraw.Draw(m).polygon([((x-X0)*3,(y-Y0)*3) for x,y in pts],fill=255); return np.asarray(m.resize((X1-X0,Y1-Y0),Image.LANCZOS)).astype(np.float32)[...,None]/255
base=np.array([44,25,19],np.float32); tex=wood(X1-X0,Y1-Y0,1,True)/np.array([62,38,31])
def lit(k,c=(150,78,30)): return base*k*tex+gl[...,None]*np.array(c,np.float32)*tex
a=over(a,lit(.55,(120,58,22)),quad([(X0,Y0),(X1,Y0),(fx1,fy0),(fx0,fy0)]))                       # 天井
SL=lambda t:(X0+(fx0-X0)*t, FL+(fy1-FL)*t); SR=lambda t:(X1+(fx1-X1)*t, FL+(fy1-FL)*t)
a=over(a,lit(.8,(150,80,32)),quad([(X0,Y0),(fx0,fy0),(fx0,fy1),(X0,Y1)])); a=over(a,lit(.7,(140,72,28)),quad([(X1,Y0),(fx1,fy0),(fx1,fy1),(X1,Y1)]))
for j in range(1,5):  # 壁の板の線（奥へ集まる）
    t=j/5
    for x,f0 in((X0,fx0),(X1,fx1)):
        ya=Y0+(Y1-Y0)*t; yb=fy0+(fy1-fy0)*t; a*=1-.45*quad([(x,ya-3),(f0,yb-1),(f0,yb+1),(x,ya+3)])
far=np.array([246,176,92],np.float32)*(1+.05*tex); a=over(a,far*(.72+.35*np.clip((yy2-fy0)/(fy1-fy0),0,1)[...,None]),quad([(fx0,fy0),(fx1,fy0),(fx1,fy1),(fx0,fy1)]))
a=over(a,np.ones_like(a)*np.array([120,40,34]),quad([(fx0+4,fy0+4),(fx1-4,fy0+4),(fx1-4,fy0+44),(fx0+4,fy0+42)])); a*=1-.5*quad([(2472,fy0+4),(2475,fy0+4),(2475,fy0+44),(2472,fy0+44)])
a=over(a,np.ones_like(a)*np.array([30,17,14]),quad([(fx0-6,fy0-6),(fx1+6,fy0-6),(fx1+6,fy0),(fx0-6,fy0)])); 
for q in([(fx0-6,fy0-6),(fx0,fy0-6),(fx0,fy1),(fx0-6,fy1)],[(fx1,fy0-6),(fx1+6,fy0-6),(fx1+6,fy1),(fx1,fy1)]): a=over(a,np.ones_like(a)*np.array([40,22,17]),quad(q))
n=10; ts=[1-(1-i/n)**1.0*1 for i in range(n+1)]; ts=[(1/(1-.72*(i/n)) -1)/(1/(1-.72)-1) for i in range(n+1)]; ts=[1-t for t in ts][::-1]
for i in range(n):  # 段。手前ほど広い
    l0,l1,r0,r1=SL(ts[i]),SL(ts[i+1]),SR(ts[i]),SR(ts[i+1]); q=[l0,r0,r1,l1]; c=np.array([92,54,34],np.float32)*(.62+.10*i)*tex+gl[...,None]*np.array([150,84,34]); a=over(a,c,quad(q)); hgt=l0[1]-l1[1]
    a=over(a,np.ones_like(a)*np.array([18,10,9]),quad([(l0[0],l0[1]),(r0[0],r0[1]),(r0[0],r0[1]-hgt*.20),(l0[0],l0[1]-hgt*.20)])*.9)
    a=over(a,np.ones_like(a)*np.array([255,190,110]),quad([(l1[0],l1[1]+hgt*.05),(r1[0],r1[1]+hgt*.05),(r1[0],r1[1]+hgt*.14),(l1[0],l1[1]+hgt*.14)])*(.28+.05*i))
hr=[(X0,760),(fx0,705)]; a=over(a,np.ones_like(a)*np.array([24,14,11]),quad([(X0,776),(fx0,711),(fx0,706),(X0,756)])); a=over(a,np.ones_like(a)*np.array([214,140,74]),quad([(X0,760),(fx0,707),(fx0,705),(X0,755)])*.7)
a+=gl[...,None]*np.array([34,16,4]); a*=(1-.45*np.clip((330-(yy2-0))/90,0,1))[...,None]
# 通路の壁・柱・はば木・床（先に敷いて、その上に階段の穴を開ける）
src_w=A[430:900,1935:2262].copy(); src_w=src_w*.72; big=A.copy()
for x in range(2190,W,327): 
    w3=min(327,W-x); big[1030:FL,x:x+w3]=src_w[100:100+FL-1030,:w3]
m=np.zeros((H,W),np.float32); m[1040:FL+20,2196:]=1; m[1040:1075,2790:]=0; A=over(A,big,soft(m,3))
for a0,a1 in((2272,2304),(2641,2670)): A[1000:FL,a0:a1]=np.repeat(A[960:1000,a0:a1].mean(0,keepdims=True),FL-1000,0)*(1+.05*N.gaussian_filter(rng.normal(0,1,(FL-1000,a1-a0)),(14,1))[...,None]*6)
rl=wood(W,24,.6,False); rl[:3]*=2.1; rl[-4:]*=.3
for a0,a1 in((1690,2272),(2670,W)): A[1052:1076,a0:a1]=rl[:,a0:a1]; A[1076:1088,a0:a1]*=np.linspace(.5,1,12)[:,None,None]
bb=wood(W-2196,34,.55,False); bb[:3]*=2.0; bb[-5:]*=.35; keep=A[FL-34:FL,2272:2670].copy(); A[FL-34:FL,2196:]=bb; A[FL-34:FL,2272:2670]=keep
vx,vy=2300.,560.; fy=np.arange(FL,H).astype(float); fd=(fy-vy); U=(XX[FL:H]-vx)/fd[:,None]; dep=700./fd[:,None]+0*U
nn=N.gaussian_filter(rng.normal(0,1,(900,1400)),(16,.8)); nn/=nn.std(); gr=N.map_coordinates(nn,[(dep*900)%899,(U*330+700)%1399],order=1); idx=np.floor(U/.155); tone=np.sin(idx*12.9898)*43758.5453; tone=(tone-np.floor(tone)); fr0=U/.155-idx; ln=np.minimum(fr0,1-fr0)*.155*fd[:,None]
FLR=np.array([62,35,27],np.float32)*(.78+.34*tone+0.085*gr)[...,None]; FLR*=1-.72*np.exp(-(ln/2.4)**2)[...,None]
Lg=np.exp(-(((XX[FL:H]-2473-(YY[FL:H]-FL)*.10)/(170+(YY[FL:H]-FL)*.35))**2))*np.exp(-(YY[FL:H]-FL)/330.); lg2=np.exp(-(((XX[FL:H]-2960)/330)**2+((YY[FL:H]-1560)/260)**2)); FLR=FLR*(.62+1.5*Lg+.75*lg2)[...,None]+(Lg[...,None]*np.array([78,38,12])+lg2[...,None]*np.array([34,15,4]))*(1+.10*gr)[...,None]
FLR*=(1-.5*np.exp(-(YY[FL:H]-FL)/16.)*(1-np.exp(-((XX[FL:H]-2473)/165)**8)))[...,None]; FLOOR=np.zeros_like(A); FLOOR[FL:H]=FLR
m=np.zeros((H,W),np.float32); m[FL:H,2150:]=1; A=over(A,FLOOR,soft(m,1)*(YY>=FL)[...,None])
m=np.zeros((H,W),np.float32); 
# のれんと、ソファの上のふちより下は残す
nor=poly([(2300,262),(2636,262),(2634,484),(2530,488),(2526,488),(2526,262),(2522,262),(2522,488),(2420,492),(2416,484),(2411,262),(2408,262),(2406,484),(2307,487)],1.0)
sofa=poly([(1850,1054),(2060,1068),(2270,1053),(2400,1053),(2428,1096),(2500,1096),(2560,1090),(2640,1078),(2720,1070),(2720,1300),(1850,1300)],1.2)
big=A.copy(); big[Y0:Y1,X0:X1]=a; dm=np.zeros((H,W),np.float32); dm[Y0:Y1,X0:X1]=1; dm=dm[...,None]*(1-nor); A=over(A,big,dm)

# --- ソファの背: 破れのない4枚の張り地から、1本のゆるい曲線で全体を張り直す
xs=np.arange(W); T0=1518
TOP=lambda x:1097-17*((np.asarray(x,float)-1536)/1536)**2
# 壁を、ソファのうしろまで下ろす（奥のもう1台の背もたれは消す）
for x0,x1 in((0,1335),(1690,2196)):
    r=A[960:1030,x0:x1][::-1] if x0 else np.concatenate([A[960:1030,x0:735],A[960:1030,60:660]*.8],1)[::-1]; r=r[:70]; y=1038; t=A.copy(); t[y:y+len(r),x0:x1]=r*.8; m=np.zeros((H,W),np.float32); m[y+4:y+len(r),x0:x1]=1; A=over(A,t,soft(m,2))
sm=[((355,395),(535,562)),((535,562),(680,710)),((680,710),(845,850)),((845,850),(1062,1068))]  # 元の張り地の、左右の縫い目（上端, 下端）
edge_y=lambda c0,c1: np.interp(np.arange(c0,c1)-1850,[355,535,680,845,950,1062],[1108,1106,1097,1084,1080,1088])
gy=np.arange(1070,1345); big=A.copy(); al=np.zeros((H,W),np.float32); seams=[]; x=-60.; order=[1,0,2,0,1,2,1,0,2,1,0,1,2,0,2,1,0,2,1,0,2,1]; ws=[176,190,168,184,172,192,178,186,170,182,190,174,180,188,172,184,178,190,176,182,180,180]; n=0
while x<W: seams.append((x,x+ws[n],order[n])); x+=ws[n]; n+=1
fan=lambda X,f:X+(X-1536)*.022*f
tops=np.zeros(W)
for a0,a1,p in seams:
    (l0,l1),(r0,r1)=sm[p]; c0,c1=1850+l0,1850+r0; ey=edge_y(c0,c1); 
    lo,hi=int(max(0,min(a0,fan(a0,1))-4)),int(min(W,max(a1,fan(a1,1))+4)); X=np.arange(lo,hi)[None]+np.zeros((len(gy),1)); f=np.clip((gy-1090)/430,0,1)[:,None]; L0,R0=fan(a0,f),fan(a1,f); U=(X-L0)/(R0-L0)
    ty=TOP(X)+5*np.abs(2*U.clip(0,1)-1)**7; sl=1850+l0+(l1-l0)*np.clip((gy-1100)/340,0,1)[:,None]; sr=1850+r0+(r1-r0)*np.clip((gy-1100)/340,0,1)[:,None]; sx=sl+3+(sr-sl-6)*U.clip(0,1); sy=gy[:,None]-ty+np.interp(sx,np.arange(c0,c1),ey)
    px=samp(O,sy,sx); ins=(U>=0)&(U<1); cov=np.clip((gy[:,None]-ty+1)/2.2,0,1)*ins; big[1070:1345,lo:hi]=np.where(ins[...,None],px,big[1070:1345,lo:hi]); al[1070:1345,lo:hi]=np.maximum(al[1070:1345,lo:hi],cov)
SEAM=[a for a,_,_ in seams[1:]]
for a0 in SEAM:
    f=np.clip((YY[1070:T0]-1090)/430,0,1); d=XX[1070:T0]-fan(a0,f); big[1070:T0]*=1-.66*np.exp(-(d/3.6)**2)[...,None]; big[1070:T0]*=1-.22*np.exp(-(d/16)**2)[...,None]; big[1070:T0]+=(np.exp(-((d-6)/2.2)**2)*np.clip((1230-YY[1070:T0])/130,0,1)*26)[...,None]*np.array([1.5,.7,.55])
steam=np.clip((O[...,2]-50)/150,0,1)*((XX>1165)&(XX<1325)&(YY>1150)&(YY<1385)); steam=N.gaussian_filter(steam,1.1)
AISLE=A.copy(); SE=2222.; edgeR=SE+6*np.clip((YY-1090)/430,0,1)-26*np.clip((1140-YY)/50,0,1)**2; ENDS=np.clip(edgeR-XX,0,1.6)/1.6
sh=np.exp(-np.clip(edgeR-XX,0,None)/22.); big*=(1-.45*sh)[...,None]; big+=(np.exp(-((edgeR-XX-9)/3.)**2)*np.clip((1400-YY)/300,0,1)*(YY>1085))[...,None]*np.array([70,28,18],np.float32)
A=over(A,big,al[...,None]*(1-props)*(YY<1345)[...,None]*ENDS[...,None]); 

# --- 背もたれの下と、テーブルの奥
band=np.zeros((H,W),np.float32); big=A.copy(); ref=N.gaussian_filter1d(N.median_filter(A[1262:1300].mean(0),(61,1)),14,axis=0); ref=np.minimum(ref,np.array([78,24,30])); n=N.gaussian_filter(rng.normal(0,1,(T0-1300,W)),(26,1.6)); n/=n.std()
f=np.linspace(0,1,T0-1300)[:,None,None]; big[1300:T0]=ref[None]*(1-.62*f)*(1+.10*n)[...,None]
for x in SEAM: big[1300:T0]*=1-.6*np.exp(-((XX[1300:T0]-fan(x,np.clip((YY[1300:T0]-1090)/430,0,1)))/4)**2)[...,None]
tt=samp(O,np.clip(1650+(np.arange(T0,1660)-T0)*.55,1650,1728)[:,None]+np.zeros((1,W)),np.repeat(np.interp(xs,[0,1535,1536,3071],[330,760,2330,2600])[None]+30*np.sin(xs/47.)[None],1660-T0,0)); big[T0:1660]=tt*np.linspace(.42,1,1660-T0)[:,None,None]
big[T0-3:T0+5]*=.35
bm=np.clip((YY-1301)/40,0,1); bm=bm*bm*(3-2*bm)*np.clip((1640-YY)/40,0,1); 
# 反射の灯り: 縦の光を、左右対称でない間隔で
gl=np.zeros((H,W),np.float32)
for x,k,wd in((262,.5,16),(742,.9,20),(1052,1.,22),(2222,.8,18),(2330,.45,12)): gl+=k*np.exp(-((XX-x-4*np.sin(YY/11.))/wd)**2)*np.exp(-((YY-1690)/95)**2)*(.55+.45*np.sin(YY/6.+x)**2)
A=over(A,big,bm[...,None]*(1-props)*np.where(YY<T0,ENDS,1)[...,None])
# 折り返しの灯りの並びを消す（となりの暗い板でおおう）
for a0,a1,off in((940,1090,-330),(1976,2160,330)):
    m=np.zeros((H,W),np.float32); m[1560:1880,a0:a1]=1; A=over(A,np.roll(O,-off,1),soft(m,14)*(1-props)*np.clip((1835-YY)/30,0,1)[...,None])
gl*=np.clip(1+.9*N.gaussian_filter(rng.normal(0,1,(H,W)),(1.2,9))*6,0,2.2)
A+=(steam*(1-props[...,0]))[...,None]*(np.array([205,176,180])-A)*.62
A+=gl[...,None]*np.array([120,64,22],np.float32)*(1-props)*np.clip((YY-T0)/40,0,1)[...,None]
# --- テーブルの手前のふち: とがった谷を、ゆるい弧に
def edge():  # 金色のふちの高さを実測
    r=[]
    for x in range(W): c=O[1780:1940,x]; q=c[:,0]-c[:,2]; q=N.gaussian_filter1d(q,3); r.append(1780+np.argmax(q*(np.arange(160)>0)))
    return np.array(r,float)
u=np.minimum(np.abs(xs-1024),np.abs(xs-2048)).astype(float); E=np.interp(u,[0,40,120,260,400,512],[1828,1834,1856,1886,1897,1899])*1.; TT=np.full(W,1896.)+6*np.cos((xs-1536)/W*np.pi*2)*-1
gy=np.arange(1500,2048).astype(np.float32); ys=np.zeros((548,W),np.float32); st=np.where((xs>1090)&(xs<2015),np.interp(xs,[1090,1160,1385,1410,1700,1720,1960,2015],[1775,1792,1862,1868,1815,1786,1815,1670]),1600)
for x in range(W): ys[:,x]=np.interp(gy,[1500,min(st[x],E[x]-14),TT[x],TT[x]+52,2047],[1500,min(st[x],E[x]-14),E[x],E[x]+52,2047])
xg=np.repeat(xs[None].astype(np.float32),548,0); C=samp(A,ys,xg); A[1500:]=C
for a0,b0 in((880,560),(1905,2240)):  # とがっていた所のふちに、となりのなめらかなふちを重ねる
    m=np.zeros((H,W),np.float32); m[1868:1962,a0:a0+288]=1; A=over(A,np.roll(A,a0-b0,1),soft(m,12))
ye=np.arange(H).astype(float); xe=1960+400*np.sqrt(np.clip(1-((ye-1600)/296)**2,0,1)); xe=np.where(ye<1600,2360-74*np.clip(1-(ye-1516)/62,0,1)**2.4,xe); xe=np.where(ye<1518,0,xe); TE=np.clip(xe[:,None]-XX,0,1.5)/1.5*(YY<1897)
yb=np.interp(np.arange(W),xe[1600:1897][::-1],ye[1600:1897][::-1]); yb=np.where(np.arange(W)<1960,1896,yb); yb=np.where(np.arange(W)>xe.max(),0,yb)
right=np.zeros((H,W),np.float32); right[1500:,1960:]=1; F2=A.copy(); F2[1500:]=np.where((XX[1500:]>2150)[...,None],AISLE[1500:],FLOOR[1500:])
shd=N.gaussian_filter(((XX<xe.max()+10)&(XX>1700)&(YY>1560)).astype(np.float32),(26,46)); F2*=(1-.72*shd)[...,None]
rim=((YY>=yb[None]-1)&(YY<yb[None]+54)&(XX<xe.max())); rt=wood(W,H-1500,.52,False)
TX=np.roll(O,-270,1); q=(np.clip((XX-2090)/50,0,1)*np.clip((YY-1610)/60,0,1))[...,None]; N2=over(F2,over(A,TX,q),TE[...,None]); N2[1500:]=np.where((rim&(TE<.5))[1500:,:,None],rt*(1-.55*np.clip((YY[1500:]-yb[None])/54,0,1))[...,None],N2[1500:])
dl=np.abs(YY-yb[None]); gz=np.exp(-(dl/3.2)**2)*(.55+.45*np.sin(XX/9.)*np.sin(XX/23.))*(XX<xe.max())+np.exp(-((XX-xe[:,None])/3.)**2)*((YY>1530)&(YY<1760))*.45; N2+=np.clip(gz,0,1)[...,None]*np.array([210,130,48],np.float32)
mm=np.clip((XX-1985)/40,0,1)[...,None]*(YY>=1517)[...,None]; A=over(A,N2,mm*(1-props))
# 椅子は、もとの形で手前に戻す
st0=np.zeros((H,W),np.float32)
for cx0,rx,ry,cy in((1024,205,130,2064),(2048,248,190,2078),(0,248,190,2078)): st0=np.maximum(st0,np.clip((1-np.sqrt(((XX-cx0)/rx)**2+((YY-cy)/ry)**2))*60,0,1))
A=over(A,O,N.gaussian_filter(st0,1)[...,None])
m=poly([(1332,1066),(1400,1066),(1420,1094),(1332,1094)],1); A=over(A,np.ones_like(A)*np.array([24,16,17],np.float32),m)
# --- ランプの光と、ランプ本体
g=np.exp(-(((XX-1158)/330)**2+((YY-250)/300)**2)); A*=(1+.42*g)[...,None]; A+=g[...,None]*np.array([26,13,3]); A[0:310,980:1340]=over(A[0:310,980:1340],L,LM)
im=Image.fromarray(A.clip(0,255).astype(np.uint8)); im.save("room5.png"); im.crop((560,0,1500,2048)).save("v9/a1.png"); im.crop((1750,900,3072,2048)).save("v9/a2.png"); im.resize((1800,1200),Image.LANCZOS).save("v9/a.png")
