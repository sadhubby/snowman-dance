# Build 4x4 contact sheets of ref/v_XXXX.jpg (video seconds 4..79), labelled with VIDEO time.
from PIL import Image, ImageDraw
import os
secs = list(range(4, 80))
W, H = 320, 180
for i in range(0, len(secs), 16):
    sheet = Image.new('RGB', (W*4, H*4))
    d = ImageDraw.Draw(sheet)
    for k, s in enumerate(secs[i:i+16]):
        im = Image.open(f'ref/v_{s:04d}.jpg').resize((W, H))
        x, y = (k % 4)*W, (k//4)*H
        sheet.paste(im, (x, y))
        d.rectangle([x+2, y+2, x+48, y+20], fill=(0,0,0))
        d.text((x+6, y+5), f'v{s}', fill=(255,255,0))
    sheet.save(f'ref/sheet_{i//16:02d}.jpg', quality=85)
