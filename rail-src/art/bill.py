import bpy,math,sys,random
import numpy as np
what=sys.argv[1];q=int(sys.argv[2]) if len(sys.argv)>2 else 24;scale=float(sys.argv[3]) if len(sys.argv)>3 else .5
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=q;S.cycles.use_denoising=True;S.cycles.max_bounces=5
S.render.film_transparent=True;S.view_settings.view_transform='Standard'
S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
def mat(n,c,r=.6,m=0,bump=None,sheen=0):
    M=bpy.data.materials.new(n);M.use_nodes=True;b=M.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m
    if sheen:b.inputs['Sheen Weight'].default_value=sheen
    if bump:bump(M.node_tree,b)
    return M
def mesh(n,v,f,M,smooth=True):
    me=bpy.data.meshes.new(n);me.from_pydata([tuple(map(float,p)) for p in v],[],f);me.update();o=bpy.data.objects.new(n,me);S.collection.objects.link(o);me.materials.append(M)
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def tube(pts,r,M,cyc=False):
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;c.use_fill_caps=True;s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for p,a in zip(s.points,pts):p.co=(*a,1)
    s.use_endpoint_u=True;s.order_u=3;s.use_cyclic_u=cyc;c.resolution_u=12
    o=bpy.data.objects.new('t',c);S.collection.objects.link(o);c.materials.append(M);return o
def box(x,y,z,w,d,h,M,bev=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.scale=(w,d,h);bpy.ops.object.transform_apply(scale=True);o.data.materials.append(M)
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=4;return o
def light(loc,size,e,col=(1,1,1),tgt=(0,0,-.4)):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=size;l.color=col;o=bpy.data.objects.new('a',l);o.location=loc;S.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(1,.96,.95,1);W.node_tree.nodes['Background'].inputs[1].default_value=.34
_t=W.node_tree;_c=_t.nodes.new('ShaderNodeTexCoord');_s=_t.nodes.new('ShaderNodeSeparateXYZ');_r=_t.nodes.new('ShaderNodeValToRGB');_m=_t.nodes.new('ShaderNodeMath');_m.operation='MULTIPLY_ADD';_m.inputs[1].default_value=.5;_m.inputs[2].default_value=.5
_t.links.new(_c.outputs['Generated'],_s.inputs[0]);_t.links.new(_s.outputs['Z'],_m.inputs[0]);_t.links.new(_m.outputs[0],_r.inputs[0]);_t.links.new(_r.outputs[0],_t.nodes['Background'].inputs[0])
_e=_r.color_ramp.elements;_e[0].position=.30;_e[0].color=(.16,.05,.12,1);_e[1].position=.80;_e[1].color=(2.0,1.9,1.8,1)
for _p,_q in((.46,(.35,.16,.2,1)),(.52,(1.3,1.15,1.1,1)),(.66,(.9,.8,.8,1))):
    _n=_e.new(_p);_n.color=_q
def sun(e,ang,rot):
    l=bpy.data.lights.new('s','SUN');l.energy=e;l.angle=ang;l.color=(1,.96,.9);o=bpy.data.objects.new('s',l);o.rotation_euler=rot;S.collection.objects.link(o)
def cam(w,h,cx,cz,px):
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(w,h);o=bpy.data.objects.new('c',c);o.location=(cx,-6,cz);o.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(o);S.camera=o
    S.render.resolution_x=round(px*scale);S.render.resolution_y=round(px*h/w*scale)
def wall(y):
    o=mesh('wall',[(-9,y,-9),(9,y,-9),(9,y,9),(-9,y,9)],[(0,1,2,3)],mat('w',(.8,.8,.8)));o.is_shadow_catcher=True
# the light comes from the upper left, as on the rail
if what=='bill':
    wall(.085);sun(1.75,.13,(math.radians(50),0,math.radians(-36)))
    light((-1.6,-2.2,1.4),1.0,9);light((1.8,-1.5,.6),.5,5,(1,.9,.95))
    paper=mat('p',(.93,.915,.88),.55)
    brass=mat('b',(.86,.56,.2),.2,1);dark=mat('d',(.045,.008,.05),.32)
    nx,nz=60,320;L=1.72;R=.085;arc=.24;v=[];f=[]
    for j in range(nz+1):
        s=L*j/nz
        for i in range(nx+1):
            x=(i/nx-.5)
            sc=s
            if j==nz: sc=s-.012*abs(((i*20/nx)%1)*2-1)
            bow=-.055*math.cos(math.pi*x)*(lambda q:q*q*(3-2*q))(min(1,s/.7))
            t=max(0,sc-(L-arc))
            if t>0:
                r=R*(1+.22*x);a=t/r;y=-r*(1-math.cos(a));z=-(L-arc)-r*math.sin(a)
            else:y=0;z=-sc
            v.append((x,y+bow,z))
    for j in range(nz):
        for i in range(nx):
            a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
    mesh('paper',v,f,paper)
    for x in(-.34,.34):
        box(x,-.03,.012,.15,.05,.12,dark,.018);box(x,-.062,.012,.10,.016,.052,brass,.008)
        box(x,-.005,.085,.05,.035,.05,brass,.01)
    tube([(-.53,0,.12),(-.3,0,.12),(.3,0,.12),(.53,0,.12)],.0175,brass)
    for x in(-.54,.54):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.032,location=(x,0,.12),segments=48,ring_count=24);o=bpy.context.object;o.data.materials.append(brass);bpy.ops.object.shade_smooth()
    box(0,0,.135,.075,.05,.07,brass,.014)
    hk=[(0,0,.16),(0,0,.24)]+[(.075*math.sin(a),0,.335-.085*math.cos(a)) for a in np.linspace(.35,4.6,16)]
    tube(hk,.013,brass)
    bpy.ops.mesh.primitive_cylinder_add(radius=.021,depth=.15,location=(0,.01,.396),rotation=(math.pi/2,0,0),vertices=64);o=bpy.context.object;o.data.materials.append(brass);b=o.modifiers.new('b','BEVEL');b.width=.008;b.segments=5;bpy.ops.object.shade_smooth()
    cam(1.62,2.4,.06,-.67,1200)
elif what=='label':
    wall(.0);sun(1.55,.12,(math.radians(48),0,math.radians(-35)));light((-1.6,-2,1.4),1.4,7)
    def wv(t,b):
        tc=t.nodes.new('ShaderNodeTexCoord');bm=t.nodes.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.5;bm.inputs['Distance'].default_value=.004
        add=t.nodes.new('ShaderNodeMath');add.operation='ADD'
        for k,(d,sc) in enumerate((('X',34),('Z',58))):
            w=t.nodes.new('ShaderNodeTexWave');w.bands_direction=d;w.inputs['Scale'].default_value=sc;w.inputs['Distortion'].default_value=.6;w.inputs['Detail Scale'].default_value=3
            t.links.new(tc.outputs['Object'],w.inputs['Vector']);t.links.new(w.outputs['Fac'],add.inputs[k])
        t.links.new(add.outputs[0],bm.inputs['Height']);t.links.new(bm.outputs['Normal'],b.inputs['Normal'])
    M=mat('l',(.9,.9,.9),.42,0,wv,.3);th=mat('t',(.95,.95,.08),.5)
    A,B=1.5,.72;nx,nz=260,120;random.seed(4);v=[];f=[]
    st=[-B/2+.045+k*(B-.09)/11 for k in range(12)]
    for j in range(nz+1):
        z=(j/nz-.5)*B
        for i in range(nx+1):
            x=(i/nx-.5)*A;e=A/2-abs(x)
            y=-.012-.032*(1-math.exp(-max(0,e-.05)/.10))-.006*math.sin(z*9+x*1.3)*min(1,e*4)
            # the thread pulls the ribbon down and puckers it
            pk=math.cos(2*math.pi*(z-st[0])/(st[1]-st[0]));y+=.0055*pk*math.exp(-((e-.055)/.045)**2)
            v.append((x+.003*math.sin(z*23)*(e<.02),y,z*(1-.012*math.exp(-((e-.05)/.05)**2))))
    for j in range(nz):
        for i in range(nx):
            a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
    o=mesh('lab',v,f,M);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.008;so.offset=1
    for sx in(-1,1):
        for k in range(11):
            z0,z1=st[k]+.009,st[k+1]-.009;x=sx*(A/2-.055)+random.uniform(-.002,.002)
            tube([(x,-.008,z0),(x+.001,-.034,z0+.010),(x,-.036,(z0+z1)/2),(x-.001,-.034,z1-.010),(x,-.008,z1)],.0068,th)
    cam(1.62,.84,.015,-.015,1100)
S.render.filepath=f'/tmp/art/r-{what}.png';bpy.ops.render.render(write_still=True)
