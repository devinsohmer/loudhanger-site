from PIL import Image
import numpy as np,os
R='/home/claude/loudhanger-site/assets/box/';os.makedirs(R,exist_ok=True)
def go(n,shade,k=.7,q=84,f=.05):
    a=np.asarray(Image.open(f'r-{n}.png')).astype(float)/255;h,w=a.shape[:2];rgb,al=a[...,:3],a[...,3:]
    sh=(al<.985)&(rgb.max(2,keepdims=True)<.16);o=np.where(sh,np.array(shade),rgb);aa=np.where(sh,al*k,al)
    g=lambda n:np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/(n*f),0,1)
    if f:aa=np.where(al<.985,aa*g(h)[:,None,None]*g(w)[None,:,None],aa)
    aa=np.where(aa<.012,0,aa);im=Image.fromarray((np.clip(np.concatenate([o,aa],2),0,1)*255).astype('uint8'));im.save(R+n+'.webp',quality=q,alpha_quality=80);print(n,im.size,im.getbbox(),os.path.getsize(R+n+'.webp')//1024)
br=(.28,.12,.02)
go('box-back',br);go('box-goods',br,1,f=0);go('box-front',br,1,f=0);go('shop',(.30,.12,.02),.7,f=.14);go('cards',(.05,.08,.24),.7)
go('tag-sky',(.22,.10,.10),.6);go('tag-marigold',(.22,.10,.10),.6)
n=np.asarray(Image.open('/home/claude/loudhanger-site/assets/rail/plaster.webp').convert('RGB'))/255*2-1;l=np.array([-.45,.55,.7]);l/=np.linalg.norm(l);d=n@l;d-=d.mean()
for nm,c,k in(('wall',(251,239,217),.08),('wall-gold',(255,212,94),.10)):
    Image.fromarray((np.clip(np.array(c)/255*(1+d*k)[...,None],0,1)*255).astype('uint8')).save(R+nm+'.webp',quality=80)
