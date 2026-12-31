"""Loud Hanger garments: sewn 2D patterns, cloth-simulated on a hanger. Blender Z up, +X along rail, -Y toward viewer."""
import bpy,bmesh,math,random,sys,os
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
WHICH=sys.argv[1]; OUT='/tmp/art/out'; H=float(os.environ.get('H','0.0125')); FR=int(os.environ.get('FR','110'))
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
NECK=-0.150  # z of neck point relative to rail top (pivot)

def seg(a,b,n=None):
    a,b=Vector(a),Vector(b);n=n or max(1,round((b-a).length/H))
    return [a.lerp(b,i/n) for i in range(n)]
def bez(a,c,b,c2=None):
    a,b,c=Vector(a),Vector(b),Vector(c);c2=Vector(c2) if c2 else None
    f=(lambda t:a*(1-t)**3+c*3*t*(1-t)**2+c2*3*t*t*(1-t)+b*t**3) if c2 else (lambda t:a*(1-t)**2+c*2*t*(1-t)+b*t*t)
    L=sum((f((i+1)/20)-f(i/20)).length for i in range(20));n=max(2,round(L/H))
    return [f(i/n) for i in range(n)]
def panel(path):
    """path: list of (points, sewn) -> verts2d, tris, boundary flags"""
    pts=[];sew=[]
    n=len(path)
    for i,(p,s) in enumerate(path):
        for j,q in enumerate(p):
            pts.append(q); sew.append(s or (j==0 and path[i-1][1]))
    nb=len(pts)
    xs=[p.x for p in pts];ys=[p.y for p in pts]
    poly=pts
    def inside(p):
        c=False;j=nb-1
        for i in range(nb):
            a,b=poly[i],poly[j]
            if (a.y>p.y)!=(b.y>p.y) and p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x:c=not c
            j=i
        return c
    inner=[];r=0;y=min(ys)
    while y<max(ys):
        x=min(xs)+(H/2 if r%2 else 0)
        while x<max(xs):
            q=Vector((x+random.uniform(-.1,.1)*H,y+random.uniform(-.1,.1)*H))
            if inside(q) and min((q-b).length_squared for b in poly)>(0.62*H)**2: inner.append(q)
            x+=H
        y+=H*.866;r+=1
    allp=pts+inner
    v,e,f,ov,_,_=delaunay_2d_cdt(allp,[(i,(i+1)%nb) for i in range(nb)],[],1,1e-6)
    flag=[False]*len(v)
    for i,o in enumerate(ov):
        flag[i]=any(k<nb and sew[k] for k in o)
    return v,f,flag
RIP=lambda x,y,side:0
def shell(front,back,depth):
    """two panels, sewn verts welded. depth(x,y)-> half thickness"""
    bm=bmesh.new();uvl=bm.loops.layers.uv.new('UV');key={}
    for side,(v,f,fl) in enumerate((panel(front),panel(back))):
        idx=[]
        for p,s in zip(v,fl):
            k=(round(p.x*1e4),round(p.y*1e4)) if s else None
            if k and k in key: idx.append(key[k]);continue
            d=0 if s else depth(p.x,p.y)+random.uniform(0,.0015)
            w=bm.verts.new((p.x,(-d if side==0 else d)+(0 if s else RIP(p.x,p.y,side)),p.y+NECK));idx.append(w)
            if k:key[k]=w
        for t in f:
            t=list(t) if side==0 else list(reversed(t))
            vs=[idx[i] for i in t]
            if len(set(vs))<3:continue
            try:fa=bm.faces.new(vs)
            except ValueError:continue
            fa.smooth=True
            for l,i in zip(fa.loops,t): l[uvl].uv=uvmap(v[i].x,v[i].y,side)
    return bm,uvl
def uvmap(x,y,side):
    if WHICH=='tote':
        u=(x+.2)/.4*.5;v=1+(y+.175)/.42;return (u if side==0 else 1-u,v)
    if WHICH=='socks':
        u=(x+.07)/.30*.5;v=1+y/.47;return (u if side==0 else 1-u,v)
    u=(x+.41)/.82;v=(.03-y)/.74
    return (u*2/3,1-v) if side==0 else (1-u/3,1-v*.5)
def obj(bm,name):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
def mirror(half):
    """half: list of (pts,sewn) from centre-top going +x down to centre-bottom, build full loop"""
    m=[]
    for p,s in reversed(half):
        pass
    return m
def tube(pts,r,name,seg_n=12,squash=1.0,cyc=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=1;cu.bevel_resolution=max(1,seg_n//4);cu.use_fill_caps=True
    sp=cu.splines.new('POLY');sp.points.add(len(pts)-1);sp.use_cyclic_u=cyc
    for i,p in enumerate(pts):
        sp.points[i].co=(*p,1);sp.points[i].radius=r(i/(len(pts)-1)) if callable(r) else r
    o=bpy.data.objects.new(name,cu);sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o
    for q in sc.objects:q.select_set(q==o)
    bpy.ops.object.convert(target='MESH');o=bpy.context.object
    for p in o.data.polygons:p.use_smooth=True
    return o
def join(os_,name):
    for q in sc.objects:q.select_set(q in os_)
    bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1:bpy.ops.object.join()
    o=bpy.context.object;o.name=name;return o
SLOPE=.30; TIP=.205
def arm_z(x): return NECK-.004-SLOPE*max(0,abs(x)-.02)-.35*max(0,abs(x)-.13)**2*4
def hanger(kind):
    # hook: opens to the back, rail radius .016, pivot at rail top z=0 (inside of hook)
    R=.0215;c=Vector((0,0,-.0165))
    pts=[]
    for i in range(29):
        a=math.radians(-55+ i*(270)/28)   # tip -> over the top -> stem
        pts.append((0,0,0))
    pts=[]
    for i in range(31):
        a=math.radians(-35+i*(245/30))
        pts.append((R*math.cos(a),0,c.z+R*math.sin(a)))
    x0,_,z0=pts[-1]
    for i in range(1,11):
        t=i/10;s=t*t*(3-2*t);pts.append((x0*(1-s),0,z0+(NECK+.0-z0)*t))
    # hook wraps the rail, which runs along X, so turn hook into the YZ plane
    hp=[(0,p[0],p[2]) for p in pts]
    hook=tube(hp,.0036,'hook',12)
    metal=[hook]
    N=40;wood=[]
    if kind!='clips':
        ap=[(x,-.0+.012*(x/TIP)**2*-1,arm_z(x)-.012) for x in [(-TIP+2*TIP*i/N) for i in range(N+1)]]
        o=tube(ap,lambda t:.0125*(1-.35*abs(2*t-1)**3),'wood',16)
        for v in o.data.vertices: v.co.y*=.8 if kind=='tee' else .8
        wood.append(o)
        knob=tube([(0,0,NECK+.012),(0,0,NECK-.012)],.0095,'knob',16);wood.append(knob)
    if kind in('bar',):
        metal.append(tube([(-.185,0,arm_z(.185)-.02),(-.185,0,arm_z(.185)-.06),(.185,0,arm_z(.185)-.06),(.185,0,arm_z(.185)-.02)],.0045,'bar',12))
    if kind=='clips':
        metal.append(tube([(-.15,0,NECK),(.15,0,NECK)],.0042,'bar',12))
        for x in(-.082,.082):
            bpy.ops.mesh.primitive_cube_add(size=1,location=(x,0,NECK-.014));o=bpy.context.object;o.scale=(.036,.022,.044)
            bpy.ops.object.transform_apply(scale=True);b=o.modifiers.new('b','BEVEL');b.width=.005;b.segments=3
            bpy.ops.object.modifier_apply(modifier='b')
            for p in o.data.polygons:p.use_smooth=True
            wood.append(o)
    m=join(metal,'metal');w=join(wood,'wood');return m,w
def simulate(o,pin,colliders,mass=.25,bend=.6,tension=18,pressure=0,frames=FR,air=1.2,selfc=True,wind=0,shrink=0,thick=.003):
    vg=o.vertex_groups.new(name='pin')
    for i,w in pin.items(): vg.add([i],w,'REPLACE')
    m=o.modifiers.new('cloth','CLOTH');s=m.settings
    s.quality=9;s.mass=mass*H*H*4;s.mass=max(s.mass,.0004)
    s.mass=.0006;s.tension_stiffness=s.compression_stiffness=tension;s.shear_stiffness=tension*.35;s.bending_stiffness=bend*.01
    s.tension_damping=s.compression_damping=4;s.shear_damping=4;s.bending_damping=.4;s.air_damping=air
    s.vertex_group_mass='pin';s.shrink_min=shrink
    if pressure:s.use_pressure=True;s.uniform_pressure_force=pressure
    cs=m.collision_settings;cs.collision_quality=3;cs.distance_min=thick;cs.use_self_collision=selfc;cs.self_distance_min=thick;cs.self_friction=4
    for c in colliders:
        if c is None:continue
        cm=c.modifiers.new('col','COLLISION');c.collision.thickness_outer=.003;c.collision.cloth_friction=12
    if wind:
        bpy.ops.object.effector_add(type='TURBULENCE',location=(0,0,0));f=bpy.context.object;f.field.strength=wind;f.field.size=.18;f.field.seed=4
        f.field.keyframe_insert('strength',frame=int(frames*.5));f.field.strength=0;f.field.keyframe_insert('strength',frame=int(frames*.65))
    m.point_cache.frame_start=1;m.point_cache.frame_end=frames;sc.frame_start=1;sc.frame_end=frames
    for f in range(1,frames+1):sc.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    zs=[v.co.z for v in me.vertices];print(WHICH,'verts',len(me.vertices),'z',min(zs),max(zs),'y',min(v.co.y for v in me.vertices),max(v.co.y for v in me.vertices))
    n=bpy.data.objects.new('cloth',me);sc.collection.objects.link(n);bpy.data.objects.remove(o)
    for c in colliders:
        if c:c.modifiers.clear()
    return n
def finish(o,thick=.0022):
    bpy.context.view_layer.objects.active=o
    for q in sc.objects:q.select_set(q==o)
    s=o.modifiers.new('sm','CORRECTIVE_SMOOTH');s.iterations=2;s.use_only_smooth=True;s.factor=.4
    bpy.ops.object.modifier_apply(modifier='sm')
    bm=bmesh.new();bm.from_mesh(o.data)
    for _ in range(5):
        new={}
        for v in bm.verts:
            nb=[e.other_vert(v).co for e in v.link_edges if e.is_boundary]
            if v.is_boundary and len(nb)==2:new[v]=v.co*.5+(nb[0]+nb[1])*.25
        for v,c in new.items():v.co=c
    bm.to_mesh(o.data);bm.free()
    bm=bmesh.new();bm.from_mesh(o.data);uv=bm.loops.layers.uv.active
    if uv and WHICH not in('towel',):
        seam=set()
        for e in bm.edges:
            if len(e.link_faces)==2:
                a,b=e.link_loops
                if (a[uv].uv-b.link_loop_next[uv].uv).length>.05: seam.add(e)
        for _ in range(6):
            new={}
            for v in bm.verts:
                nb=[e.other_vert(v).co for e in v.link_edges if e in seam]
                if len(nb)==2:new[v]=v.co*.5+(nb[0]+nb[1])*.25
            for v,c in new.items():v.co=c
    bm.to_mesh(o.data);bm.free()
    s=o.modifiers.new('rim','SOLIDIFY');s.thickness=thick*3;s.offset=-1;s.use_rim=True;s.use_rim_only=True
    bpy.ops.object.modifier_apply(modifier='rim')
    for p in o.data.polygons:p.use_smooth=True
    return o
def fullloop(right,neck_l_to_r):
    """right: [(pts fn args...)] given as list of (a,b/ctrl,sewn) polyline specs from right neck point down to hem centre; mirrored for left"""
    path=[(neck_l_to_r,False)]
    R=[]
    for sp in right:
        kind,args,s=sp;R.append(((seg if kind=='s' else bez)(*args),s,sp))
    path+= [(p,s) for p,s,_ in R]
    mx=lambda v:(-v[0],v[1])
    for kind,args,s in reversed(right):
        if kind=='s': a,b=args[:2];p=seg(mx(b),mx(a))
        else:
            if len(args)==3:a,c,b=args;p=bez(mx(b),mx(c),mx(a))
            else:a,c,b,c2=args;p=bez(mx(b),mx(c2),mx(a),mx(c))
        path.append((p,s))
    return path
def shoulder_pins(o,xmax,lift=.0):
    pin={}
    for v in o.data.vertices:
        x,y,z=v.co
        if abs(y)<1e-5 and abs(x)<=xmax and z>arm_z(x)-.03 :
            pin[v.index]=1;v.co.z=arm_z(x)+.004+lift
    return pin

if WHICH in('tee','hoodie'):
    hood=WHICH=='hoodie'
    nx=.088 if not hood else .092
    sh=(.232,arm_z(.232)-NECK+.0) if not hood else (.248,arm_z(.232)-NECK-.006)
    if not hood:
        right=[('s',((nx,0),sh),True),('b',(sh,(.315,sh[1]-.05),(.372,-.262)),True),('s',((.372,-.262),(.262,-.318)),False),('b',((.262,-.318),(.244,-.262),(.254,-.235)),True) if False else ('s',((.262,-.318),(.247,-.245)),True),('b',((.247,-.245),(.240,-.42),(.250,-.665)),True)]
        hem=((.250,-.665),(-.250,-.665))
    else:
        right=[('s',((nx,0),sh),True),('b',(sh,(.345,sh[1]-.09),(.405,-.560)),True),('s',((.405,-.560),(.318,-.575)),False),('b',((.318,-.575),(.300,-.40),(.262,-.270)),True),('b',((.262,-.270),(.262,-.45),(.255,-.625)),True)]
        hem=((.255,-.625),(-.255,-.625))
    def path(drop):
        neck=bez((-nx,0),(-nx*.86,-drop*1.05),(nx,0),(nx*.86,-drop*1.05))
        f=fullloop(right,neck);k=1+len(right)
        return f[:k]+[(seg(*hem),False)]+f[k:]
    front=path(.105 if not hood else .085);back=path(.022 if not hood else .03)
    depth=lambda x,y:(.050 if hood else .026)*max(0,1-(abs(x)/.27)**2)*min(1,(-y+.05)/.2)+ (.012)
    def RIP(x,y,side):
        k=max(0,min(1,(-y-.10)/.5));e=max(0,1-(abs(x)/.25)**4) if abs(x)<.25 else 0
        A=(.017 if not hood else .0065)*k**1.2*e
        body=A*(math.sin(x*46+side*2.1+1.3*math.sin(y*5))+.55*math.sin(x*83+1+side))
        sl=0
        if abs(x)>.27: sl=(.006 if not hood else .003)*math.sin((x*.5 if x>0 else -x*.5)*60+y*70)
        return body+sl
    globals()['RIP']=RIP
    bm,uvl=shell(front,back,depth)
    if hood:
        # two-panel hood grown from the neckline: u runs round the neck, seam closes along the top/back
        from collections import defaultdict
        bm.verts.ensure_lookup_table()
        be=[e for e in bm.edges if e.is_boundary]
        loop=[v for v in bm.verts if any(e.is_boundary for e in v.link_edges) and v.co.z>NECK-.12 and abs(v.co.x)<=nx+1e-4]
        fr=[v for v in loop if v.co.y<-1e-5];bk=[v for v in loop if v.co.y>1e-5];pt=[v for v in loop if abs(v.co.y)<=1e-5]
        L=[v for v in pt if v.co.x<0][0];Rr=[v for v in pt if v.co.x>0][0]
        fl=sorted(fr,key=lambda v:v.co.x);bl=sorted(bk,key=lambda v:v.co.x)
        mid=min(range(len(fl)),key=lambda i:abs(fl[i].co.x))
        ring=fl[mid:]+[Rr]+bl[::-1]+[L]+fl[:mid+1]   # front centre -> right -> back -> left -> front centre
        n=len(ring);m=24;hh=.30
        cols=[]
        for i,rv in enumerate(ring):
            t=i/(n-1);s=1-abs(2*t-1)   # 0 at front opening, 1 at back centre
            col=[rv]
            for j in range(1,m+1):
                w=j/m
                x=rv.co.x*(1-.0*w)+ (.0) ;side=1 if t<.5 else -1
                wid=.105*math.sin(math.pi*min(1,s*1.15+.12))*(1-w**3)
                x=side*max(wid,0)*(w**.4)+rv.co.x*(1-w**.4) if abs(t-.5)>1e-6 else 0
                y=rv.co.y+(.05*w*(1-s)+.06*w*s)+.10*max(0,w-.3)
                z=rv.co.z+(.075*math.sin(min(1,w*2.2)*math.pi/2)-.17*max(0,w-.4)**1.2)*(1-.25*(1-s))
                col.append((x,y,z))
            cols.append(col)
        V=[[c[0]] for c in cols]
        for i in range(n):
            for j in range(1,m+1):
                if j==m and i>(n-1)/2: V[i].append(V[n-1-i][m])
                else: V[i].append(bm.verts.new(cols[i][j] if not(j==m) else (0,cols[i][j][1],cols[i][j][2])))
        for i in range(n-1):
            for j in range(m):
                q=[V[i][j],V[i+1][j],V[i+1][j+1],V[i][j+1]]
                q2=[];[q2.append(a) for a in q if a not in q2]
                if len(q2)<3:continue
                try:f=bm.faces.new(q2)
                except ValueError:continue
                f.smooth=True
                for l in f.loops:
                    ii=i if l.vert in V[i] else i+1
                    jj=j if (l.vert is V[ii][j]) else j+1
                    l[uvl].uv=(2/3+.012+(1/3-.024)*ii/(n-1),.02+.45*jj/m)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    o=obj(bm,WHICH)
    metal,wood=hanger('tee')
    pin=shoulder_pins(o,.15 if hood else .17)
    if hood:
        for v in o.data.vertices:
            if v.co.z>NECK+.012 and v.index not in pin: pass
        o=simulate(o,pin,[wood],bend=2.5,tension=20,wind=0,thick=.004,frames=FR+40)
    else:
        o=simulate(o,pin,[wood],bend=.25,tension=16,wind=.2)
    finish(o,.0011 if not hood else .0022)
    if hood:
        from mathutils.bvhtree import BVHTree
        bvh=BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get());parts=[]
        for sx,ln in((-.034,.21),(.036,.185)):
            pts=[]
            for i in range(22):
                z=NECK-.072-ln*i/21;x=sx+.004*math.sin(i*.35+sx*80)
                h=bvh.ray_cast(Vector((x,-1,z)),Vector((0,1,0)))[0]
                y=(h.y if h else -.06)-.0042
                pts.append((x,y,z))
            for _ in range(6):
                pts=[pts[0]]+[(p[0],min(p[1],(a[1]+c[1])/2),p[2]) for a,p,c in zip(pts,pts[1:],pts[2:])]+[pts[-1]]
            pts=[(pts[0][0]*1.05,pts[0][1]+.012,pts[0][2]+.004)]+pts
            parts.append(tube(pts,lambda t:.0033 if t<.9 else .0044,'cord',8))
        join(parts,'cord')
elif WHICH=='tote':
    metal,wood=hanger('tee')
    TOP=-.185;w=.185;hgt=.40
    P=lambda :[(seg((-w,TOP),(w,TOP)),False),(seg((w,TOP),(w-.004,TOP-hgt)),True),(seg((w-.004,TOP-hgt),(-w+.004,TOP-hgt)),True),(seg((-w+.004,TOP-hgt),(-w,TOP)),True)]
    bm,uvl=shell(P(),P(),lambda x,y:.02*(1-(x/w)**2)**.5*min(1,(y-TOP+hgt)/.1)+.004)
    o=obj(bm,'tote');sx=.075;pin={}
    for v in o.data.vertices:
        if v.co.z>NECK+TOP-.03 and abs(abs(v.co.x)-sx)<.017: pin[v.index]=1
    o=simulate(o,pin,[],bend=3.5,tension=25,pressure=.6,wind=.3)
    finish(o,.0014)
    # straps: flat webbing from each attachment over the hanger neck
    parts=[]
    for side in(-1,1):
        base=[v.co for v in o.data.vertices if abs(abs(v.co.x)-sx)<.012 and v.co.z>NECK+TOP-.05 and v.co.y*side>0]
        yb=side*max(.004,max([abs(b.y) for b in base] or [.012]))
        bm=bmesh.new();ul=bm.loops.layers.uv.new('UV');N=44;prev=None
        for i in range(N+1):
            t=i/N;a=math.pi*t
            x=-sx*math.cos(a)*(1-.35*math.sin(a)**2);z=NECK+TOP-.035+ (.035+.0)+ (-TOP+.0-.0)*math.sin(a)**.62
            if t<.04 or t>.96:z=NECK+TOP-.035+ (t if t<.5 else 1-t)/.04*.035
            y=yb*(1-math.sin(a)**2*.55)+side*.002
            tx=Vector((sx*math.sin(a)*1.0+1e-4,0,(.2*math.cos(a)))).normalized();nrm=Vector((-tx.z,0,tx.x))
            hw=.0125
            row=[bm.verts.new((x+nrm.x*k,y+side*dy,z+nrm.z*k)) for k,dy in((-hw,0),(-hw,.0022),(hw,.0022),(hw,0))]
            if prev:
                for q in range(4):
                    f=bm.faces.new([prev[q],prev[(q+1)%4],row[(q+1)%4],row[q]]);f.smooth=False
                    for l in f.loops:l[ul].uv=(.984+.012*(0 if l.vert in(prev[0],prev[1],row[0],row[1]) else 1),.05+.9*(i-(1 if l.vert in prev else 0))/N)
            prev=row
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);parts.append(obj(bm,'strap'))
    s=join(parts,'strap')
elif WHICH=='towel':
    metal,wood=hanger('bar')
    zb=arm_z(.185)-.06;W=.165;LF=.62;LB=.56
    bm=bmesh.new();uvl=bm.loops.layers.uv.new('UV');nx_=round(2*W/H);ny=round((LF+LB)/H)
    g=[]
    for j in range(ny+1):
        s=-LF+(LF+LB)*j/ny;r=.0085;row=[]
        for i in range(nx_+1):
            x=-W+2*W*i/nx_;arc=math.pi*r/2
            if s<-arc:p=(x,-r-.002-.012*min(1,-(s+arc)/.3),zb+(s+arc))
            elif s>arc:p=(x,r+.002+.012*min(1,(s-arc)/.3),zb-(s-arc))
            else:
                a=s/r;p=(x,(r+.002)*math.sin(a),zb+(r+.002)*math.cos(a))
            row.append(bm.verts.new((p[0],p[1]+.013*min(1,max(0,abs(s)-.03)/.25)*(math.sin(x*42+(1 if s<0 else 3))+.5*math.sin(x*77+s*3))+random.uniform(-.001,.001),p[2])))
        g.append(row)
    for j in range(ny):
        for i in range(nx_):
            f=bm.faces.new([g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]]);f.smooth=True
            for l,(a,b) in zip(f.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))):l[uvl].uv=(a/nx_,b/ny)
    o=obj(bm,'towel');pin={}
    k=round(LF/H*(ny*H/(LF+LB)))
    for i in range(nx_+1):
        for j in(k-1,k,k+1):pin[j*(nx_+1)+i]=1
    for v in o.data.vertices: # gather it slightly along the bar so it folds
        v.co.x*=.955
    o=simulate(o,pin,[wood],bend=2.2,tension=14,wind=1.2,thick=.004)
    finish(o,.0026)
elif WHICH=='socks':
    metal,wood=hanger('clips')
    obs=[]
    for k,cx in enumerate((-.082,.082)):
        T=-.012;w=.052
        # leg down, heel, foot pointing +x
        out=[(seg((-w,T),(w,T)),False),(bez((w,T),(w-.006,T-.14),(w-.004,T-.24)),True),(bez((w-.004,T-.24),(w+.03,T-.275),(w+.085,T-.315)),True),(bez((w+.085,T-.315),(w+.155,T-.375),(w+.035,T-.405),(w+.125,T-.435)),True),(bez((w+.035,T-.405),(-w+.03,T-.375),(-w-.008,T-.315)),True),(bez((-w-.008,T-.315),(-w-.018,T-.27),(-w+.004,T-.22)),True),(bez((-w+.004,T-.22),(-w+.004,T-.1),(-w,T)),True)]
        bm,uvl=shell(out,out,lambda x,y:.012)
        o=obj(bm,'sock%d'%k)
        rot=(-.10,.07)[k]
        for v in o.data.vertices:
            v.co.x+=cx
        for l in o.data.uv_layers[0].data: l.uv=(l.uv[0],l.uv[1])
        obs.append(o)
    res=[]
    for k,o in enumerate(obs):
        pin={v.index:1 for v in o.data.vertices if v.co.z>NECK-.034 and abs(v.co.x-(-.082,.082)[k])<.03}
        for i in pin:o.data.vertices[i].co.y*=.35
        res.append(simulate(o,pin,[],bend=2,tension=20,pressure=1.1,wind=.25,frames=70))
        res[-1].name='cl%d'%k
    for r in res:finish(r,.0016)
    o=join(res,'cloth')
for q in sc.objects:q.select_set(q.type=='MESH')
o=[q for q in sc.objects if q.name.startswith('cloth')][0];o.name='cloth'
for q in list(sc.objects):
    if q.type!='MESH':bpy.data.objects.remove(q)
sc.render.engine='CYCLES';sc.cycles.samples=48
w=bpy.data.worlds.new('w');sc.world=w;w.light_settings.distance=.22
for q in sc.objects:
    q.data.materials.clear();mt=bpy.data.materials.new(q.name);mt.use_nodes=True;q.data.materials.append(mt)
    ca=q.data.color_attributes.new('Color','FLOAT_COLOR','POINT');q.data.color_attributes.active_color=ca
    for z in sc.objects:z.select_set(z==q)
    bpy.context.view_layer.objects.active=q
    bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{WHICH}.blend')
