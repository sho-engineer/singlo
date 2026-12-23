import torch,numpy as np
from PIL import Image,ImageFilter,ImageDraw,ImageFont
net=torch.jit.load("../models/big-lama.pt",map_location="cpu").eval()
def lama(im,m):
    a=torch.from_numpy(np.asarray(im).astype(np.float32)/255).permute(2,0,1)[None]; b=torch.from_numpy((np.asarray(m)>20).astype(np.float32))[None,None]
    with torch.no_grad(): r=net(a,b)[0].permute(1,2,0).numpy()
    return Image.fromarray((r.clip(0,1)*255).astype(np.uint8))
k=1.536
def fill(im,shapes):
    m=Image.new("L",im.size,0); d=ImageDraw.Draw(m)
    for s in shapes:
        if s[0]=="e": d.ellipse([v*k for v in s[1:]],fill=255)
        elif s[0]=="p": d.polygon([(x*k,y*k) for x,y in s[1]],fill=255)
        else: d.rectangle([v*k for v in s],fill=255)
    z=im.copy(); z.paste((0,0,0),(0,0),m.point(lambda v:255 if v>20 else 0)); return lama(z,m),m
if __name__=="__main__":
    st=Image.open("street0.png")
    st,_=fill(st,[("p",[(150,205),(306,180),(306,240),(152,254)]),("p",[(814,205),(970,180),(970,240),(816,254)]),(700,54,736,96),(28,54,64,96)])
    st.save("street1.png")
    ro=Image.open("room0.png")
    ro,_=fill(ro,[("e",60,10,246,224),(0,10,54,165),(0,190,122,340),(145,212,160,232),(128,236,234,358),
      ("e",728,10,912,224),(812,212,826,232),(790,236,912,358),(666,188,792,340),(545,190,666,340),(508,212,524,232),(612,88,724,170),
      (30,420,238,512),(236,380,316,514),(700,420,908,512),(904,380,990,514),
      ("p",[(8,520),(100,510),(200,505),(310,515),(300,590),(230,612),(110,606),(10,585)]),("p",[(672,520),(780,510),(870,505),(985,515),(975,590),(890,612),(780,606),(680,585)])])
    ro.save("room1.png")
    for n,ss in(("dawn",[(695,240,770,372),(668,315,705,362),(24,240,100,372),(715,372,755,460),(620,418,720,424)]),("rain",[("p",[(140,480),(178,470),(275,640),(270,667),(225,667),(150,520)]),("p",[(520,470),(485,475),(400,660),(420,667),(465,667),(530,500)]),("p",[(800,480),(835,470),(945,667),(890,667),(810,520)]),("p",[(270,667),(330,515),(400,667)]),("p",[(950,667),(990,530),(1000,530),(1000,667)])])):
        im=Image.open(n+"0.png"); s,m=fill(im.resize((1536,1024),Image.LANCZOS),ss)
        im.paste(s.resize(im.size,Image.LANCZOS),(0,0),m.resize(im.size).filter(ImageFilter.GaussianBlur(4))); im.save(n+"1.png")
