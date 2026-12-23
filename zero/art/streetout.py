# 描き直した坂道の絵を書き出す（street5.png → street.webp と depths.js の street）
import re,base64,numpy as np
from PIL import Image
Z="../rpg-app/zero/"; w=2560; a=np.asarray(Image.open("street5.png").resize((w,w*2//3),Image.LANCZOS)).astype(np.float32); x=np.linspace(0,1536,w); k=1-.28*np.clip((460-x)/460,0,1)-.22*np.clip((x-1160)/376,0,1)
Image.fromarray((a*k[None,:,None]).astype(np.uint8)).save(Z+"img/street.webp",quality=76,method=6)
g=np.asarray(Image.open(Z+"img/street-d.png").resize((96,64),Image.BOX))[...,0]; b=base64.b64encode(g.tobytes()).decode(); p=Z+"depths.js"; s=open(p).read(); s=re.sub(r'("street": ")[^"]*',lambda m:m[1]+b,s); open(p,"w").write(s)
