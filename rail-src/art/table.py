src=open('/tmp/art/bill.py').read();exec(src[:src.index("# the light comes from")])
from mathutils import Vector,noise
from mathutils.geometry import delaunay_2d_cdt
import sys
step=int(what);S.view_settings.exposure=.36
def box(x,y,z,w,d,h,M,bev=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.scale=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(M)
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=4;return o
wall(.0);sun(1.65,.10,(math.radians(50),0,math.radians(-36)));light((-1.2,-1.8,.9),1.1,6,tgt=(0,0,-.33))
def img(n,path,r=.8,sheen=0,weave=0):
    def b(t,p):
        i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(path);t.links.new(i.outputs[0],p.inputs['Base Color'])
        ns=t.nodes.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=220 if weave else 60;ns.inputs['Detail'].default_value=6;tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],ns.inputs['Vector'])
        bm=t.nodes.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.25;bm.inputs['Distance'].default_value=.002;t.links.new(ns.outputs[0],bm.inputs['Height']);t.links.new(bm.outputs[0],p.inputs['Normal'])
    return mat(n,(1,1,1),r,0,b,sheen)
def bz(a,c,b,n=26):return [((1-t)**2*a[0]+2*t*(1-t)*c[0]+t*t*b[0],(1-t)**2*a[1]+2*t*(1-t)*c[1]+t*t*b[1]) for t in [i/n for i in range(n)]]
def sg(a,b,h=.008):
    n=max(1,round(math.dist(a,b)/h));return [(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n)]
SH=(.232,-.082);AP=(.247,-.245);nk=lambda d:[(.088-0*t,0) for t in()]+[( .088*math.cos(math.pi*i/30)*-1, -d*math.sin(math.pi*i/30)**.8) for i in range(30)]
mir=lambda P:[(-x,y) for x,y in reversed(P)]
def close(R):return R
arm=bz(SH,(.226,-.16),AP)
side=bz(AP,(.240,-.42),(.250,-.665))
body=nk(.105)+sg((.088,0),SH)+arm+side+sg((.250,-.665),(-.250,-.665))+[(-x,y) for x,y in reversed(bz(AP,(.240,-.42),(.250,-.665))[1:])]+[(-x,y) for x,y in reversed(arm)]+sg((-.232,-.082),(-.088,0))
slv=bz(SH,(.315,-.132),(.372,-.262))+sg((.372,-.262),(.262,-.318))+sg((.262,-.318),AP)+[p for p in reversed(arm[1:])]
def uvt(x,y):return ((x+.41)/.82*2/3,1-(.03-y)/.74)
def uvp(x,y):return ((x+.41)/.82,1-(.03-y)/.74)
def flat(poly,M,uv,th=.006,base=.0,wr=0,H=.007,tf=lambda x,y:(x,y),edge=.010,seed=0,crease=None,curl=0):
    P=np.array(poly);nb=len(P);xs=np.arange(P[:,0].min(),P[:,0].max(),H);ys=np.arange(P[:,1].min(),P[:,1].max(),H*.87)
    G=np.array([(x+(H/2 if j%2 else 0),y) for j,y in enumerate(ys) for x in xs])
    A=P;B=np.roll(P,-1,0)
    ins=np.zeros(len(G),bool)
    for a,b in zip(A,B):
        c=(a[1]>G[:,1])!=(b[1]>G[:,1]);d=(b[1]-a[1]) or 1e-9;ins^=c&(G[:,0]<(b[0]-a[0])*(G[:,1]-a[1])/d+a[0])
    G=G[ins]
    def dist(Q):
        D=np.full(len(Q),9.)
        for a,b in zip(A,B):
            e=b-a;t=np.clip(((Q-a)@e)/max(e@e,1e-12),0,1);D=np.minimum(D,np.linalg.norm(Q-a-t[:,None]*e,axis=1))
        return D
    G=G[dist(G)>H*.5]
    v,_,f,*_=delaunay_2d_cdt([Vector(p) for p in np.vstack([P,G])],[(i,(i+1)%nb) for i in range(nb)],[],1,1e-7)
    V=np.array([(p.x,p.y) for p in v]);D=dist(V);vv=[]
    for (x,y),d in zip(V,D):
        z=base+th*(1-math.exp(-d/edge))**.7+.0008
        if wr:
            n1=noise.noise(Vector((x*5+seed,y*3,1)))
            z+=wr*(.5+.5*math.sin(34*(x*.8+y*.35)+7*n1))**3*max(0,noise.noise(Vector((x*4,y*4,seed+3)))+.25)*min(1,d/.03)
            if crease:z+=crease(x,y)*min(1,d/.02)
        if curl:z+=curl*max(0,noise.noise(Vector((x*3+seed,y*3,7)))+.1)*math.exp(-d/.05)
        X,Y=tf(x,y);vv.append((X,-z,Y))
    o=mesh('f',vv,[tuple(q) for q in f],M);l=o.data.uv_layers.new()
    for lp in o.data.loops:l.data[lp.index].uv=uv(*V[lp.vertex_index])
    so=o.modifiers.new('s','SOLIDIFY');so.thickness=.0025;so.offset=-1;return o
def T(dx,dy,rot,c):
    a=math.radians(rot);C,S_=math.cos(a),math.sin(a)
    return lambda x,y:(c[0]+dx+(x-c[0])*C-(y-c[1])*S_,c[1]+dy+(x-c[0])*S_+(y-c[1])*C)
rot0=T(0,0,0,(0,-.33))
brass=mat('b',(.86,.56,.2),.2,1);steel=mat('st',(.78,.78,.82),.16,1);plum=mat('pl',(.06,.008,.07),.25);red=mat('r',(.80,.045,.02),.35);mari=mat('m',(1,.52,.01),.3);pink=mat('pk',(1,.17,.36),.3);cream=mat('cr',(.95,.88,.74),.6)
def ball(x,y,z,r,M):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,-z,y),segments=32,ring_count=16);bpy.context.object.data.materials.append(M);bpy.ops.object.shade_smooth()
def pin(x,y,ang,M):
    a=math.radians(ang);c,s=math.cos(a),math.sin(a);tube([(x-c*.028,-.004,y-s*.028),(x,-.013,y),(x+c*.026,-.014,y+s*.026)],.0013,steel);ball(x+c*.03,y+s*.03,.016,.0085,M)
def line(P,r,M,z=.008):tube([(x,-z,y) for x,y in P],r,M)
def shears(cx,cy,rot):
    t=T(cx,cy,rot,(0,0))
    for s in(1,-1):
        o=8*s
        P=[(0,.012*s),(.03,.020*s),(.20,.004*s),(.205,0),(.03,-.007*s),(-.01,-.012*s)]
        q=T(0,0,o,(0,0));P=[t(*q(*p)) for p in P];z=.012 if s>0 else .017
        n=len(P);v=[(x,-z,y) for x,y in P]+[(x,-z-.004,y) for x,y in P]
        m=mesh('bl',v,[tuple(range(n,2*n)),tuple(reversed(range(n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],steel,False);b=m.modifiers.new('b','BEVEL');b.width=.0012;b.segments=2
        L=[t(*q(*p)) for p in ((0,-.004*s),(-.04,-.012*s),(-.07,-.022*s))];line(L,.0085,red,.018)
        R=[t(*q(-.112+.045*math.cos(a),-.036*s+.028*math.sin(a))) for a in np.linspace(0,2*math.pi,25)[:-1]]
        tube([(x,-.018,y) for x,y in R],.0085,red,True)
    x,y=t(0,0);ball(x,y,.018,.0075,brass)
def tape(P,w=.030):
    n=len(P);v=[];f=[];L=[0]
    for a,b in zip(P,P[1:]):L.append(L[-1]+math.dist(a,b))
    for i,p in enumerate(P):
        a=P[max(0,i-1)];b=P[min(n-1,i+1)];d=math.dist(a,b);nx,ny=-(b[1]-a[1])/d,(b[0]-a[0])/d
        for s in(-1,1):v.append((p[0]+nx*w/2*s,-p[2],p[1]+ny*w/2*s))
    for i in range(n-1):f.append((2*i,2*i+2,2*i+3,2*i+1))
    o=mesh('tp',v,f,img('tp','/tmp/art/tape.png',.35));l=o.data.uv_layers.new()
    for lp in o.data.loops:
        k=lp.vertex_index;l.data[lp.index].uv=(L[k//2]/.36%9,k%2)
    so=o.modifiers.new('s','SOLIDIFY');so.thickness=.0018
    for e in(0,-1):
        a,b=(P[0],P[1]) if e==0 else (P[-1],P[-2]);an=math.atan2(b[1]-a[1],b[0]-a[0])
        q=box(a[0],-a[2]-.001,a[1],.018,.005,w*1.06,brass,.0015);q.rotation_euler=(0,-an,0)
cloth=lambda:img('cl','/tmp/art/teetex.png',.85,.3,1)
if step==1:
    K=lambda:img('pp','/tmp/art/pattern.png',.7)
    flat(body,K(),uvp,.0015,.004,tf=T(-.05,0,-3,(0,-.33)),edge=.004,curl=.03,seed=2)
    flat(slv,K(),uvp,.0015,.004,tf=T(.055,.0,10,(.3,-.2)),edge=.004,curl=.035,seed=5)
    flat([(-x,y) for x,y in reversed(slv)],K(),uvp,.0015,.004,tf=T(-.115,.01,-13,(-.3,-.2)),edge=.004,curl=.035,seed=8)
    shears(.375,-.50,118)
    o=box(-.455,-.012,-.52,.075,.018,.042,pink,.006);o.location.x=-.44;o.rotation_euler=(0,math.radians(24),0)
if step==2:
    M=cloth()
    flat(body,M,uvt,.005,.002,.010,tf=T(-.03,0,-2,(0,-.33)),seed=1)
    flat([(-x,y) for x,y in reversed(slv)],M,uvt,.005,.003,.010,tf=T(-.03,0,-2,(0,-.33)),seed=4)
    flat(slv,M,uvt,.005,.002,.012,tf=T(.075,.01,11,(.3,-.2)),seed=9)
    t=T(-.03,0,-2,(0,-.33))
    for i,(x,y) in enumerate(((-.236,-.115),(-.234,-.17),(-.243,-.222))):pin(*t(x,y),195-i*8,(red,mari,plum)[i])
    for i,(x,y) in enumerate(((.243,-.33),(.241,-.43),(.243,-.53),(.248,-.63))):pin(*t(x,y),4+i*7-10,(mari,pink,plum,red)[i])
    # spool of thread, lying down, and the needle it feeds
    x,y=.43,-.50
    for d,r,h,MM in((0,.040,.085,red),(.052,.050,.014,cream),(-.052,.050,.014,cream)):
        bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x+d*math.cos(.5),-.05,y+d*math.sin(.5)),rotation=(0,math.pi/2-.5,0),vertices=72);o=bpy.context.object;o.data.materials.append(MM);b=o.modifiers.new('b','BEVEL');b.width=.004;b.segments=3;bpy.ops.object.shade_smooth()
    for k in range(17):
        d=-.040+k*.005;c=[(x+d*math.cos(.5)-.0405*math.cos(a)*math.sin(.5),-.05+.0405*math.sin(a),y+d*math.sin(.5)+.0405*math.cos(a)*math.cos(.5)) for a in np.linspace(0,2*math.pi,24)[:-1]];tube(c,.0026,red,True)
    line([(.40,-.555),(.34,-.60),(.29,-.56),(.33,-.47),(.36,-.40),(.315,-.345),(.285,-.33)],.0022,red,.006)
    tube([(.285,-.006,-.33),(.255,-.016,-.318),(.215,-.020,-.302)],.0024,steel)
if step==3:
    M=cloth();cr=lambda x,y:.007*math.exp(-((abs(x)*.75+y+.42)/.018)**2)*math.exp(-((abs(x)-.20)/.07)**2)+.006*math.exp(-((abs(x)*1.1+y+.02)/.014)**2)*math.exp(-((abs(x)-.27)/.05)**2)
    full=nk(.105)+sg((.088,0),SH)+bz(SH,(.315,-.132),(.372,-.262))+sg((.372,-.262),(.262,-.318))+sg((.262,-.318),AP)+side+sg((.250,-.665),(-.250,-.665))
    h=sg((.088,0),SH)+bz(SH,(.315,-.132),(.372,-.262))+sg((.372,-.262),(.262,-.318))+sg((.262,-.318),AP)+side+[(.250,-.665)]
    full=nk(.105)+h+sg((.250,-.665),(-.250,-.665))[1:]+[(-x,y) for x,y in reversed(h[1:])]
    bk=[(.092*math.cos(math.pi*i/24)*-1,-.026*math.sin(math.pi*i/24)+.002) for i in range(25)]+[(.10,-.13),(-.10,-.13)]
    flat(bk,mat('in',(.62,.60,.57),.9),uvt,.002,.001,tf=T(0,.0,2,(0,-.33)))
    flat(full,M,uvt,.009,.005,.013,tf=T(0,0,2,(0,-.33)),crease=cr,seed=3)
    S0=[(-.46+i*.0115,-.372+.010*math.sin(i*.09),.036+.004*math.sin(i*.21)) for i in range(60)]
    x,y,z=S0[-1];S1=[(x+.10*math.sin(a),y-.10+.10*math.cos(a),max(.008,z-a*.012)) for a in np.linspace(.06,2.6,30)]
    e=S1[-1];S2=[(e[0]-.010*i,e[1]-.016*i+.0009*i*i,.030 if i<6 else .008) for i in range(1,8)]
    tape(S0+S1)
if step==4:
    M=cloth();w=.178
    top=nk(.105)+sg((.088,0),(w,-.051));R=[]
    for i in range(8):a=i/7*math.pi/2;R.append((w-.014+.014*math.cos(a),-.415-.014*math.sin(a)))
    poly=top+sg((w,-.051),(w,-.415))+R+sg((w-.014,-.429),(-w+.014,-.429))[1:]+[(-x,y) for x,y in reversed(R)]+sg((-w,-.415),(-w,-.051))+sg((-w,-.051),(-.088,0))
    t=T(-.10,-.115,-4,(0,-.2))
    for k in range(4):flat([(x*(1.0+.012*((k*7)%3-1)),y*(1+.01*((k*5)%3-1))) for x,y in poly],mat('u%d'%k,(.86,.85,.82),.9),uvt,.010,.002+k*.013,.004,tf=T(-.10+.004*((k*3)%3-1),-.115,-4+((k%2)-.5)*1.4,(0,-.2)),edge=.006,seed=k)
    bk=[(.092*math.cos(math.pi*i/24)*-1,-.026*math.sin(math.pi*i/24)+.002) for i in range(25)]+[(.10,-.13),(-.10,-.13)]
    flat(bk,mat('in',(.62,.60,.57),.9),uvt,.002,.052,tf=t)
    flat(poly,M,uvt,.012,.054,.005,tf=t,edge=.007,seed=6)
    q=T(.335,-.36,-14,(0,0))
    tg=[(-.055,.075),(-.032,.105),(.032,.105),(.055,.075),(.055,-.105),(-.055,-.105)];pg=[]
    for a,b in zip(tg,tg[1:]+tg[:1]):pg+=sg(a,b)
    kr=mat('kr',(1,.52,.03),.7);flat(pg,kr,uvt,.002,.006,tf=q,edge=.002)
    hx,hy=q(0,.078)
    bpy.ops.mesh.primitive_torus_add(location=(hx,-.0105,hy),rotation=(math.pi/2,0,0),major_radius=.0125,minor_radius=.0035);bpy.context.object.data.materials.append(brass);bpy.ops.object.shade_smooth()
    nx_,ny_=t(.085,-.004)
    line([(nx_,ny_),(nx_+.05,ny_+.045),(hx-.05,hy+.115),(hx-.01,hy+.045),(hx,hy)],.0030,red,.058);
    # the key
    kx,ky=q(0,-.005);k=T(kx,ky,-104,(0,0))
    Rg=[k(-.040+.026*math.cos(a),.026*math.sin(a)) for a in np.linspace(0,2*math.pi,25)[:-1]];tube([(x,-.018,y) for x,y in Rg],.0062,brass,True)
    line([k(-.014,0),k(.03,0),k(.088,0)],.0058,brass,.018)
    for dx,l_ in((.066,.024),(.080,.030)):line([k(dx,0),k(dx,l_*.6),k(dx,l_)],.0050,brass,.018)
cam(1.20,.90,0,-.335,1200)
S.render.filepath=f'/tmp/art/r-step{step}.png';bpy.ops.render.render(write_still=True)
