from PIL import Image
import numpy as np
R='/home/claude/loudhanger-site/assets/';import os;os.makedirs(R+'make',exist_ok=True)
def go(n,out,shade,k,q=84,feather=.05):
    a=np.asarray(Image.open(n)).astype(float)/255;h,w=a.shape[:2];rgb,al=a[...,:3],a[...,3:]
    sh=(al<.985)&(rgb.max(2,keepdims=True)<.14);o=np.where(sh,np.array(shade),rgb);aa=np.where(sh,al*k,al)
    f=lambda n:np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/(n*feather),0,1)
    aa=np.where(al<.985,aa*f(h)[:,None,None]*f(w)[None,:,None],aa) if feather else aa
    aa=np.where(aa<.012,0,aa);Image.fromarray((np.clip(np.concatenate([o,aa],2),0,1)*255).astype('uint8')).save(R+'make/'+out,quality=q,alpha_quality=80)
for i in(1,2,3,4):go(f'r-step{i}.png',f'step{i}.webp',(.04,.10,.28),.62)
go('r-curtain.png','curtain.webp',(.1,0,.1),1,82,0);go('r-rod.png','rod.webp',(.05,0,.06),.8,86,.04);go('r-frame.png','frame.webp',(.05,0,.06),.8,86,.03)
