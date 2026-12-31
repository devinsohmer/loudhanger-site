import numpy as np;from PIL import Image,ImageFilter
r=np.random.default_rng(5);S=512
f=np.fft.fft2(r.random((S,S)));q=np.hypot(np.fft.fftfreq(S)[:,None]*1.0,np.fft.fftfreq(S)[None]*.55)+1e-6
def b(p,lo): return np.real(np.fft.ifft2(f*q**-p*(q>lo)))
a=b(1.5,.003);a/=a.std();g=b(.4,.03);g/=g.std();H=a*1.0+g*.12
gx=(np.roll(H,-1,1)-np.roll(H,1,1))*.9;gy=(np.roll(H,-1,0)-np.roll(H,1,0))*.9
N=np.dstack([-gx,gy,np.ones_like(H)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
Image.fromarray(((N*.5+.5)*255).astype('uint8')).save('/tmp/art/site/plaster.webp',quality=80,method=6)
