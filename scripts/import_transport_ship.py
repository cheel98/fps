"""Convert the publicly distributed CF Transport Ship BSP to GLB and Rapier hulls.

Run with Python, numpy and Pillow. Downloads only the archive linked on the
GameBanana resource page; does not execute its contents. See asset provenance.
BSP structures: ValveSoftware/source-sdk-2013/src/public/bspfile.h.
"""
import collections
import hashlib
import io
import itertools
import json
import pathlib
import re
import struct
import subprocess
import urllib.request
import zipfile

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / '.test-artifacts/transport-source'
OUT = ROOT / 'public/assets/transport-ship'
SCALE = 0.025
CENTER = np.array([190, 190, 64])
SOURCE = 'https://gamebanana.com/dl/288721'
MD5 = 'd1fa4c54cc8f59e65001d128ddc06900'


def world(points):
    return ((np.asarray(points) - CENTER)[:, [0, 2, 1]] * SCALE).astype('<f4')


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    archive = CACHE / 'cf_transport_ship_2.rar'
    if not archive.exists():
        urllib.request.urlretrieve(SOURCE, archive)
    assert hashlib.md5(archive.read_bytes()).hexdigest() == MD5, 'Source archive checksum mismatch'
    bsp = CACHE / 'maps/cf_transportship.bsp'
    if not bsp.exists():
        subprocess.run(['tar', '-xf', str(archive), '-C', str(CACHE)], check=True)
    data = bsp.read_bytes()
    assert data[:8] == b'VBSP\x14\0\0\0'

    def lump(index):
        offset, length, _, _ = struct.unpack_from('<4i', data, 8 + index * 16)
        return data[offset:offset + length]

    def rows(index, fmt):
        return list(struct.iter_unpack(fmt, lump(index)))

    pak = zipfile.ZipFile(io.BytesIO(lump(40)))
    files = {name.lower(): name for name in pak.namelist()}

    def read(name):
        return pak.read(files[name.lower()])

    def texture(name):
        vtf = read('materials/' + name + '.vtf')
        w, h, flags, frames = struct.unpack_from('<HHIH', vtf, 16)
        fmt = struct.unpack_from('<I', vtf, 52)[0]
        assert frames == 1 and not flags & 0x4000, 'Animated/cube VTF unsupported'
        if fmt in (13, 14, 15):
            size = ((w + 3) // 4) * ((h + 3) // 4) * (8 if fmt == 13 else 16)
            return Image.frombytes('RGBA', (w, h), vtf[-size:], 'bcn', ({13: 1, 14: 2, 15: 3}[fmt], 'DXT'))
        if fmt in (0, 2, 3, 12):
            mode, order = {0: ('RGBA', 'RGBA'), 2: ('RGB', 'RGB'), 3: ('RGB', 'BGR'), 12: ('RGBA', 'BGRA')}[fmt]
            return Image.frombytes(mode, (w, h), vtf[-w * h * len(mode):], 'raw', order).convert('RGBA')
        raise ValueError(f'Unsupported VTF {name}: {fmt}')

    doc = {'asset': {'version': '2.0', 'generator': 'ToonStrike BSP importer',
            'copyright': 'Original map: SmileGate. Community port: Riding crab snails / ElysiumLeoSK. See SOURCE.md.'},
        'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'CF Transport Ship'}],
        'meshes': [{'primitives': []}], 'materials': [], 'textures': [], 'images': [],
        'samplers': [{'wrapS': 10497, 'wrapT': 10497, 'magFilter': 9729, 'minFilter': 9987}],
        'buffers': [], 'bufferViews': [], 'accessors': []}
    binary = bytearray()

    def buffer_view(blob):
        binary.extend(b'\0' * (-len(binary) % 4))
        index = len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(binary), 'byteLength': len(blob)})
        binary.extend(blob)
        return index

    def accessor(values, kind):
        values = np.asarray(values, dtype='<f4')
        index = len(doc['accessors'])
        doc['accessors'].append({'bufferView': buffer_view(values.tobytes()), 'componentType': 5126,
            'count': len(values), 'type': kind, 'min': values.min(axis=0).tolist(), 'max': values.max(axis=0).tolist()})
        return index

    texdata = rows(2, '<3f5i')
    strings = lump(43)
    offsets = rows(44, '<i')
    names = [strings[o[0]:].split(b'\0', 1)[0].decode() for o in offsets]
    texinfo = rows(6, '<16f2i')
    vertices = np.asarray(rows(3, '<3f'))
    edges = rows(12, '<2H')
    surfedges = [e[0] for e in rows(13, '<i')]
    planes = np.asarray(rows(1, '<4fi'))[:, :4]
    models = rows(14, '<9f3i')
    faces = lump(7)
    materials = {}
    grouped = collections.defaultdict(lambda: [[], [], []])
    omitted = collections.Counter()
    source_faces = []

    for i in range(models[0][-1]):
        plane, side, _, first, count, info = struct.unpack_from('<HBBihh', faces, i * 56)
        if info < 0 or count < 3:
            continue
        tex = texinfo[info]
        td = texdata[tex[-1]]
        name = names[td[3]]
        if name.lower().startswith('tools/') or tex[-2] & (4 | 128 | 512):
            omitted[name] += 1
            continue
        if name not in materials:
            vmt = read('materials/' + name + '.vmt').decode(errors='replace') if 'materials/' + name.lower() + '.vmt' in files else ''
            include = re.search(r'"include"\s+"([^"]+)"', vmt, re.I)
            if include and include[1].lower() in files:
                vmt += read(include[1]).decode(errors='replace')
            match = re.search(r'"?\$basetexture"?\s+"([^"]+)"', vmt, re.I)
            base = (match[1] if match else name).replace(chr(92), '/')
            if 'materials/' + base.lower() + '.vtf' not in files:
                omitted[name] += 1
                continue
            image = texture(base)
            png = io.BytesIO(); image.save(png, format='PNG', optimize=True)
            img_index = len(doc['images'])
            doc['images'].append({'bufferView': buffer_view(png.getvalue()), 'mimeType': 'image/png', 'name': base})
            doc['textures'].append({'source': img_index, 'sampler': 0})
            mat = {'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': img_index}, 'metallicFactor': 0, 'roughnessFactor': 1}, 'doubleSided': False}
            if re.search(r'\$(alphatest|translucent)"?\s+"?1', vmt, re.I):
                mat.update(alphaMode='MASK', alphaCutoff=0.4, doubleSided=True)
            materials[name] = len(doc['materials']); doc['materials'].append(mat)
        polygon = []
        for edge_index in surfedges[first:first + count]:
            polygon.append(vertices[edges[abs(edge_index)][0 if edge_index >= 0 else 1]])
        polygon = np.asarray(polygon)
        normal = planes[plane, :3] * (-1 if side else 1)
        # The axis swap reverses handedness. Check winding against BSP normals.
        uv = np.column_stack(((polygon @ np.array(tex[:3]) + tex[3]) / td[4],
                              (polygon @ np.array(tex[4:7]) + tex[7]) / td[5]))
        p = world(polygon)
        n = normal[[0, 2, 1]]
        group = grouped[name]
        source_faces.append((polygon, normal))
        for j in range(1, count - 1):
            indices = [0, j, j + 1]
            if np.dot(np.cross(p[j] - p[0], p[j + 1] - p[0]), n) < 0:
                indices = [0, j + 1, j]
            for idx in indices:
                group[0].append(p[idx]); group[1].append(n); group[2].append(uv[idx])

    for name, (pos, normals, uv) in grouped.items():
        doc['meshes'][0]['primitives'].append({'attributes': {'POSITION': accessor(pos, 'VEC3'),
            'NORMAL': accessor(normals, 'VEC3'), 'TEXCOORD_0': accessor(uv, 'VEC2')}, 'material': materials[name]})
    doc['buffers'] = [{'byteLength': len(binary)}]
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    binary.extend(b'\0' * (-len(binary) % 4))
    glb = struct.pack('<3I', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binary))
    glb += struct.pack('<2I', len(js), 0x4E4F534A) + js + struct.pack('<2I', len(binary), 0x004E4942) + binary
    (OUT / 'transport-ship.glb').write_bytes(glb)

    # Keep original convex brush volumes, including floors and tunnels.
    # Do not substitute AABBs: those would fill doors and sloping passages.
    nodes = rows(5, '<3i6h2H2h')
    leaves = lump(10)
    leafbrushes = [b[0] for b in rows(17, '<H')]
    world_brushes = set()
    stack = [models[0][9]]
    while stack:
        index = stack.pop()
        if index >= 0:
            stack.extend(nodes[index][1:3])
        else:
            leaf = -index - 1
            first, count = struct.unpack_from('<2H', leaves, leaf * 32 + 24)
            world_brushes.update(leafbrushes[first:first + count])
    brushes = rows(18, '<3i'); sides = rows(19, '<Hhhh')
    hulls = []; radar = []
    for index in sorted(world_brushes):
        first, count, contents = brushes[index]
        if not contents & (1 | 2 | 8 | 65536):
            continue
        brush_planes = planes[[sides[first + j][0] for j in range(count)]]
        coords = []
        for triple in itertools.combinations(brush_planes, 3):
            triple = np.asarray(triple)
            if abs(np.linalg.det(triple[:, :3])) < 1e-7:
                continue
            point = np.linalg.solve(triple[:, :3], triple[:, 3])
            if np.all(brush_planes[:, :3] @ point - brush_planes[:, 3] <= 0.02):
                coords.append(point)
        if len(coords) < 4:
            continue
        points = np.unique(np.round(world(coords), 4), axis=0)
        if len(points) < 4:
            continue
        hulls.append(points.flatten().tolist())
        lo, hi = points.min(axis=0), points.max(axis=0)
        # Radar shows obstacles above deck level, excluding floor/sky volumes.
        if lo[1] >= -0.1 and hi[1] > 0.7 and lo[1] < 4 and hi[0]-lo[0] < 22 and hi[2]-lo[2] < 30:
            center = (lo + hi) / 2; size = hi - lo
            radar.append([float(center[0]), float(center[2]), float(size[0]), float(size[2]), float(size[1]), float(lo[1])])

    entities = [dict(re.findall(r'"([^"]+)"\s+"([^"]*)"', block)) for block in re.findall(r'\{([^{}]*)\}', lump(0).decode())]
    spawns = []
    for cls in ['info_player_counterterrorist', 'info_player_terrorist']:
        team = []
        # Pick separated positions across each source spawn bay.
        candidates = [e for e in entities if e.get('classname') == cls]
        for idx in ([0, 3, 8, 9, 10] if cls.endswith('counterterrorist') else [0, 2, 4, 8, 10]):
            pos = np.array(list(map(float, candidates[idx]['origin'].split())))
            ground = -1e9
            for polygon, normal in source_faces:
                if normal[2] < 0.99 or not np.all(pos[:2] >= polygon[:, :2].min(axis=0) - 0.01) or not np.all(pos[:2] <= polygon[:, :2].max(axis=0) + 0.01):
                    continue
                z = polygon[0][2]
                if z <= pos[2] and z > ground:
                    ground = z
            assert ground > -1000, 'No spawn floor'
            pos[2] = ground + 0.6
            p = world([pos])[0].tolist()
            team.append({'x': round(p[0], 4), 'y': round(p[1], 4), 'z': round(p[2], 4)})
        spawns.append(team)
    physics = {'source': 'CF Transport Ship / GameBanana 111054', 'scale': SCALE,
        'hulls': hulls, 'radar': np.round(radar, 4).tolist(), 'spawns': spawns}
    (ROOT / 'shared/transport-ship.json').write_text(json.dumps(physics, separators=(',', ':')), encoding='utf-8')
    # Original skybox textures are supplied by the same archive.
    for suffix in ['rt', 'lf', 'up', 'dn', 'ft', 'bk']:
        texture('skybox/cf_ship' + suffix).convert('RGB').save(OUT / (suffix + '.jpg'), quality=90)
    report = {'sourceArchiveMD5': MD5, 'glbBytes': len(glb), 'materials': len(materials),
        'triangles': sum(len(g[0]) // 3 for g in grouped.values()), 'collisionHulls': len(hulls),
        'omittedFaces': dict(omitted), 'spawns': spawns, 'staticProps': 'Small Source-engine lamps, clock and gutter props omitted; world geometry and textures retained.'}
    (CACHE / 'conversion-report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
