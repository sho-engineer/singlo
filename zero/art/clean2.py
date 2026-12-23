from clean import *
import numpy as np
def crop(im,box,shapes,up=2):
    b=[round(v*k/8)*8 for v in box]; c=im.crop(b); c=c.resize((c.width*up,c.height*up),Image.LANCZOS); m=Image.new("L",c.size,0); d=ImageDraw.Draw(m)
    for s in shapes: d.polygon([((x*k-b[0])*up,(y*k-b[1])*up) for x,y in s],fill=255)
    z=c.copy(); z.paste((0,0,0),(0,0),m); r=lama(z,m); r=Image.composite(r,c,m.filter(ImageFilter.GaussianBlur(3))); im.paste(r.resize((b[2]-b[0],b[3]-b[1]),Image.LANCZOS),b[:2])
ro=Image.open("room1.png")
T=[[(8,520),(100,508),(200,505),(312,513),(302,590),(230,610),(110,606),(10,585)],[(680,520),(780,508),(870,505),(992,513),(980,590),(890,610),(780,606),(684,585)]]
crop(ro,(0,498,320,667),T[:1]); crop(ro,(672,498,1000,667),T[1:])
a=np.array(ro).astype(np.float32); K=lambda v:round(v*k)
def wall(x0,x1,y0,y1,src,dx=0):  # planks are vertical: continue them downwards from the clean part above
    X0,X1,Y0,Y1,Y=map(K,(x0,x1,y0,y1,src)); n=Y1-Y0; per=Y0-Y; idx=np.arange(n)%(2*per); idx=np.where(idx<per,Y0-1-idx,Y+idx-per); new=a[idx,X0+K(dx):X0+K(dx)+X1-X0]
    w=np.ones((n,X1-X0,1),np.float32); f=10; w[:,:f]*=np.linspace(0,1,f)[None,:,None]; w[:,-f:]*=np.linspace(1,0,f)[None,:,None]; w[:f]*=np.linspace(0,1,f)[:,None,None]; w[-8:]*=np.linspace(1,0,8)[:,None,None]
    new=new*np.linspace(1,.8,n)[:,None,None]; a[Y0:Y1,X0:X1]=a[Y0:Y1,X0:X1]*(1-w)+new*w
wall(612,908,186,341,92); wall(544,622,216,341,92,78); wall(0,236,186,341,92)
ro=Image.fromarray(a.astype(np.uint8)); ro.save("room2.png")
st=Image.open("street1.png")
crop(st,(140,170,316,264),[[(150,206),(300,184),(303,232),(152,249)]]); crop(st,(806,170,982,264),[[(816,206),(966,184),(969,232),(818,249)]]); st.save("street2.png")
rn=Image.open("rain1.png"); o=rn.resize((1536,1024),Image.LANCZOS); q=o.copy()
crop(q,(225,490,440,667),[[(262,667),(318,515),(350,515),(408,667)],[(408,640),(440,640),(440,667),(405,667)]]); crop(q,(890,490,1000,667),[[(930,667),(985,515),(1000,515),(1000,667)]])
d=np.abs(np.asarray(q).astype(int)-np.asarray(o)).max(2)>2; m=Image.fromarray((d*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).resize(rn.size).filter(ImageFilter.GaussianBlur(4)); rn.paste(q.resize(rn.size,Image.LANCZOS),(0,0),m); rn.save("rain2.png")
