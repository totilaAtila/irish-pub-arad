"""Generează logo-ul Irish Pub Arad ca SVG cu contururi (fără fonturi externe)."""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

F = '/home/user/fonts/'
FONTS = {
    'maguntia': F + 'fontsource-unifrakturmaguntia-5.3.1/package/files/unifrakturmaguntia-latin-400-normal.woff2',
    'pirata': F + 'fontsource-pirata-one-5.3.1/package/files/pirata-one-latin-400-normal.woff2',
    'grenze': F + 'fontsource-grenze-gotisch-5.3.1/package/files/grenze-gotisch-latin-400-normal.woff2',
}
SANS = '/home/user/repo/sketches/assets/fonts/work-sans-500-latin.woff2'


def text_path(fontfile, text, size, x, y, tracking=0):
    """Contur SVG pentru text, cu linia de bază la y. Întoarce (d, lățime, bbox)."""
    f = TTFont(fontfile)
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    s = size / upm
    pen = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
    bp = BoundsPen(gs)
    cx = 0
    hmtx = f['hmtx']
    for ch in text:
        g = cmap[ord(ch)]
        t = (s, 0, 0, -s, x + cx, y)
        gs[g].draw(TransformPen(pen, t))
        gs[g].draw(TransformPen(bp, t))
        cx += hmtx[g][0] * s + tracking
    return pen.getCommands(), cx - tracking, bp.bounds


def _bez(p0, p1, p2, p3, t):
    u = 1 - t
    return tuple(u**3*a + 3*u*u*t*b + 3*u*t*t*c + t**3*d for a, b, c, d in zip(p0, p1, p2, p3))


def harp(x, y, h):
    """Harpă irlandeză stilizată în cutia (x, y) cu înălțimea h (lățime ≈ 0.7h)."""
    k = h / 100
    P = lambda px, py: f'{x + px * k:.2f},{y + py * k:.2f}'
    sw = lambda v: f'{v * k:.2f}'
    out = []
    # cutia de rezonanță: diagonala groasă din stânga, se lățește spre bază
    out.append(f'<path d="M{P(1,15)} L{P(10,9)} L{P(43,93)} Q{P(42,101)} {P(33,99)} Z"/>')
    # gâtul în formă de S, cu volută la capăt
    neck = [(5, 13), (20, 0), (33, 27), (50, 14)]
    neck2 = [(50, 14), (57, 8), (61, 2), (68, 3)]
    out.append(f'<path d="M{P(*neck[0])} C{P(*neck[1])} {P(*neck[2])} {P(*neck[3])} C{P(*neck2[1])} {P(*neck2[2])} {P(*neck2[3])}" '
               f'fill="none" stroke-width="{sw(5.5)}" stroke-linecap="round"/>')
    out.append(f'<circle cx="{x + 68 * k:.2f}" cy="{y + 6.5 * k:.2f}" r="{sw(4.2)}"/>')
    # pilonul din față, arcuit în afară
    out.append(f'<path d="M{P(64,5)} C{P(76,38)} {P(66,72)} {P(37,96)}" fill="none" '
               f'stroke-width="{sw(6)}" stroke-linecap="round"/>')
    # coardele: de pe gât până pe cutia de rezonanță
    n = 8
    for i in range(n):
        t = 0.12 + i * (0.86 / (n - 1))
        if t <= 1:
            tx, ty = _bez(*neck, min(t * 1.0, 1))
        tx, ty = _bez(*neck, t) if t < 0.93 else _bez(*neck2, (t - 0.93) * 3)
        s = 0.06 + i * 0.105
        bx, by = 10 + (43 - 10) * s, 9 + (93 - 9) * s
        out.append(f'<path d="M{P(tx, ty + 2.5)} L{P(bx + 1, by)}" stroke-width="{sw(1.6)}" stroke-linecap="round"/>')
    return ''.join(out)


def shamrock(cx, cy, r):
    """Trifoi cu trei frunze-inimă și codiță, centrat în (cx, cy), rază r."""
    import math
    out = []
    for ang in (-90, 30, 150):
        a = math.radians(ang)
        lx, ly = cx + math.cos(a) * r * 0.52, cy + math.sin(a) * r * 0.52
        rot = ang + 90
        lr = r * 0.5
        # inimă: două cercuri + triunghi, rotită
        out.append(
            f'<g transform="translate({lx:.2f} {ly:.2f}) rotate({rot})">'
            f'<circle cx="{-lr*0.5:.2f}" cy="{-lr*0.15:.2f}" r="{lr*0.55:.2f}"/>'
            f'<circle cx="{lr*0.5:.2f}" cy="{-lr*0.15:.2f}" r="{lr*0.55:.2f}"/>'
            f'<path d="M{-lr*1.03:.2f},{0:.2f} L{lr*1.03:.2f},{0:.2f} L0,{lr*1.05:.2f} Z"/></g>')
    out.append(f'<path d="M{cx:.2f},{cy:.2f} Q{cx+r*0.15:.2f},{cy+r*0.9:.2f} {cx+r*0.55:.2f},{cy+r*1.25:.2f}" '
               f'fill="none" stroke-width="{r*0.16:.2f}" stroke-linecap="round"/>')
    return ''.join(out)


def logo(font='maguntia', size=100, sub=True):
    ff = FONTS[font]
    d1, w1, b1 = text_path(ff, 'Irish', size, 0, 0)
    asc = -b1[1]  # înălțimea deasupra liniei de bază
    hh = asc * 1.18
    gap = size * 0.09
    hx = w1 + gap
    hw = hh * 0.74
    d2, w2, b2 = text_path(ff, 'Pub', size, hx + hw + gap, 0)
    total = hx + hw + gap + w2
    harp_svg = harp(hx, -asc * 1.1, hh)
    # „food ☘ drink”
    ss = size * 0.2
    df, wf, _ = text_path(SANS, 'food', ss, 0, 0, tracking=ss * 0.12)
    dd, wd, _ = text_path(SANS, 'drink', ss, 0, 0, tracking=ss * 0.12)
    sr = ss * 0.42
    mid = hx + hw / 2
    sy = size * 0.36
    fx = mid - sr * 1.9 - wf
    dx = mid + sr * 1.9
    df, _, _ = text_path(SANS, 'food', ss, fx, sy, tracking=ss * 0.12)
    dd, _, _ = text_path(SANS, 'drink', ss, dx, sy, tracking=ss * 0.12)
    sham = shamrock(mid, sy - ss * 0.42, sr)
    minx = min(b1[0], 0) - 2
    miny = -asc * 1.1 - hh * 0.07
    maxy = (sy + ss * 0.35) if sub else size * 0.27
    vb = f'{minx:.0f} {miny:.0f} {total - minx + 4:.0f} {maxy - miny + 2:.0f}'
    body = f'<path d="{d1} {d2}"/><g style="fill:var(--harp,currentColor);stroke:var(--harp,currentColor)">{harp_svg}</g>'
    if sub:
        body += f'<path d="{df} {dd}"/><g style="fill:var(--harp,currentColor);stroke:var(--harp,currentColor)">{sham}</g>'
    return vb, body


def icon_body(cx, cy, h):
    """Harpa centrată, pentru iconițe."""
    w = h * 0.72
    return harp(cx - w / 2, cy - h / 2, h)


if __name__ == '__main__':
    font = sys.argv[1] if len(sys.argv) > 1 else 'maguntia'
    vb, body = logo(font)
    print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" fill="currentColor">{body}</svg>')
