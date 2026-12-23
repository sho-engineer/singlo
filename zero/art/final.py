exec(open("props2.py").read().split("# --- 道場")[0])
from scipy import ndimage as N
import base64
for n,f,w,q in(("street","street2x4.png",2560,76),("room","room4x4.png",3072,78),("dawn","dawn1.png",2304,80),("rain","rain2.png",2304,76)):
    im=Image.open(f).convert("RGB").resize((w,w*2//3),Image.LANCZOS)
    if n=="street":  # the far sides fall into shadow
        a=np.asarray(im).astype(np.float32); x=np.linspace(0,1536,w); k=1-.55*np.clip((500-x)/420,0,1)-.5*np.clip((x-1180)/300,0,1); im=Image.fromarray((a*k[None,:,None]).astype(np.uint8))
    sv(im,n,q)
r4=Image.open("room4x4.png").convert("RGB"); c=r4.crop((660*4,30*4,932*4,335*4)); A=Image.new("L",c.size,0); ImageDraw.Draw(A).rectangle((30,30,c.width-30,c.height-30),fill=255); c.putalpha(A.filter(ImageFilter.GaussianBlur(12))); sv(c,"clock",84)
# pair
p=Image.open("pair-cut.png"); a=np.array(p); al=a[...,3]; lb,n=N.label(al>90); k=np.argmax(np.bincount(lb.ravel())[1:])+1; keep=N.binary_dilation(lb==k,iterations=6); al=al*keep
h=int(p.height*.60); a=a[:h]; al=al[:h].astype(np.float32); Y,X=np.mgrid[0:h,0:p.width]; al*=((X<p.width*.925)|(Y<h*.8)); 
al=np.where(al<70,0,((al-70)/150*255).clip(0,255)); a[...,3]=al.astype(np.uint8); im=Image.fromarray(a); bb=im.getbbox(); im=im.crop((bb[0],bb[1],bb[2],h)); print("pair",im.size); im=im.resize((im.width*1000//im.height,1000),Image.LANCZOS); sv(im,"pair",86)
# parapet in front of them
w,h=1536,300; n0=N.gaussian_filter(rng.normal(0,1,(h,w)),(6,14)); n0/=n0.std(); n1=N.gaussian_filter(rng.normal(0,1,(h,w)),1.2); n1/=n1.std(); base=np.array([66,52,74],np.float32)*(1+.10*n0+.07*n1)[...,None]; yy=np.arange(h)[:,None,None]/h; base*=1.25-1.0*yy
top=np.exp(-((np.arange(h)-10)/9)**2)[:,None,None]; base+=top*np.array([190,118,88])*(1+.18*n0)[...,None]; 
for x in range(160,1536,330): base[24:,x:x+5]*=.45; base[24:,x+5:x+8]*=1.3
al=np.clip((np.arange(h)-3-2*np.sin(np.arange(1)))/3,0,1)[:,None]*np.ones((1,w)); im=Image.fromarray(np.dstack([base.clip(0,255),al*255]).astype(np.uint8)); sv(im,"wall",82)
# lolo
l=Image.open(R+"lolo.webp").convert("RGBA"); sv(l,"lolo",88); a=np.array(l); m=np.asarray(Image.open("lm.png"))>0; lb,n=N.label(m); m2=np.zeros_like(m); 
for i,s in enumerate(N.find_objects(lb)):
    hh=s[0].stop-s[0].start; ww=s[1].stop-s[1].start; ar=(lb[s]==i+1).sum()
    if 30<hh<60 and 12<ww<40 and ar>.6*hh*ww: m2|=lb==i+1; print("eye",s)
m2=N.binary_dilation(m2,iterations=5); sm=N.gaussian_filter(m2.astype(float),1.5)[...,None]; a[...,:3]=a[...,:3]*(1-sm)+np.array([24,18,20])*sm; sv(Image.fromarray(a),"lolo-off",88)
# group photo
ph=Image.new("RGB",(840,600)); ph.paste(Image.open("dawn1.png").convert("RGB").crop((1000,560,2400,1560)).resize((840,600),Image.LANCZOS))
def put(n,x,y,h,flip=False):
    c=Image.open(R+n+".webp").convert("RGBA"); c=c.resize((c.width*h//c.height,h),Image.LANCZOS); c=c.transpose(0) if flip else c; ph.paste(c,(x-c.width//2,y),c)
put("noboru",120,70,900); put("hibiki",250,150,820,True); put("riku",395,110,850); put("kanade",520,165,800); put("ai",640,190,780); put("mio",748,180,790)
a=np.asarray(ph).astype(np.float32); g=a.mean(2,keepdims=True); a=(a*.55+g*.45)*np.array([1.05,.93,.78])+np.array([22,16,14]); Y,X=np.mgrid[0:600,0:840]; fl=np.exp(-(((X-752)/70)**2+((Y-255)/82)**2)); a+=fl[...,None]*np.array([255,226,180])*1.2; ph=Image.fromarray(a.clip(0,255).astype(np.uint8))
fr=Image.new("RGB",(920,680),(222,208,182)); fr.paste(ph,(40,34)); a=np.asarray(fr).astype(np.float32)*(1+rng.normal(0,.018,(680,920,1))); fr=Image.fromarray(a.clip(0,255).astype(np.uint8)); d=ImageDraw.Draw(fr,"RGBA"); d.line((0,560,120,680),fill=(120,98,76,120),width=3); d.rectangle((0,0,919,679),outline=(120,96,70,160),width=5); sv(fr,"photo",82)
# remote
S=4; r=Image.new("RGBA",(150*S,58*S)); d=ImageDraw.Draw(r); d.rounded_rectangle((4,10,150*S-6,58*S-8),34,fill=(10,8,9,255)); d.rounded_rectangle((4,2,150*S-6,50*S),32,fill=(52,45,46,255),outline=(150,112,74,255),width=4); d.rounded_rectangle((22,16*S,46*S,34*S),10,fill=(14,24,24,255),outline=(8,8,8,255),width=4); d.text((85*1.6,25*S),"-- --",font=ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",40),fill=(126,226,196,255),anchor="mm")
for i in range(6): x=(56+(i%3)*22)*S; y=(9+(i//3)*17)*S; d.rounded_rectangle((x,y,x+17*S,y+12*S),12,fill=(206,190,162,255),outline=(70,52,42,255),width=3)
d.rounded_rectangle((122*S,9*S,141*S,38*S),14,fill=(150,42,34,255),outline=(60,20,18,255),width=3); r=r.rotate(8,expand=True,resample=Image.BICUBIC); sv(r.resize((r.width*2//3,r.height*2//5),Image.LANCZOS),"remote",88)
# cast
for n in("hero_f","shihan","riku","ai","hibiki","kanade","noboru","mio","mute","noise","sing_f","spark"):
    c=Image.open(R+n+".webp").convert("RGBA"); k=min(1,900/c.height); sv(c.resize((int(c.width*k),int(c.height*k)),Image.LANCZOS),n,82)
d=Image.open("dojo.png").convert("RGB"); a=np.asarray(d).astype(np.float32); a[206:570,652:884]*=.62; sv(Image.fromarray(a.astype(np.uint8)),"dojo",84)
o={}
for n in("street","room","dawn","rain","dojo"): g=np.asarray(Image.open(OUT+n+"-d.png").resize((96,64),Image.BOX))[...,0]; o[n]=base64.b64encode(g.tobytes()).decode()
import json; open("../rpg-app/zero/depths.js","w").write("// 絵の各点の奥行き（96×64。0 = いちばん遠い、255 = 手前）。final.py が書き出す\nexport default "+json.dumps(o,indent=0)+";\n")
