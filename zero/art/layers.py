from clean import *
import numpy as np
from scipy import ndimage as N
OUT="../rpg-app/zero/img/"; import os; os.makedirs(OUT,exist_ok=True)
for n,f,R in(("street","street2",47),("room","room4",27),("dawn",None,0),("rain",None,0)):
    d=np.load("d-"+n+".npy"); D=Image.fromarray((d*65535).astype(np.uint16).astype(np.int32)).convert("F").resize((768,512),Image.BICUBIC); d=np.asarray(D)/65535
    if not f:
        d=N.gaussian_filter(d,3); Image.fromarray(np.dstack([d*255,d*255,d*0]).clip(0,255).astype(np.uint8)).save(OUT+n+"-d.png",optimize=True); continue
    if n=="room":  # things we walk up to are flat: one depth each
        def flat(x0,y0,x1,y1,q=.5): s=np.s_[int(y0/2):int(y1/2),int(x0/2):int(x1/2)]; d[s]=np.quantile(d[s],q)
        flat(665,40,930,335); flat(660,362,832,548); flat(930,15,1100,130); flat(1130,100,1340,520)
    lo=N.minimum_filter(d,R); near=(d-lo)>.045; near=N.binary_dilation(near,iterations=1)
    im=Image.open(f+".png").convert("RGB"); m=Image.fromarray((near*255).astype(np.uint8)).resize(im.size,Image.NEAREST).filter(ImageFilter.MaxFilter(5)); z=im.copy(); z.paste((0,0,0),(0,0),m); bg=Image.composite(lama(z,m),im,m.filter(ImageFilter.GaussianBlur(1)))
    bd=np.where(near,lo,d); bd=N.minimum_filter(bd,3); bd=N.gaussian_filter(bd,1.2)
    rng=N.maximum_filter(d,5)-N.minimum_filter(d,5); e=((rng-.02)/.05).clip(0,1)
    bg.save(n+"-bg.png"); bg.save(OUT+n+"-bg.webp",quality=80,method=6); Image.fromarray(np.dstack([d*255,bd*255,e*255]).clip(0,255).astype(np.uint8)).save(OUT+n+"-d.png",optimize=True)
