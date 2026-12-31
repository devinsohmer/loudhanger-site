src=open('/tmp/art/post3.py').read();exec(src[:src.index("br=(")].replace('assets/box/','assets/end/'))
p=(.09,.01,.10)
go('sign',p,.75);go('desk-rest',p,.8,f=.06);go('desk-bell',p,1,f=0);go('bare',(.30,.14,.02),.55,f=0)
n=np.asarray(Image.open('/home/claude/loudhanger-site/assets/rail/plaster.webp').convert('RGB'))/255*2-1;l=np.array([-.45,.55,.7]);l/=np.linalg.norm(l);d=n@l;d-=d.mean()
for nm,c,k in(('wall-red',(222,58,38),.16),('wall-sky',(143,214,255),.16),('wall-plum',(67,20,74),.30)):
    Image.fromarray((np.clip(np.array(c)/255*(1+d*k)[...,None],0,1)*255).astype('uint8')).save(R+nm+'.webp',quality=80)
