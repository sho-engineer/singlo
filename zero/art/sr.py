import sys; src=open("../up/sr.py").read().split("for n in sys.argv")[0].replace('"m/','"../up/m/'); exec(src)
for n in("street2","room4"): sr(Image.open(n+".png")).save(n+"x4.png")
p=Image.open("p3.png").convert("RGB"); sr(p.crop((30,380,440,790))).save("pairx4.png"); 
