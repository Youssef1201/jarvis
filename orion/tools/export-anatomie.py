import bpy,json,re,numpy as np,sys
bpy.ops.wm.open_mainfile(filepath="/tmp/src/zx/Z-Anatomy/Startup.blend",load_ui=False,use_scripts=False)
SYS={'1: Skeletal system':'os','2: Muscular insertions':'insertion','3: Joints':'articulation','4: Muscular system':'muscle','5: Cardiovascular system':'vaisseau','6: Lymphoid organs':'lymphe','7: Nervous system & Sense organs':'nerf','8: Visceral systems':'viscere','9: Regions of human body':'peau'}
objs=[]
for o in bpy.data.objects:
    try: n=o.name; cs=[c.name for c in o.users_collection]
    except UnicodeDecodeError: continue
    s=next((SYS[c] for c in cs if c in SYS),None)
    if not s: continue
    objs.append((o,n,cs,s))
for o,n,cs,s in objs:
    if o.type=='MESH':
        for m in o.modifiers:
            if m.type=='SUBSURF':
                m.levels=1 if len(o.data.polygons)<1500 else 0; m.show_viewport=True
            elif m.type in('WIREFRAME',): m.show_viewport=False
            elif m.type!='HOOK': m.show_viewport=True
    elif o.type=='CURVE':
        o.data.resolution_u=min(o.data.resolution_u,3); o.data.render_resolution_u=0
        o.data.bevel_resolution=min(o.data.bevel_resolution,1)
    o.hide_viewport=False
for c in bpy.data.collections: c.hide_viewport=False
def un(lc):
    lc.exclude=False; lc.hide_viewport=False
    for k in lc.children: un(k)
un(bpy.context.view_layer.layer_collection)
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
V=open('/tmp/work/raw/v.bin','wb'); I=open('/tmp/work/raw/i.bin','wb')
man=[];lm=[];grp=[];vo=io=0
for o,n,cs,s in objs:
    p=o.parent.name if o.parent else None
    mw=np.array(o.matrix_world)
    if n.endswith(('.i','.j')) and o.type=='MESH':
        try:
            e=o.evaluated_get(dg); me=e.to_mesh(); vs=[list(e.matrix_world@v.co) for v in me.vertices]
            pts=[list(v) for v in vs]; e.to_mesh_clear()
            lm.append(dict(n=n,p=p,pts=pts,sys=s))
        except Exception as ex: print('LMERR',n,ex)
        continue
    if o.type=='FONT':
        gp=o.parent.name if o.parent else None
        grp.append(dict(n=n,p=gp,loc=list(o.matrix_world.translation),sys=s)); continue
    if n.endswith('.g') or n.endswith('.st'): continue
    e=o.evaluated_get(dg)
    try: me=e.to_mesh()
    except Exception as ex: print('ERR',n,ex); continue
    if not me or not len(me.polygons):
        print('EMPTY',o.type,n); continue
    me.calc_loop_triangles()
    v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v)
    t=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t)
    M=np.array(e.matrix_world); v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    if np.linalg.det(M[:3,:3])<0: t=t.reshape(-1,3)[:,::-1].reshape(-1)
    v=v.astype(np.float32)
    V.write(v.tobytes()); I.write(t.astype(np.uint32).tobytes())
    man.append(dict(n=n,p=p,sys=s,c=cs,t=o.type,mat=[m.material.name for m in o.material_slots if m.material][:2],vo=vo,vc=len(v),io=io,ic=len(t),bb=[v.min(0).tolist(),v.max(0).tolist()]))
    vo+=len(v); io+=len(t); e.to_mesh_clear()
json.dump(dict(structs=man,landmarks=lm,groups=grp),open('/tmp/work/raw/man.json','w'))
print('TOTAL',len(man),'v',vo,'tris',io//3,'landmarks',len(lm),'groups',len(grp))
