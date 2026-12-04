"""Draw the notebook-style quadrant sketch for the letter page.

Usage:
  python3 -I tools/letter-figure.py <letter index.html> [--only grow]   insert/replace the sketch
  python3 -I tools/letter-figure.py --standalone out.html [--only grow] preview on a blank page

Everything is drawn as ink: each line is a tapered, slightly wobbling filled
ribbon, gone over twice, the way a quick pen sketch looks. The same person and
the same flying machine appear in every quadrant; only their relation changes.
"""
import math
import random
import re
import sys

INK = '#4a3119'


# ------------------------------------------------------------------ pen
def cr(pts, step=3.0):
    """Catmull-Rom spline through pts, sampled roughly every `step` units."""
    if len(pts) < 2:
        return list(pts)
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        n = max(2, int(math.dist(p1, p2) / step))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2
                       + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3) for a in (0, 1)))
    out.append(tuple(pts[-1]))
    return out


def num(v):
    s = f'{v:.1f}'
    return s[:-2] if s.endswith('.0') else s


class Pen:
    def __init__(self, seed=1):
        self.r = random.Random(seed)
        self.paths = {}  # opacity -> list of path data

    def _ribbon(self, pts, w, wob, start=0.55, end=0.12):
        r = self.r
        n = len(pts)
        if n < 2:
            return
        # arc length
        s = [0.0]
        for a, b in zip(pts, pts[1:]):
            s.append(s[-1] + math.dist(a, b))
        total = s[-1] or 1.0
        f1, f2 = r.uniform(0.025, 0.05), r.uniform(0.07, 0.13)
        ph1, ph2, ph3 = r.uniform(0, 6.3), r.uniform(0, 6.3), r.uniform(0, 6.3)
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            a = pts[max(0, i - 1)]
            b = pts[min(n - 1, i + 1)]
            dx, dy = b[0] - a[0], b[1] - a[1]
            d = math.hypot(dx, dy) or 1.0
            nx, ny = -dy / d, dx / d
            t = s[i] / total
            off = wob * (0.65 * math.sin(s[i] * f1 + ph1) + 0.35 * math.sin(s[i] * f2 + ph2))
            # pressure: lands firmly, lightens, lifts off to a hair
            rise = min(1.0, start + (1 - start) * (t / 0.12)) if t < 0.12 else 1.0
            fall = min(1.0, end + (1 - end) * ((1 - t) / 0.3) ** 0.8) if t > 0.7 else 1.0
            press = rise * fall * (1 + 0.22 * math.sin(s[i] * 0.09 + ph3))
            h = max(0.12, w * press / 2)
            cx, cy = x + nx * off, y + ny * off
            left.append((cx + nx * h, cy + ny * h))
            right.append((cx - nx * h, cy - ny * h))
        poly = left + right[::-1]
        return 'M' + 'L'.join(f'{num(x)} {num(y)}' for x, y in poly) + 'Z'

    def stroke(self, pts, w=1.6, op=0.85, wob=0.7, dense=True, **kw):
        d = self._ribbon(cr(pts) if dense else pts, w, wob, **kw)
        if d:
            self.paths.setdefault(round(op, 2), []).append(d)

    def line(self, pts, w=1.6, op=0.85, wob=0.8):
        """A contour: one firm pass, one lighter searching pass beside it."""
        r = self.r
        self.stroke(pts, w, op, wob)
        j = [(x + r.uniform(-1.3, 1.3), y + r.uniform(-1.3, 1.3)) for x, y in pts]
        self.stroke(j, w * 0.55, op * 0.5, wob * 1.4)

    def faint(self, pts, w=0.8, op=0.3):
        self.stroke(pts, w, op, 0.5)

    def hatch(self, pts, ang, length, spacing=4.2, w=0.75, op=0.5, vary=0.35):
        """Leonardo-style parallel shading strokes springing from a contour."""
        r = self.r
        dense = cr(pts, 1.5)
        acc, last, gap = 0.0, dense[0], spacing
        for p in dense[1:]:
            acc += math.dist(last, p)
            last = p
            if acc >= gap:
                acc, gap = 0.0, spacing * r.uniform(0.7, 1.3)
                L = length * r.uniform(1 - vary, 1 + vary)
                a = math.radians(ang + r.uniform(-7, 7))
                q = (p[0] + math.cos(a) * L, p[1] + math.sin(a) * L)
                self.stroke([p, q], w, op, 0.25, start=0.9, end=0.1)

    def svg(self):
        return ''.join(f'<path opacity="{op}" d="{"".join(ds)}"/>' for op, ds in sorted(self.paths.items()))


# ------------------------------------------------------------------ the person
def mirror(pts, cx):
    return [(2 * cx - x, y) for x, y in pts]


def limb(pen, a, b, ha, hb, bulge=1.25, at=0.38, shade=None, w=1.5):
    """Two contours around a bone from a to b; optional hatching on the shadow side."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / d, dx / d
    m = (a[0] + dx * at, a[1] + dy * at)
    hm = max(ha, hb) * bulge
    sides = []
    for sgn in (1, -1):
        c = [(a[0] + nx * ha * sgn, a[1] + ny * ha * sgn), (m[0] + nx * hm * sgn, m[1] + ny * hm * sgn),
             (b[0] + nx * hb * sgn, b[1] + ny * hb * sgn)]
        pen.line(c, w)
        sides.append(c)
    if shade:
        # shade the contour that lies further to the viewer's right
        c = max(sides, key=lambda s: s[1][0])
        pen.hatch(c, shade[0], shade[1], spacing=3.4, op=0.42)


def person(pen, J, s=1.0, shade=True):
    """Draw a figure from joint positions J (front view)."""
    hx, hy = J['head']
    hr = 13 * s
    # head: an egg, gone round twice, with the faint cross artists use to place the face
    tilt = J.get('tilt', 0.0)
    oval = []
    for k in range(0, 13):
        a = k / 12 * math.tau - math.pi / 2
        x, y = math.cos(a) * hr * 0.82, math.sin(a) * hr * (1.12 if math.sin(a) > 0 else 1.0)
        oval.append((hx + x * math.cos(tilt) - y * math.sin(tilt), hy + x * math.sin(tilt) + y * math.cos(tilt)))
    pen.line(oval, 1.5 * s ** 0.5)
    pen.faint([(hx - math.sin(tilt) * -hr, hy - hr * 0.95), (hx + math.sin(tilt) * -hr, hy + hr * 1.05)])
    pen.faint([(hx - hr * 0.72, hy + hr * 0.08), (hx + hr * 0.72, hy + hr * 0.02)])
    if shade:
        pen.hatch([(hx + hr * 0.25, hy - hr * 0.8), (hx + hr * 0.8, hy), (hx + hr * 0.4, hy + hr * 0.95)], 215, hr * 0.7, 3.0, op=0.4)
    for k in range(7):
        a = -math.pi / 2 + (k - 3) * 0.26 + tilt
        pen.stroke([(hx + math.cos(a) * hr * 0.8, hy + math.sin(a) * hr * 0.98), (hx + math.cos(a - 0.5) * hr * 1.18, hy + math.sin(a - 0.5) * hr * 1.12)], 0.9, 0.55, 0.3)
    nk = J['neck']
    sl, sr, hl, hpr = J['shl'], J['shr'], J['hipl'], J['hipr']
    # neck and shoulders
    pen.line([(nk[0] - 5 * s, nk[1] - 6 * s), (nk[0] - 6 * s, nk[1] + 2 * s), sl], 1.4)
    pen.line([(nk[0] + 5 * s, nk[1] - 6 * s), (nk[0] + 6 * s, nk[1] + 2 * s), sr], 1.4)
    # torso
    wl = J.get('waistl', ((sl[0] + hl[0]) / 2 + 5 * s, (sl[1] + hl[1]) / 2 + 8 * s))
    wr = J.get('waistr', ((sr[0] + hpr[0]) / 2 - 5 * s, (sr[1] + hpr[1]) / 2 + 8 * s))
    left = [(sl[0] + 2 * s, sl[1] + 6 * s), (sl[0] + 4 * s, sl[1] + 20 * s), wl, hl]
    right = [(sr[0] - 2 * s, sr[1] + 6 * s), (sr[0] - 4 * s, sr[1] + 20 * s), wr, hpr]
    pen.line(left, 1.6)
    pen.line(right, 1.6)
    cx, cy = (hl[0] + hpr[0]) / 2, (hl[1] + hpr[1]) / 2
    pen.line([hl, (cx, cy + 9 * s), hpr], 1.3)
    # construction: centre line, chest, belly
    pen.faint([(nk[0], nk[1] + 4 * s), ((wl[0] + wr[0]) / 2, (wl[1] + wr[1]) / 2), (cx, cy + 6 * s)])
    pen.stroke([(sl[0] + 7 * s, sl[1] + 21 * s), (nk[0] - 2 * s, sl[1] + 25 * s)], 0.9, 0.5)
    pen.stroke([(nk[0] + 2 * s, sr[1] + 25 * s), (sr[0] - 7 * s, sr[1] + 21 * s)], 0.9, 0.5)
    if shade:
        pen.hatch(right, 215, 11 * s, 3.2, op=0.42)
    # arms
    sh = (215, 7 * s) if shade else None
    for side in ('l', 'r'):
        S, E, W = J['sh' + side], J['el' + side], J['wr' + side]
        limb(pen, S, E, 7.6 * s, 5.4 * s, 1.12, shade=sh if side == 'r' else None)
        limb(pen, E, W, 5.2 * s, 3.4 * s, 1.25)
        # hand: a small closed fist/mitten
        dx, dy = W[0] - E[0], W[1] - E[1]
        d = math.hypot(dx, dy) or 1
        ux, uy = dx / d, dy / d
        tip = (W[0] + ux * 9 * s, W[1] + uy * 9 * s)
        pen.line([(W[0] - uy * 3 * s, W[1] + ux * 3 * s), (tip[0] - uy * 3.5 * s, tip[1] + ux * 3.5 * s), tip,
                  (tip[0] + uy * 3.5 * s, tip[1] - ux * 3.5 * s), (W[0] + uy * 3 * s, W[1] - ux * 3 * s)], 1.1)
    # legs
    for side in ('l', 'r'):
        H = J['hip' + side]
        K, A, T = J['kn' + side], J['an' + side], J['toe' + side]
        top = ((H[0] * 0.6 + cx * 0.4), H[1] + 4 * s)
        limb(pen, top, K, 11 * s, 6.6 * s, 1.06, 0.3, shade=(215, 10 * s) if shade and side == 'r' else None, w=1.6)
        limb(pen, K, A, 6.4 * s, 3.4 * s, 1.35, 0.3, shade=(215, 6 * s) if shade and side == 'r' else None)
        pen.line([(A[0] - 3 * s, A[1]), (T[0], T[1]), (A[0] + 3.5 * s, A[1] + 2 * s)], 1.2)


# ------------------------------------------------------------------ the machine
def wing(pen, S, W, tips, inner, attach, flip=None, shade=True, w=1.0):
    """One of Leonardo's bat wings: a spar from the shoulder S out to a wrist W,
    fingers fanning to `tips`, an inner rib to `inner`, skin scalloped between."""
    f = (lambda pts: mirror(pts, flip)) if flip is not None else (lambda pts: pts)
    # leading spar, drawn heavier
    lead = [S, ((S[0] + W[0]) / 2, (S[1] + W[1]) / 2 - 5), W, ((W[0] + tips[0][0]) / 2, (W[1] + tips[0][1]) / 2 - 4), tips[0]]
    pen.line(f(lead), 2.2 * w, 0.9)
    # fingers
    for t in tips[1:]:
        mid = ((W[0] + t[0]) / 2 - 3, (W[1] + t[1]) / 2 - 3)
        pen.line(f([W, mid, t]), 1.3 * w)
    el = inner[0]
    pen.line(f([el, ((el[0] + inner[1][0]) / 2 + 3, (el[1] + inner[1][1]) / 2), inner[1]]), 1.2 * w)
    # skin: scallops sagging toward the wrist
    edge = tips + [inner[1], attach]
    for a, b in zip(edge, edge[1:]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        px, py = W[0] - mx, W[1] - my
        d = math.hypot(px, py) or 1
        sag = math.dist(a, b) * 0.17
        pen.line(f([a, (mx + px / d * sag, my + py / d * sag), b]), 1.0 * w, 0.75)
    # joint, lashings
    wx, wy = f([W])[0]
    ring = [(wx + math.cos(k / 8 * math.tau) * 4.2, wy + math.sin(k / 8 * math.tau) * 4.2) for k in range(9)]
    pen.line(ring, 1.0 * w)
    if shade:
        for t in tips[1:]:
            pen.hatch(f([W, ((W[0] + t[0]) / 2 - 3, (W[1] + t[1]) / 2 - 3), t]), 38, 12, 4.4, 0.6, 0.33)
        pen.hatch(f(lead), 62, 8, 4.4, 0.6, 0.3)


# ------------------------------------------------------------------ the four studies (each in a 440 x 330 box)
def study_grow(seed=11):
    """More for people, more for machines: the person wears the wings and leaves the ground."""
    pen = Pen(seed)
    cx = 220
    J = {
        'head': (cx + 1, 54), 'tilt': -0.07, 'neck': (cx, 76),
        'shl': (188, 91), 'shr': (252, 91),
        'ell': (160, 83), 'wrl': (135, 70), 'elr': (280, 83), 'wrr': (305, 70),
        'waistl': (205, 138), 'waistr': (235, 138),
        'hipl': (201, 162), 'hipr': (239, 162),
        'knl': (206, 215), 'anl': (203, 265), 'toel': (197, 284),
        'knr': (245, 207), 'anr': (238, 255), 'toer': (242, 274),
    }
    S, W = (205, 88), (120, 46)
    tips = [(28, 36), (16, 96), (42, 150), (90, 184)]
    inner = ((172, 71), (142, 200))
    attach = (203, 152)
    wing(pen, S, W, tips, inner, attach)
    wing(pen, S, W, tips, inner, attach, flip=cx)
    # grips: a strut down from each spar to a bar in the hand
    for fl in (None, cx):
        g = (lambda pts: mirror(pts, fl)) if fl else (lambda pts: pts)
        pen.line(g([(140, 56), (133, 70)]), 1.1)
        pen.line(g([(124, 66), (140, 75)]), 1.5)
    person(pen, J)
    # harness: straps crossing the chest, cords from the hands to the wing wrists
    pen.stroke([(193, 97), (220, 122), (237, 142)], 1.0, 0.6)
    pen.stroke([(247, 97), (220, 122), (203, 142)], 1.0, 0.6)
    pen.stroke([(204, 145), (220, 148), (236, 145)], 1.1, 0.65)
    # the ground falling away: a broken line, the figure's shadow, a few marks of rising air
    pen.line([(112, 318), (180, 315), (262, 317), (330, 314)], 1.2, 0.7)
    pen.hatch([(170, 319), (220, 321), (274, 319)], 28, 14, 3.2, 0.7, 0.4)
    for x, y, L in [(150, 300, 15), (166, 282, 11), (288, 298, 14), (274, 280, 10)]:
        pen.stroke([(x, y), (x + 1, y - L)], 0.8, 0.4, 0.3)
    return pen.svg()


def shift(pts, dx, dy):
    return [(x + dx, y + dy) for x, y in pts]


def study_protect(seed=23):
    """More for people, less for machines: the person stands tall; the wings lie folded on the ground."""
    pen = Pen(seed)
    J = {
        'head': (171, 50), 'tilt': 0.04, 'neck': (170, 73),
        'shl': (137, 89), 'shr': (203, 89),
        'ell': (128, 134), 'wrl': (133, 176), 'elr': (213, 133), 'wrr': (209, 175),
        'waistl': (147, 140), 'waistr': (194, 140),
        'hipl': (148, 164), 'hipr': (193, 164),
        'knl': (154, 224), 'anl': (153, 284), 'toel': (140, 300),
        'knr': (189, 224), 'anr': (190, 284), 'toer': (204, 300),
    }
    person(pen, J, s=1.08)
    # ground
    pen.line([(60, 303), (150, 300), (290, 303), (425, 299)], 1.3, 0.75)
    pen.hatch([(128, 305), (172, 307), (222, 305)], 28, 13, 3.2, 0.7, 0.4)
    # the folded wings, laid down like a closed fan: ribs gathered at the joint, skin slack between them
    joint = (268, 290)
    ends = [(408, 246), (418, 262), (422, 278), (420, 292)]
    pen.line([(246, 296), joint, (340, 266), ends[0]], 2.1, 0.9)
    for e in ends[1:]:
        pen.line([joint, ((joint[0] + e[0]) / 2, (joint[1] + e[1]) / 2 - 4), e], 1.2)
    for a, b in zip(ends, ends[1:]):
        pen.line([a, ((a[0] + b[0]) / 2 - 9, (a[1] + b[1]) / 2), b], 1.0, 0.75)
    ring = [(joint[0] + math.cos(k / 8 * math.tau) * 4.2, joint[1] + math.sin(k / 8 * math.tau) * 4.2) for k in range(9)]
    pen.line(ring, 1.0)
    pen.hatch([joint, (345, 280), (420, 286)], 38, 9, 4.2, 0.6, 0.33)
    # second wing behind it, and a loose cord
    pen.line([(258, 292), (330, 258), (396, 236)], 1.3, 0.6)
    pen.line([(300, 276), (350, 262), (402, 250)], 0.9, 0.5)
    pen.line([(246, 296), (236, 300), (240, 290), (228, 296), (222, 302)], 0.9, 0.6)
    pen.hatch([(262, 301), (340, 303), (420, 300)], 28, 8, 4.0, 0.6, 0.3)
    return pen.svg()


def study_handover(seed=37):
    """Less for people, more for machines: the machine flies on alone; the person sits below and watches."""
    pen = Pen(seed)
    cx, dx, dy = 255, 35, -10
    S, W = (205 + dx, 88 + dy), (120 + dx, 46 + dy)
    tips = shift([(28, 36), (16, 96), (42, 150), (90, 184)], dx, dy)
    inner = ((172 + dx, 71 + dy), (142 + dx, 200 + dy))
    attach = (203 + dx, 152 + dy)
    wing(pen, S, W, tips, inner, attach)
    wing(pen, S, W, tips, inner, attach, flip=cx)
    # the empty harness: a yoke between the wings, a hoop where the body was, straps hanging loose
    pen.line([S, (cx, 84), mirror([S], cx)[0]], 1.8)
    # where the person hung: two cords down to a bare bar, straps swinging loose
    pen.line([(cx - 17, 88), (cx - 16, 128), (cx - 15, 162)], 1.1, 0.8)
    pen.line([(cx + 17, 88), (cx + 16, 126), (cx + 15, 160)], 1.1, 0.8)
    pen.line([(cx - 24, 163), (cx, 161), (cx + 24, 162)], 1.8)
    pen.line([(cx - 9, 163), (cx - 14, 184), (cx - 7, 200)], 0.9, 0.65)
    pen.line([(cx + 8, 162), (cx + 15, 180), (cx + 11, 194)], 0.9, 0.65)
    pen.line([(attach[0], attach[1]), (cx - 16, 132)], 0.9, 0.55)
    pen.line([mirror([attach], cx)[0], (cx + 16, 130)], 0.9, 0.55)
    # rising air under the machine
    for x, y, L in [(190, 232, 16), (212, 250, 12), (300, 236, 15), (322, 252, 11)]:
        pen.stroke([(x, y), (x + 1, y - L)], 0.8, 0.4, 0.3)
    # the person, small, sitting on the ground with arms on knees, head tipped back to watch
    J = {
        'head': (72, 243), 'tilt': 0.32, 'neck': (68, 257),
        'shl': (50, 264), 'shr': (86, 264),
        'ell': (45, 283), 'wrl': (54, 290), 'elr': (91, 283), 'wrr': (82, 290),
        'waistl': (58, 286), 'waistr': (78, 286),
        'hipl': (57, 300), 'hipr': (79, 300),
        'knl': (50, 281), 'anl': (51, 315), 'toel': (42, 321),
        'knr': (86, 281), 'anr': (85, 315), 'toer': (94, 321),
    }
    person(pen, J, s=0.6)
    pen.line([(8, 322), (70, 320), (150, 323), (216, 320)], 1.2, 0.7)
    pen.hatch([(40, 324), (70, 325), (104, 324)], 28, 9, 3.2, 0.6, 0.38)
    # the line of sight, barely there
    pen.faint([(84, 236), (140, 196), (196, 160)], 0.6, 0.22)
    return pen.svg()


def study_neither(seed=41):
    """Less for both: a sketch begun and abandoned."""
    pen = Pen(seed)
    arc = [(205 + math.cos(a) * 30, 150 + math.sin(a) * 38) for a in [k / 10 * 4.2 - 2.6 for k in range(11)]]
    pen.faint(arc, 0.9, 0.3)
    pen.faint([(204, 190), (202, 236), (206, 268)], 0.8, 0.26)
    pen.faint([(176, 204), (204, 198), (236, 206)], 0.8, 0.24)
    pen.faint([(150, 296), (220, 293), (300, 297)], 0.8, 0.24)
    for k in range(5):
        pen.stroke([(238 + k * 7, 128 + k * 3), (262 + k * 7, 170 + k * 3)], 0.7, 0.22, 0.3)
    return pen.svg()


STUDIES = {'protect': study_protect, 'grow': study_grow, 'handover': study_handover, 'neither': study_neither}


# ------------------------------------------------------------------ the sheet
W_, H_ = 1000, 960
CX, CY = 500, 480
BOX = {'protect': (36, 26), 'grow': (528, 26), 'handover': (528, 506), 'neither': (36, 506)}


def axes(seed=5):
    pen = Pen(seed)
    # two long freehand strokes that overshoot, crossing in the middle
    pen.line([(CX + 2, H_ - 6), (CX - 2, CY + 150), (CX + 1, CY - 140), (CX - 1, 22)], 2.0, 0.85, 1.1)
    pen.line([(8, CY + 2), (CX - 180, CY - 2), (CX + 170, CY + 2), (W_ - 14, CY - 1)], 2.0, 0.85, 1.1)
    # arrowheads on the "more" ends
    pen.line([(CX - 11, 46), (CX - 1, 20), (CX + 10, 45)], 1.6)
    pen.line([(W_ - 40, CY - 11), (W_ - 13, CY - 1), (W_ - 41, CY + 10)], 1.6)
    # a little hatched knot where they cross
    pen.hatch([(CX - 9, CY - 9), (CX + 9, CY + 9)], 150, 9, 2.6, 0.7, 0.4)
    return pen.svg()


CSS = """
@font-face{font-family:"La Belle Aurore";src:url(../fonts/la-belle-aurore.woff2) format("woff2");font-display:swap}
.nb-sketch{position:relative;margin:4rem -9rem 4.5rem;color:#4a3119}
.nb-sketch svg{display:block;width:100%;height:auto;overflow:visible;mix-blend-mode:multiply}
.nb-sketch [class^="nb-"]{position:absolute;margin:0!important;font-family:"La Belle Aurore","Segoe Script","Bradley Hand",cursive!important;color:#4a3119;line-height:1.15!important;letter-spacing:0!important}
.nb-sketch .nb-axis{font-size:1.9rem!important;opacity:.82;white-space:nowrap}
.nb-sketch .nb-name{font-size:3rem!important;white-space:nowrap}
.nb-sketch .nb-note{font-size:1.95rem!important;opacity:.9;max-width:27rem;line-height:1.2!important}
@media (width < 900px){.nb-sketch{margin-inline:-1.2rem}}
"""


def label(cls, text, x, y, rot=0, anchor='left', extra=''):
    """Absolutely placed handwriting; x/y are percentages of the sheet."""
    tx = {'left': '0', 'center': '-50%', 'right': '-100%'}[anchor]
    return (f'<p class="nb-{cls}" style="left:{x}%;top:{y}%;transform:translate({tx},0) rotate({rot}deg);{extra}">{text}</p>')


def figure(only=None):
    g = [axes()]
    for name, fn in STUDIES.items():
        if only and name not in only:
            continue
        x, y = BOX[name]
        g.append(f'<g transform="translate({x} {y})">{fn()}</g>')
    svg = (f'<svg viewBox="0 0 {W_} {H_}" aria-hidden="true" focusable="false"><g fill="{INK}">' + ''.join(g) + '</g></svg>')
    labels = [
        label('axis', 'more ambition for people', 51.6, 0.4, -2),
        label('axis', 'less', 51.8, 96, 1.5),
        label('axis', 'more ambition for machines', 99.5, 51, -1.5, 'right'),
        label('axis', 'less', 1.2, 51, 2),
    ]
    words = {
        'protect': ('Protect people', 'keep people at the centre, be wary of machines', 26, 37.2, 2),
        'grow': ('Grow people', 'use machines to make people more capable', 76, 37.2, -2.5),
        'handover': ('Hand over', 'let machines take the future from here', 76, 87.4, -1.5),
    }
    for key, (name, note, x, y, rot) in words.items():
        if not only or key in only:
            labels += [label('name', name, x, y, rot, 'center'),
                       label('note', note, x, y + 5, rot + 1, 'center', 'text-align:center;width:27rem')]
    return ('<!-- notebook-sketch:start -->'
            f'<style>{CSS}</style>'
            '<figure class="nb-sketch" role="group" aria-label="Three views of the future, sketched on two crossing lines: ambition for people, from less to more, '
            'and ambition for machines, from less to more. Top left, a person stands tall with the flying machine folded on the ground. '
            'Top right, the person wears the wings and lifts off. Bottom right, the machine flies alone while the person sits and watches. '
            'Bottom left is left almost empty.">'
            + svg + ''.join(labels) + '</figure><!-- notebook-sketch:end -->')


def main(argv):
    only = None
    if '--only' in argv:
        i = argv.index('--only')
        only = argv[i + 1].split(',')
        del argv[i:i + 2]
    if argv[1] == '--standalone':
        open(argv[2], 'w', encoding='utf-8').write(
            '<!doctype html><meta charset="utf-8"><body style="background:#fffceb;margin:40px auto;max-width:900px;font-size:10px">'
            + figure(only).replace('../fonts/', 'fonts/'))
        return
    path = argv[1]
    h = open(path, encoding='utf-8').read()
    h = re.sub(r'<!-- notebook-sketch:start -->.*?<!-- notebook-sketch:end -->', '', h, flags=re.S)
    hr = h.index('<hr/>', h.index('id="essay"'))
    h = h[:hr] + figure(only) + h[hr:]
    open(path, 'w', encoding='utf-8').write(h)
    print('inserted', len(figure(only)), 'bytes')


if __name__ == '__main__':
    main(sys.argv)
