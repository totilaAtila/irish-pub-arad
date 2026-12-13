import sys, cv2, numpy as np

BOXES = {  # zonele cu text din partea de sus (x0, y0, x1, y1)
    'balanta': [(470, 20, 1060, 112), (440, 118, 1110, 192)],
    'scorpion': [(430, 25, 1060, 118), (490, 122, 1145, 205)],
    'taur': [(490, 25, 950, 118), (480, 122, 1105, 200)],
}


def clean(name):
    im = cv2.imread(f'{name}.jpg')
    h, w = im.shape[:2]
    med = cv2.medianBlur(im, 45)
    diff = cv2.absdiff(im, med).max(axis=2)
    mask = np.zeros((h, w), np.uint8)
    for x0, y0, x1, y1 in BOXES[name]:
        sub = (diff[y0:y1, x0:x1] > 28).astype(np.uint8) * 255
        mask[y0:y1, x0:x1] = sub
    mask = cv2.dilate(mask, np.ones((9, 9), np.uint8), iterations=2)
    out = cv2.inpaint(im, mask, 12, cv2.INPAINT_TELEA)
    # netezim zona reparată ca să se potrivească cu fundalul blurat (bokeh)
    soft = cv2.GaussianBlur(out, (0, 0), 9)
    m = cv2.GaussianBlur(cv2.dilate(mask, np.ones((15, 15), np.uint8)), (0, 0), 7).astype(np.float32)[..., None] / 255
    out = (out * (1 - m) + soft * m).astype(np.float32)
    # puțin grăunte ca să nu pară „plastic”
    rng = np.random.default_rng(1)
    out += rng.normal(0, 2.2, out.shape).astype(np.float32) * m
    out = np.clip(out, 0, 255).astype(np.uint8)
    cv2.imwrite(f'{name}-clean.png', out)
    cv2.imwrite(f'{name}-mask.png', mask)


for n in sys.argv[1:]:
    clean(n)
