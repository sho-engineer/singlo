import onnxruntime as o,numpy as np
from PIL import Image
s=o.InferenceSession("../models/depth_anything_vitl14.onnx",providers=["CPUExecutionProvider"]); i=s.get_inputs()[0]; print(i.name,i.shape)
for n,f in(("street","street2"),("room","room4"),("dawn","dawn1"),("rain","rain2")):
    im=Image.open(f+".png").convert("RGB")
    try: r=im.resize((1008,672),Image.LANCZOS); a=((np.asarray(r)/255-[.485,.456,.406])/[.229,.224,.225]).astype(np.float32).transpose(2,0,1)[None]; d=s.run(None,{i.name:a})[0].squeeze()
    except Exception as e: print(str(e)[:200]); raise
    d=(d-d.min())/(d.max()-d.min()); np.save("d-"+n+".npy",d); Image.fromarray((d*255).astype(np.uint8)).save("d-"+n+".png")
