# canvas cloth tile + tinted labels + receipt slices
from PIL import Image
import numpy as np,sys
from PIL import ImageFilter
R='/home/claude/loudhanger-site/assets/';import os;os.makedirs(R+'bill',exist_ok=True)
n=np.asarray(Image.open(R+'rail/canvas.webp').convert('RGB'))/255*2-1
l=np.array([-.45,.55,.7]);l/=np.linalg.norm(l);d=(n@l);d=(d-d.mean())
rng=np.random.default_rng(2);sl=np.repeat(rng.normal(0,.008,(256,1)),256,1)+np.repeat(rng.normal(0,.008,(1,256)),256,0)
c=np.clip(np.array([244,234,213])/255*(1+d*.42+sl)[...,None],0,1)
Image.fromarray((c*255).astype('uint8')).save(R+'bill/canvas.webp',quality=82)
a=np.asarray(Image.open('r-label.png')).astype(float)/255
rgb,al=a[...,:3],a[...,3:]
v=rgb[...,:1];th=np.clip((1-rgb[...,2:]/np.maximum(v,1e-3)-.25)/.45,0,1);lit=v>.12
g=np.asarray(Image.fromarray((v[...,0]*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.5)))[...,None]/255;v=np.where((th<.02)&(al>.99),g*.8+v*.2,v)
h,w=v.shape[:2];mid=np.median(v[h//3:h//2,w//3:w//2]);print('label mid',mid,a.shape)
cols=dict(plum=('#4a1550','#ffc21a'),marigold=('#ffc21a','#3a0f3f'),sky=('#8fd6ff','#3a0f3f'),pink=('#ff7bac','#fff4e0'),red=('#d93a26','#ffe9c2'),white=('#fff8ea','#e8432e'))
H=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)])/255
for k,(b,t) in cols.items():
    s=np.clip(v/mid,0,1.25);body=H(b)*s+np.clip(s-1,0,1)*.35;tr=H(t)*np.clip(v/mid*1.02,0,1.2)
    # shadows on the cloth stay a warm plum
    shade=np.array([.16,.05,.12]);m=np.clip((v-.03)/.12,0,1)
    o=(body*(1-th)+tr*th)*m+shade*(1-m)
    aa=np.where(al>.97,1,al*.8)
    Image.fromarray((np.clip(np.concatenate([o,aa],2),0,1)*255).astype('uint8')).save(R+f'bill/label-{k}.webp',quality=84,alpha_quality=80)

a=np.asarray(Image.open('r-bill.png')).astype(float)/255;h,w=a.shape[:2];rgb,al=a[...,:3],a[...,3:]
X=np.linspace(-.75,.87,w)[None,:];Z=np.linspace(.53,-1.87,h)[:,None]
sat=rgb.max(2)-rgb.min(2);pap=((sat<.10)&(al[...,0]>.97)&(np.abs(X)<.503)&(Z<.004)&(rgb.max(2)>.35))[...,None]
ref=np.median(rgb[int(h*.45):int(h*.55),int(w*.4):int(w*.5)],axis=(0,1))
f=rgb/ref;f=1-(1-f)*np.where(f<1,.75,.35);p=np.array([255,250,240])/255*np.clip(f,0,1.02)
k=int(h*(.53+.8)/2.4);prof=p[k-12:k+12].mean(0,keepdims=True)
wt=np.clip(np.minimum((-.35+.12-Z)/.12,(Z+1.25+.10)/.10),0,1);wt=(wt*wt*(3-2*wt))[...,None]
p=prof*wt+p*(1-wt)
o=np.where(pap,p,rgb)
sh=(al<.985)&(rgb.max(2,keepdims=True)<.16)
o=np.where(sh,np.array([.23,.03,.16]),o);aa=np.where(sh,al*.62,al)
q=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
aa=aa*np.where(al<.985,q((h-1-np.arange(h))/(h*.05))[:,None,None]*q((w-1-np.arange(w))/(w*.06))[None,:,None],1)
Image.fromarray((np.clip(np.concatenate([o,aa],2),0,1)*255).astype('uint8')).save(R+'bill/receipt.webp',quality=86,alpha_quality=85);print('receipt',w,h)
n=np.asarray(Image.open(R+'rail/plaster.webp').convert('RGB'))/255*2-1
d=n@l;d-=d.mean();c=np.clip(np.array([255,150,186])/255*(1+d*.19)[...,None],0,1)
Image.fromarray((c*255).astype('uint8')).save(R+'bill/wall.webp',quality=80)
