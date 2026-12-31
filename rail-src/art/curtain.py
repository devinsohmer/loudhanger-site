import re
src=open('/tmp/art/bill.py').read();head=src[:src.index("# the light comes from")]
exec(head)
import mathutils
if what=='curtain':
    # one pleated cloth panel, hung from rings on a brass rail
    sun(2.0,.10,(math.radians(56),0,math.radians(-38)));light((-1.8,-2.4,1.2),1.2,12)
    W0,H0=1.0,1.36;nx,nz=700,260;rng=np.random.default_rng(5);n=9
    ph=np.cumsum(rng.uniform(.82,1.18,n+1));ph=(ph-ph[0])/(ph[-1]-ph[0])
    v=[];f=[];uv=[]
    for j in range(nz+1):
        t=j/nz;z=-t*H0
        for i in range(nx+1):
            u=i/nx;k=np.interp(u,ph,range(n+1));a=2*math.pi*k
            amp=.034+.034*min(1,t*2.2)+.010*math.sin(3*t+k*2.1)
            s=math.cos(a);y=-amp*(math.copysign(abs(s)**.9,s))
            x=(u-.5)*W0+.030*math.sin(a+.5)*min(1,t*2+.3)+.010*math.sin(k*1.7+t*3.2)*t
            y+=-.006*math.sin(z*26+k*3)*max(0,.12-t)*8*.4
            v.append((x,y,z+.006*math.cos(a)*t));uv.append((u,t))
    for j in range(nz):
        for i in range(nx):
            q=j*(nx+1)+i;f.append((q,q+1,q+nx+2,q+nx+1))
    def cl(t,b):
        tc=t.nodes.new('ShaderNodeAttribute');tc.attribute_name='cuv'
        def w(d,s):
            x=t.nodes.new('ShaderNodeTexWave');x.bands_direction=d;x.inputs['Scale'].default_value=s;x.inputs['Distortion'].default_value=1;t.links.new(tc.outputs['Vector'],x.inputs['Vector']);return x
        a,bb=w('X',75),w('Y',70);ad=t.nodes.new('ShaderNodeMath');t.links.new(a.outputs['Fac'],ad.inputs[0]);t.links.new(bb.outputs['Fac'],ad.inputs[1])
        bm=t.nodes.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.12;bm.inputs['Distance'].default_value=.004;t.links.new(ad.outputs[0],bm.inputs['Height']);t.links.new(bm.outputs['Normal'],b.inputs['Normal'])
        # hem and heading stitches, plum thread on pink cloth
        sp=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(tc.outputs['Vector'],sp.inputs[0])
        def m(op,x,y):
            q=t.nodes.new('ShaderNodeMath');q.operation=op
            for i,z in enumerate((x,y)):
                if isinstance(z,(int,float)):q.inputs[i].default_value=z
                elif z is not None:t.links.new(z,q.inputs[i])
            return q.outputs[0]
        def band(c):return m('LESS_THAN',m('ABSOLUTE',m('SUBTRACT',sp.outputs[1],c),None),.0024)
        dash=m('LESS_THAN',m('FRACT',m('MULTIPLY',sp.outputs[0],64),None),.62)
        st=m('MULTIPLY',dash,m('MAXIMUM',m('MAXIMUM',band(.048),band(.935)),band(.946)))
        mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';t.links.new(st,mx.inputs[0]);mx.inputs[6].default_value=(1,.17,.36,1);mx.inputs[7].default_value=(.045,.004,.05,1);t.links.new(mx.outputs[2],b.inputs['Base Color'])
    o=mesh('c',v,f,mat('c',(1,.2,.4),.8,0,cl,.5))
    at=o.data.attributes.new('cuv','FLOAT_VECTOR','POINT');at.data.foreach_set('vector',np.array([(a,b,0) for a,b in uv],'f').ravel())
    so=o.modifiers.new('s','SOLIDIFY');so.thickness=.006
    brass=mat('b',(.86,.56,.2),.2,1)
    for i in range(n):
        x=((ph[i]+ph[i+1])/2-.5)*W0
        bpy.ops.mesh.primitive_torus_add(location=(x,.0,.044),rotation=(0,math.pi/2,.25),major_radius=.043,minor_radius=.0065,major_segments=64,minor_segments=16);bpy.context.object.data.materials.append(brass);bpy.ops.object.shade_smooth()
    cam(1.10,1.50,0,-.645,900)
elif what=='rod':
    wall(.12);sun(1.75,.13,(math.radians(50),0,math.radians(-36)));light((-1.6,-2.2,1.4),1,9)
    brass=mat('b',(.86,.56,.2),.2,1)
    tube([(-.9,0,0),(-.3,0,0),(.3,0,0),(.9,0,0)],.028,brass)
    for x in(-.9,.9):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.052,location=(x,0,0),segments=48,ring_count=24);bpy.context.object.data.materials.append(brass);bpy.ops.object.shade_smooth()
        box(x*.94,0,0,.02,.075,.075,brass,.008)
    cam(2.0,.25,0,-.03,1400)
elif what=='frame':
    wall(.05);sun(1.75,.13,(math.radians(50),0,math.radians(-36)));light((-1.6,-2.2,1.4),1.2,12,tgt=(0,0,0))
    brass=mat('b',(.86,.56,.2),.24,1);A,B=1.0,.6
    prof=[(0,0),(0,-.05),(.008,-.062),(.02,-.062),(.028,-.050),(.040,-.046),(.052,-.052),(.058,-.045),(.060,-.02),(.060,0)]
    v=[];f=[];m=len(prof)
    for sx,sz in((-1,-1),(1,-1),(1,1),(-1,1)):
        for d,y in prof:v.append((sx*(A/2-d),y,sz*(B/2-d)))
    for c in range(4):
        for k in range(m-1):f.append((c*m+k,c*m+k+1,((c+1)%4)*m+k+1,((c+1)%4)*m+k))
    o=mesh('f',v,f,brass,False);b=o.modifiers.new('b','BEVEL');b.width=.003;b.segments=3
    cam(1.16,.76,.02,-.02,1400)
S.render.filepath=f'/tmp/art/r-{what}.png';bpy.ops.render.render(write_still=True)
