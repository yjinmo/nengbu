"""public/icon-maskable-512.png 로 안드로이드 앱 아이콘(android-res/)을 만든다. 아이콘을 바꿨을 때만 다시 실행."""
import os
from PIL import Image, ImageDraw

here = os.path.dirname(os.path.abspath(__file__))
web = os.path.dirname(here)
src = Image.open(os.path.join(web, 'public', 'icon-maskable-512.png')).convert('RGBA')
bg = src.getpixel((2, 2))
out = os.path.join(web, 'android-res')
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def mask(size, radius):
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return m


for name, d in dens.items():
    folder = os.path.join(out, f'mipmap-{name}')
    os.makedirs(folder, exist_ok=True)
    # 적응형 아이콘 전경 (108dp, 보이는 영역 안에 안전 영역이 들어가도록 80% 크기)
    fg_size = round(108 * d)
    fg = Image.new('RGBA', (fg_size, fg_size), bg)
    inner = round(fg_size * 0.8)
    off = (fg_size - inner) // 2
    fg.paste(src.resize((inner, inner), Image.LANCZOS), (off, off))
    fg.save(os.path.join(folder, 'ic_launcher_foreground.png'))
    # 예전 안드로이드용 (48dp)
    s = round(48 * d)
    icon = src.resize((s, s), Image.LANCZOS)
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    sq.paste(icon, (0, 0), mask(s, round(s * 0.18)))
    sq.save(os.path.join(folder, 'ic_launcher.png'))
    rd = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    rd.paste(icon, (0, 0), mask(s, s // 2))
    rd.save(os.path.join(folder, 'ic_launcher_round.png'))

os.makedirs(os.path.join(out, 'values'), exist_ok=True)
with open(os.path.join(out, 'values', 'ic_launcher_background.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
            f'    <color name="ic_launcher_background">#{bg[0]:02X}{bg[1]:02X}{bg[2]:02X}</color>\n</resources>\n')
