# Contact sheet of couple crops: python3 tools/sheet.py out/s.png <t0> <t1> <step> [cols]
import sys, json, subprocess
from PIL import Image, ImageDraw, ImageFont
out, t0, t1, st = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
ncol = int(sys.argv[5]) if len(sys.argv) > 5 else 8
d = json.loads(subprocess.run(['node', 'tools/frames.js', t0, t1, st], capture_output=True, check=True).stdout)
font = ImageFont.truetype('/usr/share/fonts/liberation-mono-fonts/LiberationMono-Bold.ttf', 11)
cw, ch = 7, 9
tw, th = d['W'] * cw, d['H'] * ch + 14
fr = d['frames']; nrow = (len(fr) + ncol - 1) // ncol
img = Image.new('RGB', (tw * ncol, th * nrow), (6, 9, 20)); dr = ImageDraw.Draw(img)
for k, f in enumerate(fr):
    ox, oy = (k % ncol) * tw, (k // ncol) * th
    dr.rectangle([ox, oy, ox + tw - 1, oy + th - 1], outline=(40, 50, 80))
    dr.text((ox + 3, oy + 2), f"v{f['vt']:g} {f['move']}", fill=(255, 220, 90), font=font)
    for x, y, c, col in f['cells']:
        dr.text((ox + x * cw, oy + 14 + y * ch), c, fill=col, font=font)
img.save(out)
