"""Bake distance meshes from the approved equipment. Requires numpy and fast-simplification."""
from pathlib import Path
import json
import struct
import numpy as np
from fast_simplification import simplify

assets = Path(__file__).resolve().parents[2] / 'assets'
source = (assets / 'muster-kits.glb').read_bytes()
length = struct.unpack_from('<I', source, 12)[0]
scene = json.loads(source[20:20 + length])
binary = memoryview(source)[28 + length:]
out = dict(asset={'version': '2.0'}, scene=0, scenes=[{'nodes': []}], nodes=[], meshes=[], accessors=[], bufferViews=[])
data = bytearray()
types = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
sizes = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(index, doc=scene, buf=binary):
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    fmt, size = np.dtype(types[a['componentType']]), sizes[a['type']]
    return np.ndarray((a['count'],size), fmt, buf, v.get('byteOffset',0)+a.get('byteOffset',0),
                      strides=(v.get('byteStride',size*fmt.itemsize),fmt.itemsize))


def add(values, attr, bounds=False):
    data.extend(bytes((-len(data)) % 4))
    raw = values.astype(types[attr['componentType']]).tobytes()
    view = len(out['bufferViews'])
    out['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(raw)))
    data.extend(raw)
    a = {k: attr[k] for k in ('componentType', 'type', 'normalized') if k in attr}
    a.update(bufferView=view, count=len(values))
    if bounds:
        a.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())
    out['accessors'].append(a)
    return len(out['accessors']) - 1


bows = {'prop_long-bow': (0, .769, -.169), 'prop_recurve-bow': (0, .582, -.209), 'prop_crossbow': (1, .371, .393)}


def bow_geometry(base, p, triangles, arrays):
    axis, span, line = bows[base]
    across = axis == 1
    if across:
        keep = arrays['COLOR_0'][triangles[:, 0], 0] != 19
    else:
        keep = np.ptp(p[triangles][:, :, 0], axis=1) < 0.85
    triangles = triangles[keep]
    # Bring the draw line onto the original clip's nock in the kept grip
    # frame. Ends stay on the stave, the centre follows the actual string joint.
    p = p.copy()
    blend = np.minimum(1.0, np.abs(p[:, axis]) / span) ** 1.6
    if across:
        p[:, 0] += (.384 - line) * blend
        p[:, 2] -= .034 * blend
    else:
        p[:, 1] += (-.271 - line) * blend
    return p, triangles


def bow_string(base, attrs, faces):
    axis, span, _ = bows[base]
    across = axis == 1
    for end in (1, -1):
        points = np.array([[.384, end*span, 0], [.384, 0, 0]]) if across else np.array([[end*span, -.271, 0], [0, -.271, 0]])
        a, b = (32 if end == 1 else 33, 24) if across else (30 if end == 1 else 31, 25)
        pos = np.repeat(points, 3, axis=0)
        for i in range(6):
            phi = 2 * np.pi * i / 3
            pos[i, 1-axis] += .003 * np.cos(phi)
            pos[i, 2] += .003 * np.sin(phi)
        start = len(attrs['POSITION'])
        attrs['POSITION'] = np.vstack([attrs['POSITION'], pos])
        attrs['COLOR_0'] = np.vstack([attrs['COLOR_0'], np.tile([59,45,30,255], (6,1))])
        attrs['_BONES'] = np.vstack([attrs['_BONES'], [[b,0,0,0]]*3 + [[a,0,0,0]]*3])
        attrs['_WEIGHTS'] = np.vstack([attrs['_WEIGHTS'], np.tile([255,0,0,0], (6,1))])
        link = [[j,(j+1)%3,j+3] for j in range(3)] + [[(j+1)%3,(j+1)%3+3,j+3] for j in range(3)]
        faces = np.vstack([faces, np.array(link)+start])
    return faces


def bake(name, prim, budget, base, board=None, panel=False):
    attrs = prim['attributes']
    p = read(attrs['POSITION'])
    triangles = read(prim['indices']).reshape(-1, 3)
    arrays = {k: read(v) for k, v in attrs.items() if k != '_MAILUV'}
    if board is not None:
        # Decimating across the iron/wood boundary makes narrow planks disappear at distance.
        mask = np.all(arrays['COLOR_0'][:,:3] == board,axis=1)[triangles].all(axis=1)
        used, local = np.unique(triangles[mask if panel else ~mask],return_inverse=True)
        triangles = local.reshape(-1,3)
        arrays = {k:v[used].copy() for k,v in arrays.items()}
        p = arrays['POSITION']
        if panel: arrays['COLOR_0'][:,:3] = 194
    if base in bows:
        p, triangles = bow_geometry(base, p, triangles, arrays)
    # Weld colour seams before reducing. Transfer the nearest original skin and colour
    # at the end, so elbows, helmet rims and shield edges retain their attachments.
    verts, inverse = np.unique(p, axis=0, return_inverse=True)
    faces = inverse.flatten()[triangles].astype(np.int32)
    if len(faces) > budget:
        verts, faces = simplify(verts.astype(np.float64), faces, target_count=budget)
    if not len(faces):
        return
    nearest = np.concatenate([np.argmin(((chunk[:, None] - p) ** 2).sum(axis=2), axis=1)
                              for chunk in np.array_split(verts, 1 + len(verts) // 32)])
    values = {k: verts if k == 'POSITION' else a[nearest] for k, a in arrays.items()}
    if base in bows:
        faces = bow_string(base, values, faces)
    attributes = {k: add(a, scene['accessors'][attrs[k]], k == 'POSITION') for k, a in values.items()}
    index = add(faces.reshape(-1), dict(type='SCALAR', componentType=5123))
    out['meshes'].append({'primitives': [dict(attributes=attributes, indices=index)]})
    out['scenes'][0]['nodes'].append(len(out['nodes']))
    out['nodes'].append(dict(name=name, mesh=len(out['meshes']) - 1))


for node in scene['nodes']:
    name = node.get('name', '')
    prop = name.startswith(('prop_', 'paint_'))
    if '_light_' not in name and not prop:
        continue
    body = name.startswith('body_') and name.endswith('_gear')
    distances = [('field', 575 if body else 112), ('far', 135 if body else 32)]
    if name in bows:
        distances.append(('near', 10000))
    for detail, target in distances:
        n = name + '_' + detail if prop else name.replace('_light_', '_' + detail + '_')
        prim = scene['meshes'][node['mesh']]['primitives'][0]
        board = {'prop_shield-a':[56,32,16], 'prop_shield-c':[38,22,12], 'prop_shield-e':[64,50,29]}.get(name)
        bake(n,prim,target,name,board)
        if board: bake(n.replace('prop_', 'paint_', 1),prim,88 if detail=='field' else 40,name,board,panel=True)

def riding_horse():
    from collections import defaultdict
    source = (assets / 'models.glb').read_bytes()
    length = struct.unpack_from('<I', source, 12)[0]
    doc, buf = json.loads(source[20:20+length]), memoryview(source)[28+length:]
    node = next(n for n in doc['nodes'] if n.get('name') == 'unit.cav.base.gear')
    prim = doc['meshes'][node['mesh']]['primitives'][0]
    attrs = prim['attributes']
    p, colour, bones, weights = (read(attrs[k],doc,buf) for k in ('POSITION','COLOR_0','_BONES','_WEIGHTS'))
    triangles = read(prim['indices'],doc,buf).reshape(-1,3)
    triangles = triangles[np.all(bones[triangles,0] >= 128, axis=1)]
    # Weld duplicate surface vertices. Keep the mane and hoof colour boundaries.
    keys = np.column_stack((np.round(p[triangles.flatten()], 5),colour[triangles.flatten()]))
    _, first, ix = np.unique(keys,axis=0,return_index=True,return_inverse=True)
    used = triangles.flatten()[first]
    pos, col, skin = p[used].copy(), colour[used], np.zeros((len(used),28))
    for j in range(4):
        np.add.at(skin, (np.arange(len(used)),np.maximum(bones[used,j].astype(int)-128,0)), weights[used,j])
    faces = ix.reshape(-1,3)
    edges = defaultdict(list)
    neighbors = [set() for _ in pos]
    for a,b,c in faces:
        for u,v,k in [(a,b,c),(b,c,a),(c,a,b)]:
            edges[tuple(sorted((u,v)))].append(k)
            neighbors[u].add(v)
            neighbors[v].add(u)
    # Round the barrel and chest while keeping the saddle, face and hoof contact.
    # A little volume on the shoulder and rump keeps the riding horse from
    # looking like a flat-sided cart animal in lateral views.
    for j,(x,y,z) in enumerate(pos.copy()):
        if .75 < y < 1.39 and z < .74:
            swell = .065*np.exp(-((z-.43)/.28)**2) + .07*np.exp(-((z+.58)/.34)**2)
            pos[j,0] *= 1+swell
    smooth = pos.copy()
    for j,adj in enumerate(neighbors):
        if not adj or pos[j,1]<.09:
            continue
        boundary = [v for v in adj if len(edges[tuple(sorted((j,v)))])!=2]
        if boundary:
            continue
        strength = .11 if pos[j,2]>.80 else .25
        smooth[j] += strength*(pos[list(adj)].mean(axis=0)-pos[j])
    pts, colours, joints = list(smooth), list(col), list(skin)
    mid = {}
    for edge,adj in edges.items():
        a,b = edge
        point = (pos[a]+pos[b])*.5
        if len(adj)==2 and min(pos[a,1],pos[b,1])>.09:
            point += .17*((pos[adj[0]]+pos[adj[1]])*.5-point)
        mid[edge] = len(pts)
        pts.append(point); colours.append(col[a]); joints.append((skin[a]+skin[b])*.5)
    refined=[]
    for a,b,c in faces:
        ab,bc,ca=[mid[tuple(sorted(edge))] for edge in [(a,b),(b,c),(c,a)]]
        refined.extend([[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]])
    for detail,xyz,colors,influences,tri in [('near',pts,colours,joints,refined),('field',smooth,col,skin,faces)]:
        influences=np.array(influences)
        ix=np.argsort(-influences,axis=1,kind='stable')[:,:4]
        w=np.take_along_axis(influences,ix,axis=1)
        w=np.rint(255*w/np.maximum(1,w.sum(axis=1,keepdims=True))).astype(int)
        w[:,0]+=255-w.sum(axis=1)
        rgba = np.column_stack((colors, np.full(len(colors),255)))
        values={'POSITION':np.asarray(xyz),'COLOR_0':rgba,'_BONES':ix+128,'_WEIGHTS':w}
        formats={k:dict(doc['accessors'][attrs[k]]) for k in values}
        formats['COLOR_0']['type']='VEC4'
        attributes={k:add(a,formats[k],k=='POSITION') for k,a in values.items()}
        inds=add(np.asarray(tri).reshape(-1),dict(type='SCALAR',componentType=5123))
        out['scenes'][0]['nodes'].append(len(out['nodes']))
        out['nodes'].append(dict(name='riding_horse_'+detail,mesh=len(out['meshes'])))
        out['meshes'].append({'primitives':[dict(attributes=attributes,indices=inds)]})


riding_horse()
data.extend(bytes((-len(data)) % 4))
out['buffers'] = [{'byteLength': len(data)}]
header = json.dumps(out, separators=(',', ':')).encode()
header += b' ' * ((-len(header)) % 4)
result = struct.pack('<4sIIII', b'glTF', 2, 28 + len(header) + len(data), len(header), 0x4e4f534a)
(assets / 'field-detail.glb').write_bytes(result + header + struct.pack('<II', len(data), 0x004e4942) + data)
