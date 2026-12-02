"""Bake a compact, ground-centred prop library from the approved Quaternius GLBs.
Run with the path to the scouting checkout's assets/scout directory. Requires numpy and fast-simplification.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np
from fast_simplification import simplify

scout = Path(sys.argv[1])
assets = Path(__file__).resolve().parents[2] / 'assets'
sources = {
    'nature': ['BushBerries_1', 'BushBerries_2', 'Rock_Moss_2', 'WoodLog_Moss', 'TreeStump_Moss', 'Plant_2', 'Willow_1'],
    'village': ['Bench_1', 'Pumpkin_4', 'Wheat_3'],
    'candidates/medieval_village_pack': ['Cart', 'Hay', 'Bags', 'Crate', 'Window_2', 'Door_Round', 'Barrel', 'Cauldron'],
    'candidates/modular_dungeon_1': ['Bucket', 'Chest', 'Table_Small', 'Torch', 'Bag_Standing'],
}
out = dict(asset={'version':'2.0','generator':'RTS settlement prop bake'}, scene=0, scenes=[{'nodes':[]}], nodes=[], meshes=[], accessors=[], bufferViews=[])
binary = bytearray()

def accessor(array, kind, typ):
    while len(binary)%4: binary.append(0)
    view = len(out['bufferViews'])
    out['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=array.nbytes))
    binary.extend(array.tobytes())
    item=dict(bufferView=view,componentType=typ,type=kind,count=len(array))
    if typ==5126: item.update(min=array.min(0).tolist(),max=array.max(0).tolist())
    if typ==5121: item['normalized']=True
    out['accessors'].append(item)
    return len(out['accessors'])-1

def bake(path, name, budget):
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    d=json.loads(raw[20:20+size]); blob=raw[28+size:]
    def read(i):
        a=d['accessors'][i]; v=d['bufferViews'][a['bufferView']]
        typ=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']])
        width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        return np.ndarray((a['count'],width),typ,blob,v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',width*typ.itemsize),typ.itemsize))
    parts=[]
    def visit(i,parent):
        n=d['nodes'][i]
        x,y,z,w=n.get('rotation',[0,0,0,1])
        m=np.eye(4)
        m[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])@np.diag(n.get('scale',[1]*3))
        m[:3,3]=n.get('translation',[0]*3)
        m=parent@(np.reshape(n['matrix'],(4,4)).T if 'matrix' in n else m)
        if 'mesh' in n:
            for p in d['meshes'][n['mesh']]['primitives']:
                v=read(p['attributes']['POSITION'])@m[:3,:3].T+m[:3,3]
                f=read(p['indices']).reshape(-1,3)
                mat=d['materials'][p['material']]['pbrMetallicRoughness']
                assert 'baseColorTexture' not in mat, name
                parts.append((v,f,np.asarray(mat.get('baseColorFactor',[1]*4)[:3])))
        for child in n.get('children',[]): visit(child,m)
    for node in d['scenes'][d.get('scene',0)]['nodes']: visit(node,np.eye(4))
    total=sum(len(f) for _,f,_ in parts)
    verts=[];colours=[];indices=[];offset=0
    for v,f,c in parts:
        # Weld flat-shaded duplicates within each material so reduction preserves the shape.
        v,remap=np.unique(np.round(v,6),axis=0,return_inverse=True); f=remap[f]
        target=max(8,round(len(f)*budget/total))
        if target<len(f): v,f=simplify(v,np.ascontiguousarray(f,dtype=np.int32),target_count=target)
        if not len(f): continue
        verts.append(v);indices.extend((f+offset).ravel());offset+=len(v)
        colours.extend([np.round(np.clip(c,0,1)*255)]*len(v))
    v=np.vstack(verts); lo=v.min(0);hi=v.max(0)
    v=(v-[(hi[0]+lo[0])/2,lo[1],(hi[2]+lo[2])/2])/(hi[1]-lo[1])
    pos=accessor(v.astype('<f4'),'VEC3',5126); col=accessor(np.array(colours,dtype='u1'),'VEC3',5121)
    # glTF colour vertices must begin on a 4-byte boundary.
    cols=out['bufferViews'][out['accessors'][col]['bufferView']]
    del binary[cols['byteOffset']:]
    rgba=np.c_[np.array(colours,dtype='u1'),np.full(len(v),255,dtype='u1')]
    binary.extend(rgba.tobytes());cols['byteLength']=rgba.nbytes;cols['byteStride']=4
    ix=accessor(np.array(indices,dtype='<u2'),'SCALAR',5123)
    idx=len(out['meshes']);out['meshes'].append(dict(name=name,primitives=[dict(attributes={'POSITION':pos,'COLOR_0':col},indices=ix)]))
    out['nodes'].append(dict(name=name,mesh=idx));out['scenes'][0]['nodes'].append(idx)
for folder,names in sources.items():
    for name in names: bake(scout/folder/(name+'.glb'),name,130 if folder=='nature' else 850)
while len(binary)%4: binary.append(0)
out['buffers']=[{'byteLength':len(binary)}]
head=json.dumps(out,separators=(',',':')).encode()
head+=b' '*((-len(head))%4)
result=struct.pack('<4sIIII',b'glTF',2,28+len(head)+len(binary),len(head),0x4e4f534a)+head+struct.pack('<II',len(binary),0x004e4942)+binary
(assets/'settlement-props.glb').write_bytes(result)
print(len(out['nodes']),'settlement props,',len(result),'bytes')