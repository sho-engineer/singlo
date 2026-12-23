# 描き直した海の絵を書き出す（rain6.png, dawn6.png → webp と depths.js）
import re,base64,numpy as np
from PIL import Image
Z="../rpg-app/zero/"
for n,q in(("rain",76),("dawn",80)):
    Image.open(n+"6.png").resize((2304,1536),Image.LANCZOS).save(Z+"img/"+n+".webp",quality=q,method=6)
    g=np.asarray(Image.open(Z+"img/"+n+"-d.png").resize((96,64),Image.BOX))[...,0]; b=base64.b64encode(g.tobytes()).decode(); p=Z+"depths.js"; s=open(p).read(); s=re.sub(r'("'+n+r'": ")[^"]*',lambda m:m[1]+b,s); open(p,"w").write(s)
