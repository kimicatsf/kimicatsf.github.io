"""Blender authoring and a compact, deterministic GLB surface export.

Every rigid assembly becomes one primitive. TEXCOORD_0 addresses the graphics
sheet. The two values in TEXCOORD_1 are the paint sample and baked visibility.
The vertex colours give an approximate unlit preview in other glTF viewers.
"""
from array import array
from collections import defaultdict
from math import sin, cos, pi, sqrt
import json
import os
import struct
from pathlib import Path
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
import bpy

from finish import SWATCHES
from shape import parts, axes


def linear(rgb):
    return tuple((int(rgb[i:i+2],16)/255)**2.2 for i in (0,2,4))


def drawable(name):
    return name not in ('Glass','Graphic','HelmetLens','Glazing','Canopy')


def bake(batch,samples,selected=None):
    if not samples:return {}
    verts=[];faces=[]
    for p in batch:
        if not p.occluder or not drawable(p.group):continue
        base=len(verts)
        verts.extend(p.vertices)
        faces.extend([tuple(i+base for i in f) for f in p.faces])
    if not verts:return {}
    bvh=BVHTree.FromPolygons(verts, faces)
    directions=[]
    for i in range(samples):
        r=(i+.5)/samples
        a=pi*(sqrt(5)-1)*i
        directions.append((sqrt(r)*cos(a),sqrt(r)*sin(a),sqrt(1-r)))
    result={};cache={}
    for p in (batch if selected is None else selected):
        if not drawable(p.group):continue
        values=[]
        for point,n in zip(p.vertices,p.normals):
            key=tuple(round(c,5) for c in point)+tuple(round(c,3) for c in n)
            if key in cache:
                values.append(cache[key])
                continue
            tx,ty,_=axes(n)
            origin=point+n*.00145
            occ=0
            for a,b,c in directions:
                dist=bvh.ray_cast(origin,tx*a+ty*b+n*c,.63)[3]
                if dist is not None:
                    occ+=1/(1+dist*4.6)
            value=max(.095,1-occ/samples)
            cache[key]=value
            values.append(value)
        result[id(p)]=values
    return result


HUB=('Steering','Hands','RightHand','Upshift','Downshift')


def save_blender(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat=[]
    for name,rgb,rough,metal in SWATCHES:
        m=bpy.data.materials.new(name)
        m.diffuse_color=(*linear(rgb),1)
        m.roughness=rough;m.metallic=metal
        mat.append(m)
    groups={}
    for p in parts:
        if p.group not in groups:
            collection=bpy.data.collections.new(p.group)
            bpy.context.scene.collection.children.link(collection)
            groups[p.group]=collection
        g=bpy.data.meshes.new(p.name)
        g.from_pydata(p.vertices,[],p.faces)
        g.update()
        g.shade_smooth()
        g.normals_split_custom_set_from_vertices(p.normals)
        g.materials.append(mat[p.finish])
        o=bpy.data.objects.new(p.name,g)
        groups[p.group].objects.link(o)
        if p.group in ('Wheel','Brake'):
            for axle,y,offset in [('F',1.204,.8115),('R',-1.371,.8035)]:
                for side,sign in [('R',1),('L',-1)]:
                    node=o if axle+side=='FR' else o.copy()
                    if node!=o:groups[p.group].objects.link(node)
                    node.name=p.name+' '+axle+side
                    node.location=(sign*offset,y,.324)
                    node.scale.x=sign
        elif p.group in HUB:
            o.location=(-.327,.164,.828)
            o.rotation_euler.x=-.325
        elif p.group=='Helmet':
            o.location=(-.327,-.318,1.113)
    bpy.context.scene.render.engine='CYCLES'
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(path).resolve()),compress=True)


def triangles(p):
    for f in p.faces:
        if len(f)==3:
            yield f
        elif len(f)==4:
            a,b,c,d=f
            yield (a,b,c)
            yield (c,d,a)
        else:
            outline=[p.vertices[i] for i in f]
            for tri in tessellate_polygon([outline]):
                yield tuple(f[j] for j in tri)


def save_game(path,samples=0,surfaces=None,shadows=None):
    target=Path(path)
    scene={'asset':{'version':'2.0','generator':'Kimi Coast • Blender body shop'},
           'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'bufferViews':[],'accessors':[]}
    blob=bytearray()
    def access(values,t,components=5126,isindex=False,limits=False):
        data=values.tobytes()
        view={'buffer':0,'byteOffset':len(blob),'byteLength':len(data),'target':34963 if isindex else 34962}
        scene['bufferViews'].append(view)
        a={'bufferView':len(scene['bufferViews'])-1, 'componentType':components,
           'count':len(values)//t,'type':'SCALAR' if t==1 else 'VEC'+str(t)}
        if limits:
            a['min']=[min(values[i::t]) for i in range(t)]
            a['max']=[max(values[i::t]) for i in range(t)]
        if components==5121:a['normalized']=True
        scene['accessors'].append(a)
        blob.extend(data)
        while len(blob)%4:blob.append(0)
        return len(scene['accessors'])-1

    groups=defaultdict(list)
    volumes=defaultdict(list)
    for p in (parts if surfaces is None else surfaces):
        groups[p.group].append(p)
        bake_group='Steering' if p.group in HUB else p.group if p.group in ('Wheel','Brake','Helmet','Wiper') else 'Body'
        volumes[bake_group].append(p)
    if shadows is None:
        shadows={}
        for ps in volumes.values():shadows.update(bake(ps,samples))
    total=0
    for name,ps in groups.items():
        points=array('f');normal=array('f');tex=array('f');paint=array('f');colors=array('B');idx=array('I')
        for p in ps:
            base=len(points)//3
            ambient=shadows.get(id(p))
            tint=linear(SWATCHES[p.finish][1])
            for i,(v,n,uv) in enumerate(zip(p.vertices,p.normals,p.uv)):
                points.extend((v.x,v.z,-v.y))
                normal.extend((n.x,n.z,-n.y))
                tex.extend(uv)
                ao=p.shade*(ambient[i] if ambient else 1)
                paint.extend((p.finish/63,ao))
                colors.extend([*[min(255,round(c*ao*255)) for c in tint],255])
            for f in triangles(p):
                idx.extend([j+base for j in f])
        attrs={'POSITION':access(points,3,limits=True),'NORMAL':access(normal,3),
               'TEXCOORD_0':access(tex,2),'TEXCOORD_1':access(paint,2),'COLOR_0':access(colors,4,5121)}
        index=access(idx,1,5125,True)
        node=len(scene['nodes'])
        scene['scenes'][0]['nodes'].append(node)
        scene['nodes'].append({'name':name,'mesh':node})
        scene['meshes'].append({'name':name,'primitives':[{'attributes':attrs,'indices':index}]})
        total+=len(idx)//3
        print(name, len(ps),'panels',len(points)//3,'vertices',len(idx)//3,'triangles')
    scene['buffers']=[{'byteLength':len(blob)}]
    meta=json.dumps(scene,ensure_ascii=False,separators=(',',':')).encode('utf8')
    meta+=b' '*((-len(meta))%4)
    out=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(blob),len(meta),0x4E4F534A)
    target.write_bytes(out+meta+struct.pack('<II',len(blob),0x004E4942)+blob)
    palette=target.with_suffix('.json')
    palette.write_text(json.dumps(SWATCHES))
    print('Exported',total,'triangles to',str(path))

    return shadows
