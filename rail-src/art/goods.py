src=open('/tmp/art/bill.py').read();exec(src[:src.index("# the light comes from")])
from mathutils import Vector,Matrix
import os
S.view_settings.exposure=dict(tag=.45,car=.45,sig=.5,bar=.55,des=-.12).get(what[:3],.20);parts=what.split('-');kind=parts[0]
def tex(n,path,r=.8,sheen=0):
    def b(t,p):
        i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(path);t.links.new(i.outputs[0],p.inputs['Base Color'])
    return mat(n,(1,1,1),r,0,b,sheen)
brass=mat('b',(.86,.56,.2),.2,1);plum=mat('pl',(.055,.008,.065),.42);red=mat('r',(.78,.045,.02),.6);cream=mat('cr',(.95,.88,.76),.7);pink=mat('pk',(1,.19,.40),.6);mari=mat('m',(1,.53,.012),.6);sky=mat('s',(.27,.66,1),.6)
def grain(t,p):
    ns=t.nodes.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=38;ns.inputs['Detail'].default_value=8;tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],ns.inputs['Vector'])
    bm=t.nodes.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.2;bm.inputs['Distance'].default_value=.004;t.links.new(ns.outputs[0],bm.inputs['Height']);t.links.new(bm.outputs[0],p.inputs['Normal'])
kraft=mat('k',(.60,.36,.155),.85,0,grain);kin=mat('ki',(.50,.29,.12),.9,0,grain)
def bx(c,s,M,bev=.006,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=rot);o=bpy.context.object;o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(M)
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;return o
def garment(n,at,k,rz=0):
    with bpy.data.libraries.load(f'/tmp/art/out/{n}.blend') as (a,b):b.objects=[x for x in a.objects if x.split('.')[0] in('cloth','metal','wood','cord','strap')]
    out=[]
    for o in b.objects:
        S.collection.objects.link(o);q=o.name.split('.')[0]
        o.data.materials.clear();o.data.materials.append({'cloth':tex('t'+n,f'/tmp/art/tx-{n}.png',.85,.3),'metal':brass,'wood':plum,'cord':cream,'strap':sky}[q])
        o.matrix_world=Matrix.Translation(at)@Matrix.Rotation(rz,4,'Z')@Matrix.Scale(k,4);out.append(o)
    return out
def pcam(loc,tgt,lens,px,py):
    c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
    S.render.resolution_x=round(px*scale);S.render.resolution_y=round(py*scale)
def cards(at,k,names=('towel','hoodie','tee','tote','socks'),spread=17,tilt=0):
    for i,n in enumerate(names):
        a=math.radians((2-i)*spread);d=(-abs(i-2)*-.012)*k
        M4=Matrix.Translation((at[0],at[1]+d+(.004*i)*k,at[2]))@Matrix.Rotation(tilt,4,'X')@Matrix.Rotation(-a if 0 else a,4,'Y').inverted()@Matrix.Scale(k,4)
        w,h,z0=.36,.46,.20
        v=[M4@Vector(p) for p in((-w/2,0,z0),(w/2,0,z0),(w/2,0,z0+h),(-w/2,0,z0+h))]
        o=mesh('cd',v,[(0,1,2,3)],tex('c'+n,f'/tmp/art/card-{n}.png',.45),False);l=o.data.uv_layers.new()
        for lp,uv in zip(o.data.loops,((0,0),(1,0),(1,1),(0,1))):l.data[lp.index].uv=uv
        so=o.modifiers.new('s','SOLIDIFY');so.thickness=.006*k;so.offset=-1
def shop(at,k):
    before=set(S.objects)
    bx((0,.30,.64),(1.5,.04,1.28),mari);bx((-.74,0,.56),(.04,.60,1.12),plum);bx((.74,0,.56),(.04,.60,1.12),plum);bx((0,0,.02),(1.5,.6,.04),plum)
    bx((0,-.29,.20),(1.5,.05,.36),pink);bx((0,-.29,.395),(1.58,.16,.035),plum,.01)
    for x in np.linspace(-.66,.66,12):bx((x,-.318,.20),(.012,.008,.30),mat('pd',(.80,.10,.26),.6),.002)
    tube([(-.74,-.02,.97),(-.2,-.02,.97),(.2,-.02,.97),(.74,-.02,.97)],.011,brass)
    n=10;w=1.66/n
    for i in range(n):
        M=red if i%2==0 else cream;x0=-.83+i*w;v=[];f=[];m=14
        for j in range(m+1):
            t=j/m;y=.33-.86*t;z=1.37-.23*t-.05*math.sin(t*math.pi)*-.6
            v+=[(x0,y,z),(x0+w,y,z)]
        for j in range(m):f.append((2*j,2*j+1,2*j+3,2*j+2))
        o=mesh('aw',v,f,M);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.012
        y=-.53;z=1.14;c=[(x0,y,z),(x0+w,y,z)]+[(x0+w/2+w/2*math.cos(a),y-.004,z-.055-w/2*.75*math.sin(a)) for a in np.linspace(0,math.pi,14)]
        o=mesh('sc',c,[tuple([0]+[1]+list(range(2,16)))],M,False);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.012
    garment('hoodie',(-.42,-.02,.97),.70);garment('tee',(.05,-.02,.97),.70);garment('tote',(.48,-.02,.97),.70)
    # counter bell
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.055,location=(.52,-.30,.42),segments=40,ring_count=20);o=bpy.context.object;o.scale=(1,1,.8);o.data.materials.append(brass);bpy.ops.object.shade_smooth();bx((.52,-.30,.418),(.13,.13,.014),plum,.004)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.012,location=(.52,-.30,.472));bpy.context.object.data.materials.append(brass)
    A=Matrix.Translation(at)@Matrix.Scale(k,4)
    l=bpy.data.lights.new('in','AREA');l.energy=5*k;l.size=.9;l.color=(1,.93,.82);q=bpy.data.objects.new('in',l);q.location=(0,-.42,1.02);q.rotation_euler=(math.radians(35),0,0);S.collection.objects.link(q)
    bpy.context.view_layer.update()
    for o in set(S.objects)-before:o.matrix_world=A@o.matrix_world
def floor():
    o=mesh('fl',[(-9,-9,0),(9,-9,0),(9,9,0),(-9,9,0)],[(0,1,2,3)],mat('w',(.8,.8,.8)));o.is_shadow_catcher=True;return o
def lights():
    sun(1.7,.12,(math.radians(44),0,math.radians(-38)));light((-2,-3,2.6),1.6,34,tgt=(0,0,.5));light((2.4,-2.6,1.2),1.2,10,(1,.88,.92),tgt=(0,0,.6))
if kind=='thumb':
    n=parts[1];bg=dict(tee=(.27,.66,1),hoodie=(1,.53,.012),tote=(1,.19,.40),towel=(.27,.66,1),socks=(1,.53,.012))[n]
    mesh('w',[(-9,.09,-9),(9,.09,-9),(9,.09,9),(-9,.09,9)],[(0,1,2,3)],mat('w',bg,.9));sun(1.9,.1,(math.radians(52),0,math.radians(-36)));light((-1.6,-2.2,1.4),1.0,9)
    garment(n,(0,0,0),1);cz=dict(tee=-.44,hoodie=-.40,tote=-.40,towel=-.45,socks=-.32)[n];cx=.05 if n=='socks' else 0;d=.70 if n=='socks' else .86
    cam(d,d*.96,cx,cz,420)
elif kind=='cards':
    wall(.10);sun(1.75,.12,(math.radians(50),0,math.radians(-36)));light((-1.6,-2.2,1.4),1.0,9)
    cards((0,0,-.38),1);bx((0,-.02,-.135),(.13,.05,.09),plum,.014);bx((0,-.05,-.135),(.085,.016,.04),brass,.006);bx((0,-.0,-.085),(.05,.035,.04),brass,.008)
    cam(1.30,.86,.0,.02,1100)
elif kind=='shop':
    floor();lights();shop((0,0,0),1);pcam((.95,-4.6,1.75),(.06,0,.66),68,1100,980)
elif kind=='box':
    W,D,H,t=1.7,1.0,.66,.022
    fl=floor();lights()
    back=[bx((0,D/2,H/2),(W,t,H),kin),bx((-W/2,0,H/2),(t,D,H),kin),bx((W/2,0,H/2),(t,D,H),kin),bx((0,0,.012),(W,D,t),kin)]
    # flaps fold out and down
    a=math.radians(38)
    back+=[bx((-W/2-.17*math.cos(a),0,H-.17*math.sin(a)+.0),(.34,D-.02,.016),kraft,.004,(0,-a,0)),bx((W/2+.17*math.cos(a),0,H-.17*math.sin(a)),(.34,D-.02,.016),kraft,.004,(0,a,0)),bx((0,D/2+.10,H+.15),(W-.02,.016,.34),kin,.004,(math.radians(-32),0,0))]
    front=[bx((0,-D/2,H/2),(W,t,H),kraft)]
    b=math.radians(62);front+=[bx((0,-D/2-.15*math.cos(b)-.012,H-.15*math.sin(b)+.004),(W-.02,.30,.016),kraft,.004,(b,0,0))]
    y=-D/2-.0135
    for P in ([(-.17,y,.10),(.0,y,.205),(.17,y,.10)],):
        pass
    lg=[tube([(-.20,y,.075),(-.02,y,.185),(0,y,.195),(.02,y,.185),(.20,y,.075)],.010,plum),tube([(-.205,y,.072),(0,y,.066),(.205,y,.072)],.010,plum),tube([(0,y,.195),(0,y,.235),(.035,y,.25),(.03,y,.295),(-.012,y,.298),(-.03,y,.272)],.010,plum)]
    front+=lg
    pre=set(S.objects)
    shop((-.20,.14,.10),.86)
    cards((.44,-.36,.27),.76,spread=15,tilt=math.radians(-8))
    # an envelope, sealed in red
    e=Matrix.Translation((-.55,-.37,.62))@Matrix.Rotation(math.radians(9),4,'Y')@Matrix.Rotation(math.radians(-10),4,'X')
    for o in (bx((0,0,0),(.50,.016,.34),cream,.005),):o.matrix_world=e@o.matrix_world
    ln=lambda P,r,M:setattr(tube(P,r,M),'matrix_world',e)
    ln([(-.245,-.010,.165),(0,-.012,-.005),(.245,-.010,.165)],.0035,mat('ed',(.62,.54,.42),.8))
    bpy.ops.mesh.primitive_cylinder_add(radius=.038,depth=.014,location=(0,0,0),rotation=(math.pi/2,0,0),vertices=48);o=bpy.context.object;o.data.materials.append(red);m=o.modifiers.new('b','BEVEL');m.width=.005;m.segments=3;o.matrix_world=e@Matrix.Translation((0,-.014,0))@Matrix.Rotation(math.pi/2,4,'X')
    goods=set(S.objects)-pre
    p=parts[1]
    if p=='back':
        for o in goods:o.hide_render=True
        for o in front:o.visible_camera=False
    if p=='goods':
        for o in back+front+[fl]:o.visible_camera=False
    if p=='front':
        for o in goods:o.hide_render=True
        for o in back+[fl]:o.visible_camera=False
    pcam((.55,-5.4,2.35),(.03,0,.70),74,1300,1120)
elif kind=='tag':
    wall(.045);sun(1.75,.12,(math.radians(50),0,math.radians(-36)));light((-1.6,-2.2,1.4),1.0,8)
    M=mat('tg',dict(sky=(.30,.68,1),marigold=(1,.54,.014))[parts[1]],.75,0,grain)
    from mathutils.geometry import delaunay_2d_cdt
    c=.13;H0=1.7;P=[(-.5,-c),(-.5+c*1.15,0),(.5-c*1.15,0),(.5,-c),(.5,-H0),(-.5,-H0)];Q=[]
    for a,b in zip(P,P[1:]+P[:1]):
        n=max(1,round(math.dist(a,b)/.02));Q+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n)]
    G=[(x,z) for x in np.arange(-.48,.49,.02) for z in np.arange(-H0+.02,-.01,.02) if z<-(max(0,abs(x)-(.5-c*1.15)))/1.15-.012 and (x*x+(z+.075)**2)>.022**2]
    hole=[(.022*math.cos(a),-.075+.022*math.sin(a)) for a in np.linspace(0,2*math.pi,25)[:-1]]
    v,_,f,*_=delaunay_2d_cdt([Vector(p) for p in Q+G+hole],[(i,(i+1)%len(Q)) for i in range(len(Q))],[],1,1e-7)
    inh=lambda t:math.hypot(sum(v[i].x for i in t)/3,sum(v[i].y for i in t)/3+.075)<.019
    o=mesh('tg',[(p.x,-.026*math.cos(math.pi*p.x)-.0,p.y) for p in v],[tuple(t) for t in f if not inh(t)],M);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.014;bv=o.modifiers.new('b','BEVEL');bv.width=.003;bv.limit_method='ANGLE';bv.segments=2
    bpy.ops.mesh.primitive_torus_add(location=(0,-.034,-.075),rotation=(math.pi/2,0,0),major_radius=.030,minor_radius=.009,major_segments=64);o=bpy.context.object;o.data.materials.append(brass);bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cylinder_add(radius=.030,depth=.13,location=(0,-.01,.17),rotation=(math.pi/2,0,0),vertices=64);o=bpy.context.object;o.data.materials.append(brass);m=o.modifiers.new('b','BEVEL');m.width=.012;m.segments=5;bpy.ops.object.shade_smooth()
    for s in(-1,1):
        A=[(0,-.03,-.075),(s*.030,-.045,-.03),(s*.040,-.03,.08),(s*.034,-.02,.16),(s*.016,-.02,.203),(0,-.02,.207)]
        tube(A,.0085,cream)
        C=bpy.data.curves.new('q','CURVE')
        L=[Vector(p) for p in A]
        for i in range(26):
            t=i/26*(len(L)-1);j=int(t);p=L[j].lerp(L[min(j+1,len(L)-1)],t-j)
            if i%2==0 and .2<t<4.4:
                p2=L[j].lerp(L[min(j+1,len(L)-1)],min(1,t-j+.10));tube([tuple(p),tuple((p+p2)/2),tuple(p2)],.0092,red)
    cam(1.20,2.10,.03,-.80,1100)
elif kind=='sign':
    wall(.10);sun(1.75,.12,(math.radians(50),0,math.radians(-36)));light((-1.6,-2.2,1.4),1.0,9)
    bx((0,0,-.62),(1.70,.05,.60),cream,.05);bx((0,-.02,-.62),(1.60,.05,.50),mari,.04)
    for sx in(-1,1):
        n=11
        for i in range(n):
            t=(i+.5)/n;x=sx*(.62*t+.012);z=-.02-.29*t
            bpy.ops.mesh.primitive_torus_add(location=(x,-.03,z),rotation=(math.pi/2 if i%2 else math.radians(20),math.atan2(.29,.62)*sx,0),major_radius=.030,minor_radius=.0075);o=bpy.context.object;o.scale=(1.35,1,1);o.data.materials.append(brass);bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.026,location=(sx*.645,-.05,-.375),segments=32,ring_count=16);bpy.context.object.data.materials.append(brass);bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cylinder_add(radius=.036,depth=.17,location=(0,-.02,0),rotation=(math.pi/2,0,0),vertices=64);o=bpy.context.object;o.data.materials.append(brass);m=o.modifiers.new('b','BEVEL');m.width=.012;m.segments=5;bpy.ops.object.shade_smooth()
    cam(1.95,1.15,.03,-.48,1300)
elif kind=='desk':
    fl=floor();lights();pre=set(S.objects)
    cards((-.72,.0,-.12),.95,tilt=math.radians(-12))
    e=Matrix.Translation((.05,.18,.27))@Matrix.Rotation(math.radians(-6),4,'Y')@Matrix.Rotation(math.radians(-14),4,'X')
    o=bx((0,0,0),(.78,.018,.52),cream,.006);o.matrix_world=e@o.matrix_world
    o=tube([(-.385,-.011,.255),(0,-.013,-.01),(.385,-.011,.255)],.004,mat('ed',(.62,.54,.42),.8));o.matrix_world=e
    bpy.ops.mesh.primitive_cylinder_add(radius=.055,depth=.018,location=(0,0,0),vertices=48);o=bpy.context.object;o.data.materials.append(red);m=o.modifiers.new('b','BEVEL');m.width=.006;m.segments=3;o.matrix_world=e@Matrix.Translation((0,-.018,0))@Matrix.Rotation(math.pi/2,4,'X')
    rest=set(S.objects)-pre
    b0=set(S.objects)
    bpy.ops.mesh.primitive_cylinder_add(radius=.27,depth=.05,location=(.72,-.12,.025),vertices=96);o=bpy.context.object;o.data.materials.append(plum);m=o.modifiers.new('b','BEVEL');m.width=.014;m.segments=4
    v=[];f=[];N=72;prof=[(.235,.075),(.228,.10),(.205,.165),(.165,.222),(.105,.262),(.04,.278),(0,.280)]
    from mathutils.geometry import interpolate_bezier
    pr=[]
    for t in np.linspace(0,math.pi/2,24):pr.append((.232*math.cos(t),.085+.195*math.sin(t)))
    pr=[(.245,.070),(.243,.078)]+pr
    for r_,z in pr:
        for k in range(N):v.append((.72+r_*math.cos(2*math.pi*k/N),-.12+r_*math.sin(2*math.pi*k/N),z))
    for j in range(len(pr)-1):
        for k in range(N):f.append((j*N+k,j*N+(k+1)%N,(j+1)*N+(k+1)%N,(j+1)*N+k))
    mesh('bell',v,f,brass)
    bpy.ops.mesh.primitive_cylinder_add(radius=.018,depth=.06,location=(.72,-.12,.30));bpy.context.object.data.materials.append(brass)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.042,location=(.72,-.12,.335),segments=40,ring_count=20);o=bpy.context.object;o.scale=(1,1,.62);o.data.materials.append(red);bpy.ops.object.shade_smooth()
    bell=set(S.objects)-b0
    if parts[1]=='rest':
        for o in bell:o.visible_camera=False
    else:
        for o in rest|{fl}:o.visible_camera=False
    pcam((.2,-5.0,1.35),(0,0,.28),70,1300,560)
elif kind=='bare':
    W1=wall(.16);sun(1.75,.12,(math.radians(50),0,math.radians(-36)));light((-1.6,-2.2,1.4),1.0,9)
    tube([(-3,0,-.016),(-1,0,-.016),(1,0,-.016),(3,0,-.016)],.016,brass)
    garment('tee',(0,0,0),1.0)
    for o in list(S.objects):
        if o.name.split('.')[0]=='cloth':bpy.data.objects.remove(o)
    cam(1.0,.52,0,-.13,1300)
S.render.filepath=f'/tmp/art/r-{what}.png';bpy.ops.render.render(write_still=True)
