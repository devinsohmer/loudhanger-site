import bpy,json,struct,numpy as np
names=['tee','hoodie','tote','towel','socks'];blob=bytearray();head={}
for n in names:
    bpy.ops.wm.open_mainfile(filepath=f'/tmp/art/out/{n}.blend');parts={}
    for o in bpy.context.scene.objects:
        k=o.name.split('.')[0]
        if k not in('cloth','metal','wood','strap','cord'):print('skip',o.name);continue
        me=o.data;me.calc_loop_triangles()
        ul=me.uv_layers.active;ca=me.color_attributes.get('Color')
        if n=='towel' and k=='cloth':
            for v in me.vertices:v.co.y+=0
        V={};idx=[];P=[];N=[];U=[];A=[];cn=me.corner_normals
        flat=k=='strap'
        for t in me.loop_triangles:
            for li in t.loops:
                vi=me.loops[li].vertex_index;uv=tuple(ul.data[li].uv) if ul else (0,0)
                nn=cn[li].vector if (k in('strap','wood','metal')) else me.vertices[vi].normal
                key=(vi,round(uv[0]*4096),round(uv[1]*4096))+((round(nn.x*9),round(nn.y*9),round(nn.z*9)) if k in('strap','wood') else ())
                if key not in V:
                    V[key]=len(P);c=me.vertices[vi].co;P.append((c.x,c.z,-c.y));N.append((nn.x,nn.z,-nn.y));U.append(uv);A.append(ca.data[vi].color[0] if ca else 1)
                idx.append(V[key])
        P=np.array(P);N=np.array(N);U=np.clip(np.array(U),0,1);A=np.clip(np.array(A),0,1)
        assert len(P)<65536
        q=(np.round(P*32767)).astype('<i2');q=np.hstack([q,np.zeros((len(q),1),'<i2')])
        nb=np.hstack([np.round(N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6)*127),np.zeros((len(N),1))]).astype('i1')
        d={'v':len(P),'i':len(idx)}
        for kk,arr in(('p',q),('n',nb),('u',np.round(U*65535).astype('<u2')),('a',np.round(np.repeat(A[:,None],4,1)*255).astype('u1')[:, :1].repeat(4,1)),('x',np.array(idx,'<u2'))):
            while len(blob)%4:blob.append(0)
            d[kk]=len(blob);blob.extend(arr.tobytes())
        parts[k]=d;print(n,k,len(P),len(idx)//3,'ao',A.min(),A.mean())
    head[n]=parts
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*((4-len(h)%4)%4)
open('/tmp/art/site/rail.bin','wb').write(struct.pack('<I',len(h))+h+blob);print(len(blob))
