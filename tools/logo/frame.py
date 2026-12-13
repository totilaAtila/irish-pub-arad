import sys
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw
FR = {'balanta': (800, 90, 755), 'scorpion': (800, 125, 790), 'taur': (800, 95, 755)}
for n, (cx, y0, y1) in FR.items():
    im = Image.open(f'{n}-clean.png').convert('RGB')
    H = y1 - y0; W = round(H * 1200 / 630)
    x0 = max(0, min(im.width - W, cx - W // 2))
    c = im.crop((x0, y0, x0 + W, y1)).resize((1200, 630), Image.LANCZOS)
    c = ImageEnhance.Contrast(c).enhance(1.04)
    c = ImageEnhance.Color(c).enhance(1.05)
    # vinietă discretă
    m = Image.new('L', (1200, 630), 0)
    ImageDraw.Draw(m).ellipse((-150, -120, 1350, 750), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(120))
    dark = ImageEnhance.Brightness(c).enhance(0.82)
    c = Image.composite(c, dark, m)
    c.save(f'og-{n}.jpg', quality=86, optimize=True, progressive=True)
