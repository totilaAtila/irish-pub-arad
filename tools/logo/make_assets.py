import io, cairosvg
from PIL import Image
import gen

R = '/home/user/repo/sketches/'
G, GOLD, CREAM = '#0e3b2c', '#e0ad3a', '#f6f1e4'
W700 = R + 'assets/fonts/work-sans-700-latin.woff2'


def png(svg, size, path=None):
    data = cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size)
    im = Image.open(io.BytesIO(data))
    if path:
        im.save(path, optimize=True)
    return im


def harp_icon(bg_round, harp_h, cy=50, label=None):
    rx = '22' if bg_round else '0'
    body = gen.icon_body(50, cy, harp_h)
    extra = ''
    if label:
        d, w, _ = gen.text_path(W700, label, 13, 0, 0, tracking=1.2)
        d, _, _ = gen.text_path(W700, label, 13, 50 - w / 2, 86, tracking=1.2)
        extra = f'<path d="{d}" fill="{CREAM}"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
            f'<rect width="100" height="100" rx="{rx}" fill="{G}"/>'
            f'<g style="fill:{GOLD};stroke:{GOLD}">{body}</g>{extra}</svg>')


# --- site public: favicon SVG + PNG-uri
fav = harp_icon(True, 74)
open(R + 'favicon.svg', 'w').write(fav)
ico = png(harp_icon(True, 78), 64)
ico.save(R + 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
png(harp_icon(False, 70), 180, R + 'apple-touch-icon.png')

# --- admin PWA: harpă + ADMIN
png(harp_icon(False, 58, cy=40, label='ADMIN'), 192, R + 'admin/icons/icon-192.png')
png(harp_icon(False, 58, cy=40, label='ADMIN'), 512, R + 'admin/icons/icon-512.png')
png(harp_icon(False, 58, cy=40, label='ADMIN'), 180, R + 'admin/icons/apple-touch-icon.png')
# maskable: totul în zona sigură (cerc de 80% în centru)
mask = harp_icon(False, 46, cy=43, label=None)
d, w, _ = gen.text_path(W700, 'ADMIN', 9.5, 0, 0, tracking=0.9)
d, _, _ = gen.text_path(W700, 'ADMIN', 9.5, 50 - w / 2, 76, tracking=0.9)
mask = mask.replace('</svg>', f'<path d="{d}" fill="{CREAM}"/></svg>')
png(mask, 512, R + 'admin/icons/icon-maskable-512.png')

# --- logo complet ca fișier separat (verde + harpă aurie), util și pentru bar
vb, body = gen.logo()
open(R + 'assets/img/logo.svg', 'w').write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" fill="{G}">'
    f'<title>Irish Pub Arad</title>' + body.replace('var(--harp,currentColor)', GOLD) + '</svg>')

# --- imaginea de share (OG): logo pe un panou verde peste poza cu burgerul
og = Image.open('/home/user/build/og-orig.jpg').convert('RGBA')
lw = 430
vb_parts = [float(v) for v in vb.split()]
lh = round(lw * vb_parts[3] / vb_parts[2])
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{lw}" height="{lh}" fill="#ffffff" '
       '>' + body.replace('var(--harp,currentColor)', GOLD) + '</svg>')
logo_im = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=lw * 2))).resize((lw, lh), Image.LANCZOS)
pad = 26
panel = Image.new('RGBA', (lw + 2 * pad, lh + 2 * pad), (0, 0, 0, 0))
from PIL import ImageDraw
ImageDraw.Draw(panel).rounded_rectangle([0, 0, panel.width - 1, panel.height - 1], 22, fill=(14, 59, 44, 236))
panel.alpha_composite(logo_im, (pad, pad))
og.alpha_composite(panel, (og.width - panel.width - 24, 22))
og.convert('RGB').save(R + 'assets/img/og.jpg', quality=86, optimize=True, progressive=True)
print('ok', vb)
