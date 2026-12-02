# Side-by-side: reference frame (video second) | our render of the couple at the same moment.
# usage: python3 tools/compare.py out/cmp.png VT [VT ...]   (renders out/shot_VT.png via tools/shot.sh first)
import sys, subprocess
from PIL import Image
out, args = sys.argv[1], sys.argv[2:]
zoom = 1
if args and args[0].startswith('zoom='): zoom = float(args[0][5:]); args = args[1:]
vts = [float(v) for v in args]
crop = (1120, 560, 1440, 800) if zoom == 1 else (860, 160, 1700, 1000)
tiles = []
for vt in vts:
    shot = f'out/shot_{vt:g}.png'
    subprocess.run(['tools/shot.sh', shot, '1920', '1080', f'vt={vt}&nointro&w=3&zoom={zoom}'], check=True)
    ours = Image.open(shot).crop(crop).resize((420, 315))
    ref = Image.open(f'ref/v_{int(vt):04d}.jpg').resize((420, 236))
    tile = Image.new('RGB', (420, 555), (0, 0, 0))
    tile.paste(ref, (0, 0)); tile.paste(ours, (0, 240))
    tiles.append(tile)
sheet = Image.new('RGB', (420 * len(tiles), 555))
for k, t in enumerate(tiles): sheet.paste(t, (420 * k, 0))
sheet.save(out)
