import os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT=os.environ["OUT"]; os.makedirs(OUT+'/img',exist_ok=True)
FB='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(s):
    try: return ImageFont.truetype(FB,s)
    except Exception: return ImageFont.load_default()
def art(seed,w=800,h=500,base=(8,47,73),acc=(34,211,238)):
    r=random.Random(seed); im=Image.new('RGB',(w,h),base); d=ImageDraw.Draw(im,'RGBA')
    for y in range(h):
        k=y/h; d.line([(0,y),(w,y)],fill=(int(base[0]+(acc[0]-base[0])*k*.35),int(base[1]+(acc[1]-base[1])*k*.35),int(base[2]+(acc[2]-base[2])*k*.35),255))
    for i in range(9):
        y=h*0.55+i*h*0.05; amp=6+i*2; ph=r.random()*6
        pts=[(x,y+math.sin(x/70+ph)*amp) for x in range(0,w+10,10)]
        d.line(pts,fill=(acc[0],acc[1],acc[2],40+i*10),width=2)
    for i in range(r.randint(5,9)):
        x=r.randint(0,w); y=r.randint(0,int(h*.5)); s=r.randint(30,120)
        d.ellipse([x-s,y-s,x+s,y+s],outline=(acc[0],acc[1],acc[2],50),width=1)
    for i in range(14):
        x=r.randint(0,w); d.line([(x,0),(x+r.randint(-60,60),h)],fill=(255,255,255,10),width=1)
    return im.filter(ImageFilter.GaussianBlur(0.6))
pal=[((8,47,73),(34,211,238)),((30,27,75),(129,140,248)),((6,78,59),(52,211,153)),((67,20,7),(251,146,60)),((49,10,101),(192,132,252)),((12,74,110),(56,189,248)),((22,78,99),(45,212,191)),((55,65,81),(148,163,184))]
for i,(n) in enumerate(['knowledge','production','cid','hr','design']):
    b,a=pal[i]; art(10+i,base=b,acc=a).save(f'{OUT}/img/card-{n}.jpg',quality=85)
for i in range(12):
    b,a=pal[i%len(pal)]; art(100+i,base=b,acc=a).save(f'{OUT}/img/h{i+1:02d}.jpg',quality=82)
art(7,400,300,(3,18,40),(14,116,144)).save(f'{OUT}/img/bg-ocean.jpg',quality=85)
def wm(size,bg,fg,text,fs):
    im=Image.new('RGBA',size,bg); d=ImageDraw.Draw(im); f=font(fs); w=d.textlength(text,font=f); d.text(((size[0]-w)/2,(size[1]-fs)/2-4),text,fill=fg,font=f); return im
wm((2246,559),(2,8,19,255),(255,255,255,255),'ACME MARINE',190).convert('RGB').save(f'{OUT}/img/logo-acme.png')
wm((700,174),(0,0,0,0),(255,255,255,255),'ACME MARINE',62).save(f'{OUT}/img/logo-acme-alpha.png')
wm((200,200),(30,64,175,255),(255,255,255,255),'AM',90).convert('RGB').save(f'{OUT}/img/acme_catamarans_logo.jpg')
# ship: generated stylised catamaran, same canvas size as the original
W,H=239,364; S=4; im=Image.new('RGBA',(W*S,H*S),(0,0,0,0)); d=ImageDraw.Draw(im)
def P(pts): return [(x*S,y*S) for x,y in pts]
d.polygon(P([(112,10),(118,10),(126,250),(40,258),(60,170)]),fill=(244,247,250,255),outline=(160,174,190,255))
d.polygon(P([(122,40),(205,292),(130,296)]),fill=(236,241,246,255),outline=(160,174,190,255))
for k in range(1,6):
    d.line(P([(112+k*0,10),(60+k*10,170+k*13)]),fill=(200,210,222,255),width=S)
d.polygon(P([(36,262),(130,262),(130,270),(36,270)]),fill=(15,33,92,255))
d.line(P([(115,8),(115,262)]),fill=(70,80,95,255),width=3*S)
d.polygon(P([(8,298),(232,292),(220,330),(24,334)]),fill=(248,250,252,255),outline=(120,134,150,255))
d.polygon(P([(20,318),(224,314),(222,322),(24,326)]),fill=(14,23,42,255))
d.polygon(P([(60,282),(190,280),(184,296),(70,298)]),fill=(30,41,59,255))
d.rectangle([24*S,332*S,38*S,350*S],fill=(30,41,59,255))
f=font(11*S); d.text((84*S,300*S),'ACME',fill=(255,255,255,255),font=f)
im.resize((W,H),Image.LANCZOS).save(f'{OUT}/acme_catamaran_real.png')
print('ok')
