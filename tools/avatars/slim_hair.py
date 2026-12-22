#!/usr/bin/env python3
"""tools/avatars/slim_hair.py: shrinks the picture of the hair that came with the chud_* and normie_* models.

The page hides that hair and puts a style from site/avatars3d/hair/ on instead (avatar-looks.js), so its picture only
shows when the hair file is missing. The shape stays: its height sets the avatar's scale. Every other part of the file is
copied byte for byte. Run it after exporting those models again:  python3 tools/avatars/slim_hair.py   (needs Pillow)
"""
import glob, io, json, os, re, struct
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'site', 'avatars3d')
SIZE = 96

def slim(path):
    raw = open(path, 'rb').read()
    n = struct.unpack('<I', raw[12:16])[0]
    doc, body = json.loads(raw[20:20 + n]), raw[20 + n + 8:]
    hair = [i for i in doc['images'] if re.match(r'(short0\d|ponytail\d*|hair)', i['name'])]
    assert len(hair) == 1, (path, [i['name'] for i in doc['images']])
    at = doc['bufferViews'][hair[0]['bufferView']]
    pic = Image.open(io.BytesIO(body[at['byteOffset']:at['byteOffset'] + at['byteLength']]))
    if max(pic.size) <= SIZE:
        return None
    out = io.BytesIO()
    pic.resize((SIZE, SIZE), Image.LANCZOS).save(out, 'WEBP', quality=60, method=6)
    # every slice of the file: a view, or the packed copy its compression extension points at
    slices = []
    for view in doc['bufferViews']:
        packed = view.get('extensions', {}).get('EXT_meshopt_compression')
        slices.append(packed or view)
    assert all(s.get('buffer', 0) == 0 for s in slices), path
    new = bytearray()
    for s in sorted(slices, key=lambda s: s.get('byteOffset', 0)):
        a = s.get('byteOffset', 0)
        data = out.getvalue() if s is at else body[a:a + s['byteLength']]
        while len(new) % 4:
            new.append(0)
        s['byteOffset'], s['byteLength'] = len(new), len(data)
        new += data
    while len(new) % 4:
        new.append(0)
    doc['buffers'][0]['byteLength'] = len(new)
    head = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    head += b' ' * (-len(head) % 4)
    glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(head) + 8 + len(new))
    glb += struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(new), b'BIN\0') + bytes(new)
    open(path, 'wb').write(glb)
    return len(raw), len(glb)

if __name__ == '__main__':
    for where in ('', 'm'):
        for path in sorted(glob.glob(os.path.join(ROOT, where, 'chud_*.glb')) + glob.glob(os.path.join(ROOT, where, 'normie_*.glb'))):
            r = slim(path)
            print(os.path.relpath(path, ROOT), 'already small' if not r else '%d KB, was %d KB' % (r[1] >> 10, r[0] >> 10))
