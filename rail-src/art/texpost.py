import numpy as np;from PIL import Image,ImageFilter
import os,sys
OUT='/tmp/art/site/';os.makedirs(OUT,exist_ok=True);r=np.random.default_rng(3)
def fbm(h,w,s0,oc=4):
    a=np.zeros((h,w),np.float32);amp=1
    for o in range(oc):
        s=max(1,s0>>o);n=Image.fromarray((r.random((h//s+2,w//s+2))*255).astype('uint8')).resize((w,h),Image.BICUBIC);a+=amp*(np.asarray(n,np.float32)/255-.5);amp*=.55
    return a
K=dict(tee=(1.6,.035),hoodie=(3,.05),tote=(1.8,.05),towel=(2.6,.05),socks=(2.2,.05))
for n,(st,mot) in K.items():
    c=np.asarray(Image.open(f'out/{n}-c.png').convert('RGB'),np.float32)/255;h0=Image.open(f'out/{n}-h.png').convert('L')
    H=(np.asarray(h0.filter(ImageFilter.GaussianBlur(1.6)),np.float32)*.6+np.asarray(h0.filter(ImageFilter.GaussianBlur(5)),np.float32)*.4)/255
    h,w=H.shape
    dark=np.clip((.42-np.asarray(h0.filter(ImageFilter.GaussianBlur(9)),np.float32)/255)*-1,-1,1)
    st_mask=np.asarray(Image.fromarray(((np.asarray(h0)<100)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(9)),np.float32)/255
    puck=fbm(h,w,22,2)*np.clip(st_mask*2.4,0,1)*.5
    H2=H+puck+fbm(h,w,64,3)*.10
    gy,gx=np.gradient(H2);k=st*5
    N=np.dstack([-gx*k,gy*k,np.ones_like(H2)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
    Image.fromarray(((N*.5+.5)*255).astype('uint8')).save(OUT+n+'-n.webp',quality=82,method=6)
    fine=fbm(h,w,3,2);m=1+mot*(fbm(h,w,90,4)+fine*1.4)-.22*np.clip(st_mask*1.2,0,.5)
    c=np.clip(c*m[...,None],0,1);Image.fromarray((c*255).astype('uint8')).save(OUT+n+'-c.webp',quality=86,method=6)
# weave tiles
S=256;y,x=np.mgrid[0:S,0:S]/S*2*np.pi
jer=np.abs(np.sin(x*8))**.6*(.6+.4*np.sin(y*16+np.abs(np.sin(x*8))*2.2))
can=np.maximum(np.abs(np.sin(x*12))*(np.sign(np.sin(x*12)*np.sin(y*12))>0),np.abs(np.sin(y*12))*(np.sign(np.sin(x*12)*np.sin(y*12))<0))
rr=r.random((S,S));f=np.fft.fft2(rr);q=np.hypot(np.fft.fftfreq(S)[:,None],np.fft.fftfreq(S)[None]);t=np.real(np.fft.ifft2(f*np.exp(-((q-.12)/.05)**2)));ter=(t-t.min())/(t.max()-t.min())
for n,hh,k in(('jersey',jer,3),('canvas',can,3),('terry',ter,14)):
    gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))/2*k;gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))/2*k
    N=np.dstack([-gx,gy,np.ones_like(hh)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
    Image.fromarray(((N*.5+.5)*255).astype('uint8')).save(OUT+n+'.webp',quality=80,method=6)
