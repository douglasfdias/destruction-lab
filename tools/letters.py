# brush letters for the Soco Supremo: 完全破壊 (kanzen hakai, total destruction), ゴ (rumble) and ドォン (boom). Font: Yuji Boku, SIL OFL 1.1, (c) 2021 The Yuji Project Authors
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F=sys.argv[1]; S=256; rng=np.random.default_rng(7); T='完全破壊ゴドォン'; out=Image.new('L',(S*4,S*2))
def blur(a,r): return np.asarray(Image.fromarray(np.uint8(np.clip(a,0,1)*255)).filter(ImageFilter.GaussianBlur(r)),float)/255
for i,c in enumerate(T):
    n=S*2; im=Image.new('L',(n,n)); d=ImageDraw.Draw(im); f=ImageFont.truetype(F,int(n*.86)); b=d.textbbox((0,0),c,font=f,stroke_width=9); d.text(((n-b[0]-b[2])/2,(n-b[1]-b[3])/2),c,font=f,fill=255,stroke_width=9,stroke_fill=255)
    a=np.asarray(im,float)/255; edge=blur(rng.random((n,n)),3); edge=(edge-edge.mean())/edge.std()                    # ragged edge
    dry=np.repeat(rng.random((n,1)),n,1)*.6+np.asarray(Image.fromarray(np.uint8(rng.random((n,24))*255)).resize((n,n),Image.BICUBIC),float)/255*.4   # dry bristles
    m=np.clip((blur(a,2.2)+edge*.05-.5)*6+.5,0,1); k=blur(rng.random((n,n)),26); k=(k-k.min())/np.ptp(k); m*=1-np.clip((dry-.62)*5,0,1)*np.clip((k-.55)*4,0,1)*.9
    for _ in range(26):                                                                                               # drops of ink
        y,x=rng.integers(20,n-20,2); r=rng.random()**3*9+1.5
        if blur(a,18)[y,x]>.05: yy,xx=np.ogrid[:n,:n]; m=np.maximum(m,np.clip(r-np.hypot(yy-y,xx-x),0,1))
    out.paste(Image.fromarray(np.uint8(m*255)).resize((S,S),Image.LANCZOS),((i%4)*S,(i//4)*S))
w=Image.new('RGBA',out.size,(255,255,255,0)); w.putalpha(out); w.save('letters.webp',quality=80,method=6)
