# bakes the fists from a distance field: smooth skin, creases and shading in vertex colours. mm, right hand, knuckles toward -z, thumb at -x, back of the hand up
import numpy as np, base64, json, sys
from skimage.measure import marching_cubes
import fast_simplification as fs
V=lambda *a:np.array(a,float)
def smin(a,b,k): h=np.clip(k-np.abs(a-b),0,None)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def cone(p,a,b,r1,r2):   # capsule with changing radius
    ba=b-a; t=np.clip(((p-a)@ba)/(ba@ba),0,1); return np.linalg.norm(p-a-t[...,None]*ba,axis=-1)-(r1+(r2-r1)*t)
def ell(p,c,r): q=(p-c)/r; k=np.linalg.norm(q,axis=-1); return (k-1)*min(r)
def rbox(p,c,h,r): q=np.abs(p-c)-(np.array(h)-r); return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
# joints: knuckle, middle joint, last joint, tip
F=[]
for x,ky,kz,r,L in [(-31,12,-43,11.6,1.0),(-10.2,16,-47,12,1.06),(10.8,13.5,-44.5,11.4,1.0),(30,7,-38.5,10.2,.86)]:
    k=V(x,ky,kz); a=V(x*.96,ky-38*L,kz-8); b=V(x*.93,ky-47*L,kz+19*L); c=V(x*.92,ky-32*L,kz+30*L); F.append((k,a,b,c,r))
T=[V(-22,-9,26),V(-41,-21,3),V(-40,-37,-25),V(-13,-43,-46)]
def finger(p,i,g=0):
    k,a,b,c,r=F[i]; r=r+g
    d=cone(p,k,a,r*1.03,r*.94); d=smin(d,cone(p,a,b,r*.99,r*.9),3); d=smin(d,cone(p,b,c,r*.9,r*.8),3)
    d=smin(d,np.linalg.norm(p-k-V(0,1.5,1.5),axis=-1)-r*1.1,6)                         # knuckle
    return smin(d,np.linalg.norm(p-a-V(0,-.5,-1.2),axis=-1)-r*.98,4)
def thumb(p,g=0):
    d=cone(p,T[0],T[1],17+g,12.4+g); d=smin(d,cone(p,T[1],T[2],11.4+g,10.2+g),5); d=smin(d,np.linalg.norm(p-T[2]-V(-1.5,0,-1),axis=-1)-(11.2+g),4)
    return smin(d,cone(p,T[2],T[3],10.6+g,9+g),3)
def palm(p,g=0):
    d=rbox(p,V(0,-3,-8),(38+g,18+g,40+g),15); d=smin(d,cone(p,V(0,-3,20),V(0,-1,64),27+g,24.5+g),22)
    d=smin(d,cone(p,V(27,-14,-12),V(17,-10,34),15+g,14+g),12)
    for i in range(4): d=smin(d,cone(p,F[i][0]+V(0,-1,2),V(F[i][0][0]*.42,11,38),7.5+g,3+g),7)       # tendons
    return d
def hand(p,g=0,kf=1.6):
    f=finger(p,0,g)
    for i in 1,2,3: f=smin(f,finger(p,i,g),kf)
    d=smin(palm(p,g),f,6)
    return smin(d,thumb(p,g),3.2)
def mesh(f,lo,hi,h,n,col):
    ax=[np.arange(a,b+h,h) for a,b in zip(lo,hi)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float64)
    D=np.concatenate([f(s) for s in np.array_split(P,12)],0); v,t,_,_=marching_cubes(D,0,spacing=(h,)*3); v+=np.array(lo)
    if len(t)>n: v,t=fs.simplify(v.astype(np.float32),t.astype(np.uint32),target_count=n); v=v.astype(float)
    e=.7; N=np.stack([f(v+e*np.eye(3)[i])-f(v-e*np.eye(3)[i]) for i in range(3)],-1); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (fn*N[t[:,0]]).sum()<0: t=t[:,::-1]
    return v,t,N,np.clip(col(v,N,f),0,1)
def ao(v,N,f):
    s=0;w=0
    for d,k in ((2.5,1),(5,.8),(10,.6),(18,.35)): s=s+k*np.clip((d-f(v+N*d))/d,0,1); w+=k
    return np.clip(1-1.25*s/w,.12,1)[:,None]
OUT={}
def put(name,m,scale=1e-3):
    v,t,N,c=m; assert len(v)<65536
    q=np.round(v*50).astype('<i2'); b=lambda a:base64.b64encode(a.tobytes()).decode()
    OUT[name]=[b(q),b(np.round(N*127).astype('i1')),b(np.round(c*255).astype('u1')),b(t.astype('<u2'))]; print(name,len(v),len(t))
def lerp(a,b,k): return a+(b-a)*k
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))[:,None]
lin=lambda h:(np.array([int(h[i:i+2],16) for i in (0,2,4)])/255.)**2.2
# --- bare hand: skin, redder on the knuckles; boxer's tape round the palm and the wrist
SK,RED,DK,TP,TD=lin('e6b48e'),lin('d98468'),lin('8a4a35'),lin('f4efe2'),lin('b9ae98')
def bands(p):   # tape: slanted turns, each one a small step
    s=p[...,2]+p[...,0]*.16+p[...,1]*.1; return s
def tape(p):
    s=bands(p); u=((s+200)/11.5)%1; base=np.minimum(palm(p,0),smin(palm(p),thumb(p),3)+3)
    d=palm(p,1.6)-1.5*np.minimum(u,(1-u)*4); lo=-22-s; hi=s-90
    return smax(smax(d,lo,2),hi,2)
def bare(p): return np.minimum(hand(p),tape(p))
def cbare(v,N,f):
    a=ao(v,N,f); isT=(tape(v)<hand(v)-.05)[:,None]
    kn=np.min([np.linalg.norm(v-F[i][0]-V(0,6,-4),axis=1) for i in range(4)],0); pj=np.min([np.linalg.norm(v-F[i][1]-V(0,0,-8),axis=1) for i in range(4)],0)
    s=lerp(SK,RED,(1-smooth(4,17,np.minimum(kn,pj)))*.6); s=lerp(DK*s*1.6,s,np.clip(a*1.15,0,1))
    u=((bands(v)+200)/11.5)%1; t=lerp(TD,TP,np.clip(a,0,1))*(1-.3*(1-smooth(0,.13,u))[:,:])
    return np.where(isT,t,s)
put('bare',mesh(bare,(-68,-68,-74),(56,36,84),1.4,12000,cbare))
# forearm with a real taper and muscle; runs back to the sleeve
def arm(p):
    q=p.copy(); q[...,1]*=1.12
    d=cone(q,V(0,-1,56),V(2,-4,300),24.5,47); d=smin(d,ell(q,V(-17,3,165),(29,27,80)),20); d=smin(d,ell(q,V(17,-10,180),(29,29,85)),20)
    return smin(d,cone(q,V(-7,19,70),V(-12,28,150),4,3),10)
def carm(v,N,f): a=ao(v,N,f); return lerp(DK*SK*1.6,SK,np.clip(a*1.1,0,1))
put('arm',mesh(arm,(-60,-60,60),(60,54,250),4,2600,carm))
OR,OD=lin('ff8a2a'),lin('8f3f0c')
def sleeve(p):  # rolled up: two fat turns and loose cloth
    r=np.hypot(p[...,0],(p[...,1]+4)*1.05); a=np.arctan2(p[...,1],p[...,0]); z=p[...,2]
    t1=np.hypot(r-52,z-232-3*np.sin(a*2))-10; t2=np.hypot(r-55,z-252-3*np.sin(a*3+1))-11.5; w=2.2*np.sin(a*5+z*.05)+1.8*np.sin(z*.11+a*2)
    b=np.maximum(np.abs(r-(56+(z-250)*.07+w))-4,246-z); return smin(smin(t1,t2,2),b,5)
put('sleeve',mesh(sleeve,(-110,-110,214),(110,110,640),7,5000,lambda v,N,f:lerp(np.full(3,.3),np.ones(3),np.clip(ao(v,N,f)*1.1,0,1))))
# --- the machine glove: the same hand in thick rubber, with armour cut from its own shape so it follows every finger
def rub(p): return hand(p,2.6,1.2)
RB=lin('3a3f47')
put('rub',mesh(rub,(-74,-74,-80),(62,42,84),2.0,7000,lambda v,N,f:RB*np.clip(ao(v,N,f)*1.1,.15,1)))
def seg(p,a,b,r,g,t0,t1,front,rnd=2.2):   # plate over a finger bone, between t0 and t1 of it, on the side it faces
    ba=b-a; t=((p-a)@ba)/(ba@ba); L=np.linalg.norm(ba); n=np.array(front,float); n/=np.linalg.norm(n)
    d=cone(p,a,b,r+g,r*.94+g); return smax(smax(d,(np.abs(t-(t0+t1)/2)-(t1-t0)/2)*L,rnd),2.5-((p-(a+t[...,None]*ba))@n),rnd)
def yel(p):
    d=smax(smax(smax(palm(p,7.2),-(p[...,1]-1.5),4),-26-p[...,2]-abs(p[...,0])*.12,3.5),p[...,2]-37,3.5)      # back of the hand
    d=np.maximum(d,-(np.maximum(np.abs(p[...,0]-1)-1.1,14-p[...,1])))                                           # seam
    for i in range(4):
        k,a,b,c,r=F[i]; d=np.minimum(d,seg(p,k,a,r,6.2,.34,.8,(0,.1,-1))); d=np.minimum(d,seg(p,a,b,r*.96,6,.3,.85,(0,-1,-.2)))
    d=np.minimum(d,seg(p,T[1],T[2],12,6.4,.12,.76,(-1,.35,-.1))); return np.minimum(d,seg(p,T[2],T[3],10.4,6,.3,.82,(-.3,-.55,-1)))
YL,YD=lin('ffb21c'),lin('6e3d04')
put('yel',mesh(yel,(-84,-84,-90),(74,54,60),1.8,9000,lambda v,N,f:lerp(YD,YL,np.clip(np.minimum(ao(v,N,f),ao(v,N,rub)+.25)*1.1,0,1))))
def stl(p):    # steel: a dome over each knuckle and each finger joint, thumb joint too
    d=np.full(p.shape[:-1],1e3)
    for i in range(4):
        k,a,b,c,r=F[i]; o=k+V(0,2.5,-2); e=smax(np.linalg.norm(p-o,axis=-1)-(r+9.2),(p-o)@V(0,-.707,.707)+1,3); d=np.minimum(d,e)
        o=a+V(0,-1,-2); d=np.minimum(d,smax(np.linalg.norm(p-o,axis=-1)-(r*.95+7.4),(p-o)@V(0,.6,.8)+3,3))
        d=smax(d,-(np.abs(p[...,0]-k[0]*.96-(10.6 if i<3 else 999))-1.1),1.6)
    o=T[2]+V(-2,0,-1); return np.minimum(d,smax(np.linalg.norm(p-o,axis=-1)-19,(p-o)@V(.8,.1,.6)+4,3))
ST=lin('c3cad3')
put('stl',mesh(stl,(-84,-84,-94),(74,54,20),1.5,7000,lambda v,N,f:ST*np.clip(np.minimum(ao(v,N,f),ao(v,N,rub)+.35)*1.1,.2,1)))
open('js/fists.js','w').write('// Hand shapes for the mega punch, baked from a distance field (0.02 mm units): positions, normals, linear colours, triangles.\nexport const FISTS = '+json.dumps(OUT)+';\n')
