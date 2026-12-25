import numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageOps
im=Image.open('Johann_Sebastian_Bach.jpg').convert('L')
def cm(p,n=12):
    q=[p[-1],*p,p[0],p[1]];o=[]
    for a,b,c,e in zip(q,q[1:],q[2:],q[3:]):
        for i in range(n):
            t=i/n;o.append(tuple(.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-e[k])*t*t+(3*b[k]-a[k]-3*c[k]+e[k])*t**3) for k in(0,1)))
    return o
wig=cm([(660,62),(590,48),(500,75),(430,140),(385,220),(352,320),(340,400),(345,500),(362,570),(385,662),(425,682),(520,665),(700,730),(860,670),(915,640),(945,560),(958,440),(935,320),(900,210),(850,120),(770,62),(710,48)])
coat=cm([(420,670),(310,725),(230,800),(190,900),(230,980),(370,1040),(540,1090),(690,1108),(840,1090),(1010,1040),(1140,970),(1175,880),(1110,780),(1010,705),(900,660),(700,640)])
def mask(p):
    m=Image.new('L',im.size,0);ImageDraw.Draw(m).polygon(p,fill=255);return m
a=np.asarray(im,float)/255; w=np.asarray(mask(wig),bool); c=np.asarray(mask(coat),bool)&~w
fine=a-np.asarray(im.filter(ImageFilter.GaussianBlur(26)),float)/255
face=np.asarray(mask(cm([(560,200),(690,165),(810,190),(850,300),(862,450),(840,590),(780,690),(690,705),(590,662),(535,560),(520,400)])).filter(ImageFilter.GaussianBlur(9)),float)/255
g=np.clip((a-.1)/.78+fine*(.5+1.9*(1-face))-.16*(1-face),0,1)**(.85+.25*(1-face))                       # face and wig
soft=np.asarray(im.filter(ImageFilter.GaussianBlur(3)),float)/255
k=np.clip(  .40+(soft-.12)*1.9,.24,1)                 # the dark coat opened up so that its folds print
b=np.where(w,g,np.where(c,k,1)); m=w|c
S=640/1066; size=(round(1376*S),round(1786*S))
B=Image.fromarray((b*255).astype('uint8')).resize(size,3); M=Image.fromarray((m*255).astype('uint8')).resize(size,3)
W,H=1920,800; sheet=Image.new('L',(W,H),200); ox,oy=round(960-690*S),14-round(45*S)
halo=Image.new('L',(W,H),0); halo.paste(M,(ox,oy)); d=ImageDraw.Draw(halo)
stone=[(870,644),(1050,644),(1066,662),(1130,662),(1130,680),(1108,692),(1108,752),(1140,772),(1140,800),(780,800),(780,772),(812,752),(812,692),(790,680),(790,662),(854,662)]
d.polygon(stone,fill=255)
sheet.paste(255,(0,0),halo.filter(ImageFilter.MaxFilter(21)))
yy=np.tile(np.linspace(225,120,W//5)[None,:],(1,1)); 
st=Image.new('L',(W,H),215); sd=ImageDraw.Draw(st)
for x in range(780,1141): sd.line([(x,600),(x,800)],fill=int(235-125*((x-780)/360)**1.3))
sd.rectangle([780,680,1140,692],fill=60); sd.rectangle([780,752,1140,772],fill=60); sd.rectangle([850,644,1070,662],fill=95)
sm=Image.new('L',(W,H),0); ImageDraw.Draw(sm).polygon(stone,fill=255); sheet.paste(st,(0,0),sm)
sheet.paste(B,(ox,oy),M)
fig=Image.new('L',(W,H),0); fig.paste(M,(ox,oy)); ImageDraw.Draw(fig).polygon(stone,fill=255)
sheet.save('bachsrc.png'); fig.save('bachfig.png'); halo.filter(ImageFilter.MaxFilter(21)).save('bachhalo.png')
ImageOps.invert(sheet).point(lambda v:min(255,int(v*1.0))).save('bachneg.png')
