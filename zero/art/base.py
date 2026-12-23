import numpy as np
from PIL import Image,ImageOps
im=Image.open("ref.png").convert("RGB")
def ext(c): 
    m=ImageOps.mirror(c); o=Image.new("RGB",(c.width*3,c.height)); o.paste(m,(0,0)); o.paste(c,(c.width,0)); o.paste(m,(c.width*2,0)); return o
p1=im.crop((2,0,508,1024)).resize((512,1024),Image.LANCZOS); p2=im.crop((518,0,1020,1024)).resize((512,1024),Image.LANCZOS); im.crop((1028,0,1536,1024)).save("p3.png")
ext(p1).save("street0.png"); ext(p2).save("room0.png")
R="../rpg-app/public/rpg/"
for n in("dawn","rain"):
    a=Image.open(R+f"stage-{n}.webp").convert("RGB"); a=a.resize((1024,round(a.height*1024/a.width)),Image.LANCZOS); print(a.size); a=a.crop((6,0,1018,a.height)).resize((1024,2048),Image.LANCZOS); ext(a).save(n+"0.png")
