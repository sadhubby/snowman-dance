# One tile per beat of the video, labelled bar.beat and video time.
#   (prep) ffmpeg -ss 4 -t 76.2 -i input/dance.mp4 -vf scale=256:144 -q:v 4 -start_number 0 ref/f25/f_%05d.jpg
#   python3 tools/beatsheet.py out/beats_%d.png [bars_per_sheet=8]
import sys, os
from PIL import Image, ImageDraw
BPM, PHASE = 104.895, 0.156   # keep in sync with CONFIG.BPM / CONFIG.BEAT_PHASE
beat = 60 / BPM
out = sys.argv[1]; per = int(sys.argv[2]) if len(sys.argv) > 2 else 8
nbeats = int((76 - PHASE) / beat) + 1
W, H = 256, 144
for s0 in range(0, (nbeats + 3 * per - 1) // (3 * per)):
    sheet = Image.new('RGB', (W * 3, (H + 2) * per), (0, 0, 0)); d = ImageDraw.Draw(sheet)
    for k in range(3 * per):
        b = s0 * 3 * per + k
        if b >= nbeats: break
        t = PHASE + b * beat; f = round(t * 25)
        p = f'ref/f25/f_{f:05d}.jpg'
        if not os.path.exists(p): continue
        x, y = (k % 3) * W, (k // 3) * (H + 2)
        sheet.paste(Image.open(p), (x, y))
        d.rectangle([x, y, x + 92, y + 13], fill=(0, 0, 0))
        d.text((x + 3, y + 1), f'{b // 3 + 1}.{b % 3 + 1}  v{t + 4:.2f}', fill=(255, 255, 0) if b % 3 == 0 else (200, 200, 200))
    sheet.save(out % s0)
    print(out % s0)
