import io, sys
sys.path.insert(0, '/home/user/build')
import cairosvg, numpy as np
from PIL import Image, ImageFilter, ImageChops, ImageEnhance, ImageDraw
import gen

vb, body = gen.logo(sub=True)
VW, VH = [float(v) for v in vb.split()[2:]]


def logo_mask(width):
    """Masca (L) a logo-ului complet, la lățimea dată."""
    h = round(width * VH / VW)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{width}" height="{h}" fill="#000">'
           + body.replace('var(--harp,currentColor)', '#000') + '</svg>')
    im = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=width * 2))).resize((width, h), Image.LANCZOS)
    return im.split()[-1]


def logo_rgba(width, text, harp):
    h = round(width * VH / VW)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" fill="{text}">'
           + body.replace('var(--harp,currentColor)', harp) + '</svg>')
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=width * 2))).resize((width, h), Image.LANCZOS)


base = Image.open('og-balanta.jpg').convert('RGB')

# A) logo ars în lemnul tocătorului (dreapta jos, lângă burger)
a = base.copy()
w = 205
m = logo_mask(w)
pos = (918, 528)
burn = m.filter(ImageFilter.GaussianBlur(0.8))
halo = m.filter(ImageFilter.GaussianBlur(2.5)).point(lambda v: v * 0.45)
region = a.crop((pos[0], pos[1], pos[0] + w, pos[1] + m.height))
dark = ImageEnhance.Brightness(region).enhance(0.38)
dark = Image.blend(dark, Image.new('RGB', region.size, (38, 18, 8)), 0.35)
scorch = ImageEnhance.Brightness(region).enhance(0.72)
r = Image.composite(scorch, region, halo)
r = Image.composite(dark, r, burn)
# mic relief: margine luminată sus
hi = ImageChops.offset(m, 0, 1)
hi = ImageChops.subtract(m, hi).point(lambda v: v * 0.25)
r = Image.composite(ImageEnhance.Brightness(r).enhance(1.25), r, hi)
a.paste(r, pos)
a.save('brand-a-lemn.jpg', quality=88)

# B) logo în verdeața din fundal, alb-crem cu lumină difuză (stânga sus)
b = base.copy().convert('RGBA')
w = 340
lg = logo_rgba(w, '#fff6e0', '#f2c45a')
alpha = lg.split()[-1]
big = Image.new('L', (lg.width + 60, lg.height + 60), 0); big.paste(alpha, (30, 30))
glow = Image.new('RGBA', big.size, (255, 236, 190, 0))
glow.putalpha(big.filter(ImageFilter.GaussianBlur(10)).point(lambda v: v * 0.45))
lg.putalpha(alpha.point(lambda v: v * 0.92))
pad = Image.new('RGBA', big.size, (0, 0, 0, 0))
pad.alpha_composite(glow, (0, 0))
pad.alpha_composite(lg, (30, 30))
b.alpha_composite(pad, (6, 10))
b.convert('RGB').save('brand-b-fundal.jpg', quality=88)

# C) bandă verde în stânga cu logo, poza alăturată
src = Image.open('balanta-clean.png').convert('RGB')
band_w = 330
ph_w = 1200 - band_w
y0, y1 = 90, 755
H = y1 - y0; W = round(H * ph_w / 630)
cx = 800
photo = src.crop((cx - W // 2, y0, cx - W // 2 + W, y1)).resize((ph_w, 630), Image.LANCZOS)
photo = ImageEnhance.Contrast(photo).enhance(1.04)
photo = ImageEnhance.Color(photo).enhance(1.05)
c = Image.new('RGB', (1200, 630), (14, 59, 44))
c.paste(photo, (band_w, 0))
d = ImageDraw.Draw(c)
d.rectangle((band_w - 4, 0, band_w - 1, 630), fill=(224, 173, 58))
lg = logo_rgba(270, '#ffffff', '#e0ad3a')
c.paste(lg, ((band_w - 4 - lg.width) // 2, (630 - lg.height) // 2 - 20), lg)
# „ARAD” sub logo, cu fontul Work Sans din site
gen_d, gw, _ = gen.text_path('/home/user/repo/sketches/assets/fonts/work-sans-500-latin.woff2', 'ARAD', 22, 0, 0, tracking=7)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -18 {gw:.0f} 22" width="{gw*2:.0f}" height="44">'
       f'<path d="{gen_d}" fill="#e0ad3a"/></svg>')
t = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).resize((round(gw), 22), Image.LANCZOS)
c.paste(t, ((band_w - 4 - t.width) // 2, (630 + lg.height) // 2 + 4), t)
c.save('brand-c-banda.jpg', quality=88)
print('ok')
