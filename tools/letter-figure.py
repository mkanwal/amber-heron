"""Generate the Da Vinci–style quadrant figure for the letter page and insert it.

Usage: python3 -I davinci.py <letter index.html>
Re-running replaces the figure between the marker comments.
"""
import math
import random
import re
import sys

rnd = random.Random(7)
INK = '#4a3119'
SANGUINE = '#8f3a22'


def f(x):
    return f'{x:.1f}'.rstrip('0').rstrip('.')


def jitter(points, amt=1.2):
    return [(x + rnd.uniform(-amt, amt), y + rnd.uniform(-amt, amt)) for x, y in points]


def sketch(d, w=1.6, op=0.9, color=None, extra=''):
    """A stroke drawn twice, slightly offset, like a quick pen line gone over again."""
    c = f' stroke="{color}"' if color else ''
    return (f'<path d="{d}" stroke-width="{w}" opacity="{op}"{c}{extra}/>'
            f'<path d="{d}" stroke-width="{w * 0.55:.2f}" opacity="{op * 0.45:.2f}"{c} transform="translate(0.9 0.7)"{extra}/>')


def hatch_lines(x0, y0, x1, y1, n, angle=-35, w=0.7, op=0.55):
    """Short parallel hatching strokes inside a box."""
    out = []
    a = math.radians(angle)
    for i in range(n):
        t = (i + 0.5) / n
        cx = x0 + (x1 - x0) * t + rnd.uniform(-1, 1)
        cy = y0 + (y1 - y0) * rnd.uniform(0.2, 0.8)
        L = (y1 - y0) * rnd.uniform(0.35, 0.6)
        dx, dy = math.cos(a) * L / 2, math.sin(a) * L / 2
        out.append(f'<path d="M{f(cx - dx)} {f(cy - dy)}L{f(cx + dx)} {f(cy + dy)}" stroke-width="{w}" opacity="{op}"/>')
    return ''.join(out)


# ---------------------------------------------------------------- Preserve: a rooted oak
def oak():
    p = []
    # ground
    p.append(sketch('M18 132 C 60 127 140 128 184 133', 1.3, 0.8))
    p.append(hatch_lines(24, 134, 178, 142, 26, angle=-20, w=0.6, op=0.4))
    # trunk contours
    p.append(sketch('M93 132 C 96 112 91 96 96 76 C 98 66 97 58 99 50', 1.9))
    p.append(sketch('M109 132 C 106 112 111 96 106 77 C 104 67 105 58 103 50', 1.9))
    p.append(hatch_lines(95, 82, 107, 128, 9, angle=-60, w=0.6, op=0.6))
    # boughs
    for d in ['M97 84 C 84 70 70 64 52 60', 'M98 78 C 88 62 78 52 66 40',
              'M105 80 C 118 66 134 60 152 58', 'M104 72 C 114 58 124 48 138 38',
              'M101 56 C 99 42 101 32 100 20', 'M60 61 C 52 52 46 48 38 47',
              'M146 58 C 156 50 162 48 170 48']:
        p.append(sketch(d, 1.2, 0.85))
    # leaves: small almond shapes clustered on the crown
    centres = [(52, 60), (66, 40), (152, 58), (138, 38), (100, 20), (38, 47), (170, 48),
               (82, 30), (120, 26), (60, 50), (144, 48), (118, 44), (84, 48), (100, 36)]
    for cx, cy in centres:
        for _ in range(7):
            x = cx + rnd.uniform(-13, 13)
            y = cy + rnd.uniform(-10, 9)
            r = rnd.uniform(0, 360)
            L = rnd.uniform(5, 8)
            p.append(f'<path d="M0 0 Q {f(L / 2)} {f(-L / 3.2)} {f(L)} 0 Q {f(L / 2)} {f(L / 3.2)} 0 0 M0 0 L{f(L)} 0" '
                     f'transform="translate({f(x)} {f(y)}) rotate({f(r)})" stroke-width="0.8" opacity="0.8"/>')
    # roots
    for d in ['M95 132 C 88 146 74 150 58 160', 'M107 132 C 116 146 130 150 146 162',
              'M100 133 C 102 150 97 164 100 180', 'M74 152 C 66 160 62 168 52 172',
              'M128 152 C 136 160 142 166 154 170', 'M99 160 C 92 168 88 172 80 176']:
        p.append(sketch(d, 1.1, 0.75))
    return p


# ---------------------------------------------------------------- Develop: Vitruvian geometry
def vitruvian():
    p = []
    p.append(sketch('M100 20 A 80 80 0 1 1 99.9 20 Z', 1.3, 0.8, SANGUINE))
    p.append(sketch('M30 40 L 170 40 L 170 180 L 30 180 Z', 1.2, 0.75, SANGUINE))
    # compass ticks on the circle
    for k in range(24):
        a = k / 24 * math.tau
        x0, y0 = 100 + 80 * math.cos(a), 100 + 80 * math.sin(a)
        x1, y1 = 100 + 84 * math.cos(a), 100 + 84 * math.sin(a)
        p.append(f'<path d="M{f(x0)} {f(y0)}L{f(x1)} {f(y1)}" stroke="{SANGUINE}" stroke-width="0.7" opacity="0.6"/>')
    # figure
    p.append(sketch('M100 40 m -10 0 a 10 11 0 1 0 20 0 a 10 11 0 1 0 -20 0', 1.6, 0.9, SANGUINE))
    p.append(sketch('M95 51 C 96 56 96 58 94 61 M105 51 C 104 56 104 58 106 61', 1.2, 0.8, SANGUINE))
    p.append(sketch('M86 64 C 94 61 106 61 114 64 C 112 82 110 96 109 112 C 104 116 96 116 91 112 C 90 96 88 82 86 64 Z', 1.6, 0.9, SANGUINE))
    p.append(hatch_lines(90, 70, 110, 110, 8, angle=-55, w=0.6, op=0.5).replace('/>', f' stroke="{SANGUINE}"/>'))
    for d in ['M87 66 C 66 66 46 67 26 68', 'M113 66 C 134 66 154 67 174 68',   # arms level
              'M87 65 C 70 54 52 42 38 30', 'M113 65 C 130 54 148 42 162 30',   # arms raised
              'M93 113 C 94 140 95 160 96 180', 'M107 113 C 106 140 105 160 104 180',  # legs together
              'M93 113 C 84 138 72 158 62 172', 'M107 113 C 116 138 128 158 138 172']:  # legs apart
        p.append(sketch(d, 1.5, 0.85, SANGUINE))
    for x, y in [(26, 68), (174, 68), (38, 30), (162, 30)]:
        p.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2.6" stroke="{SANGUINE}" stroke-width="1" opacity="0.8"/>')
    return p


# ---------------------------------------------------------------- Transcend: an ornithopter wing
def wing():
    p = []
    spar = 'M14 70 C 58 50 118 40 188 46'
    p.append(sketch(spar, 2.4, 0.9))
    joint = (40, 62)
    trail = [(22, 92), (44, 134), (78, 160), (116, 160), (150, 138), (176, 104), (188, 50)]
    tops = [(26, 66), (36, 62), (50, 58), (68, 54), (94, 50), (130, 46), (188, 46)]
    for (tx, ty), (bx, by) in zip(tops, trail):
        p.append(sketch(f'M{f(tx)} {f(ty)} C {f(tx + (bx - tx) * 0.3)} {f(ty + (by - ty) * 0.4)} {f(bx - 4)} {f(by - 10)} {f(bx)} {f(by)}', 1.2, 0.85))
    for (x0, y0), (x1, y1) in zip(trail, trail[1:]):
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        nx, ny = -(y1 - y0), (x1 - x0)
        n = math.hypot(nx, ny)
        cx, cy = mx - nx / n * 9, my - ny / n * 9
        p.append(sketch(f'M{f(x0)} {f(y0)} Q {f(cx)} {f(cy)} {f(x1)} {f(y1)}', 1.1, 0.8))
    # membrane hatching, clipped to the wing outline
    outline = 'M14 70 C 58 50 118 40 188 46 L 176 104 L 150 138 L 116 160 L 78 160 L 44 134 L 22 92 Z'
    p.append(f'<clipPath id="dv-wing-clip"><path d="{outline}"/></clipPath>')
    lines = []
    for i in range(38):
        x = 10 + i * 5.2
        lines.append(f'<path d="M{f(x)} 40 L {f(x - 40)} 170" stroke-width="0.55" opacity="0.4"/>')
    p.append(f'<g clip-path="url(#dv-wing-clip)">{"".join(lines)}</g>')
    # hinge and pulley
    p.append(f'<circle cx="{joint[0]}" cy="{joint[1]}" r="5" stroke-width="1.3" opacity="0.9"/>')
    p.append(f'<circle cx="{joint[0]}" cy="{joint[1]}" r="1.6" stroke-width="1" opacity="0.9"/>')
    p.append(sketch('M14 70 C 8 74 6 80 8 86', 1.2, 0.8))
    return p


def emblem(name, parts, color=INK, label=''):
    return (f'<svg class="dv-emblem dv-emblem--{name}" viewBox="0 0 200 190" aria-hidden="true" focusable="false">'
            f'<g fill="none" stroke="{color}" stroke-linecap="round" stroke-linejoin="round" filter="url(#dv-rough)">'
            + ''.join(parts) + '</g></svg>')


# ---------------------------------------------------------------- the sheet: axes, guides, notes
def sheet_svg():
    s = []
    s.append('<defs>'
             '<filter id="dv-rough" x="-5%" y="-5%" width="110%" height="110%">'
             '<feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="4" result="n"/>'
             '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/></filter>'
             '</defs>')
    g = [f'<g fill="none" stroke="{INK}" stroke-linecap="round" stroke-linejoin="round" filter="url(#dv-rough)">']
    # faint construction: ruled lines and a great circle about the crossing
    for y in range(80, 900, 52):
        g.append(f'<path d="M60 {y + rnd.uniform(-1, 1):.1f} L 970 {y + rnd.uniform(-1, 1):.1f}" stroke-width="0.5" opacity="0.07"/>')
    g.append('<path d="M530 130 A 340 340 0 1 1 529.9 130" stroke-width="0.8" opacity="0.13" stroke-dasharray="2 7"/>')
    g.append('<path d="M530 70 L 530 890 M 95 470 L 965 470" stroke-width="0.8" opacity="0.12"/>')
    # quadrant dividers, dashed, as if laid in with a straightedge
    g.append(sketch('M530 40 L 530 892', 1.1, 0.45, extra=' stroke-dasharray="9 8"'))
    g.append(sketch('M92 470 L 968 470', 1.1, 0.45, extra=' stroke-dasharray="9 8"'))
    # axes with arrowheads
    g.append(sketch('M92 900 L 92 34', 2.2, 0.9))
    g.append(sketch('M80 58 L 92 30 L 104 58', 2, 0.9))
    g.append(sketch('M92 900 L 972 900', 2.2, 0.9))
    g.append(sketch('M948 888 L 976 900 L 948 912', 2, 0.9))
    # ticks
    for t in range(1, 9):
        x = 92 + t * 104
        g.append(f'<path d="M{x} 894 L {x} 906" stroke-width="1" opacity="0.6"/>')
        y = 900 - t * 104
        g.append(f'<path d="M86 {y} L 98 {y}" stroke-width="1" opacity="0.6"/>')
    # small cross-hatched lozenge where the axes meet
    g.append('<path d="M92 900 m -7 0 l 7 -7 l 7 7 l -7 7 z" stroke-width="1.2" opacity="0.8"/>')
    g.append('</g>')
    # mirror-written marginal note, as in Leonardo's notebooks (decorative)
    g.append(f'<text x="-500" y="600" transform="scale(-1 1)" fill="{INK}" opacity="0.32" '
             'font-family="var(--font-primary)" font-style="italic" font-size="21">'
             'l’uomo è un’opera non finita</text>')
    s.extend(g)
    return ('<svg class="dv-sheet__drawing" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
            + ''.join(s) + '</svg>')


CSS = """
.dv-figure{margin:5rem auto 4.5rem;max-width:72rem}
.dv-sheet{position:relative;aspect-ratio:1/1;color:#3f2a14;border-radius:.3rem;
  background-color:#f1e3c1;
  background-image:
    radial-gradient(ellipse 70% 60% at 52% 46%,rgba(255,250,232,.75),rgba(255,250,232,0) 70%),
    radial-gradient(ellipse 30% 22% at 12% 88%,rgba(150,98,40,.16),rgba(150,98,40,0) 100%),
    radial-gradient(ellipse 26% 20% at 90% 8%,rgba(150,98,40,.14),rgba(150,98,40,0) 100%),
    radial-gradient(ellipse 18% 12% at 78% 72%,rgba(150,98,40,.07),rgba(150,98,40,0) 100%),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .3 0 0 0 0 .12 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)'/%3E%3C/svg%3E");
  box-shadow:inset 0 0 3.5rem rgba(112,72,26,.33),inset 0 0 .6rem rgba(112,72,26,.35),0 .6rem 2.4rem rgba(60,40,15,.12)}
.dv-sheet__drawing{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.dv-grid{position:absolute;left:9.2%;right:3.2%;top:3.4%;bottom:10%;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}
.dv-cell{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:1.2rem 2rem;gap:.2rem}
.dv-emblem{width:min(17rem,62%);height:auto;margin-bottom:1rem}
.dv-cell p{margin:0!important;font-family:var(--font-primary)!important;color:inherit}
.letter-figure .dv-kicker{font-family:var(--font-secondary)!important;font-size:1.25rem!important;letter-spacing:.22em;text-transform:lowercase;color:#6a4a28;line-height:1.3!important}
.letter-figure .dv-name{font-size:2.1rem!important;font-style:italic;line-height:1.15!important;margin:.15rem 0 .5rem!important}
.letter-figure .dv-line{font-size:1.4rem!important;line-height:1.35!important;max-width:24rem;color:#4e351c}
.dv-cell--develop{color:#7a2e18}
.dv-cell--develop .dv-kicker,.dv-cell--develop .dv-line{color:#7a2e18}
.dv-cell--title{justify-content:flex-end;align-items:flex-start;text-align:left;padding-bottom:3rem}
.letter-figure .dv-title{font-size:2.3rem!important;font-style:italic;line-height:1.15!important;max-width:16rem}
.letter-figure .dv-title-note{font-size:1.25rem!important;line-height:1.35!important;color:#6a4a28;max-width:22rem;margin-top:.8rem!important}
.letter-figure .dv-axis{margin:0!important;position:absolute;font-family:var(--font-secondary);font-size:1.3rem!important;letter-spacing:.2em;text-transform:lowercase;color:#4a3119;white-space:nowrap;line-height:1}
.letter-figure .dv-axis small{font-family:var(--font-primary);font-style:italic;letter-spacing:0;text-transform:none;font-size:1.25rem!important;color:#6a4a28}
.dv-axis--x{left:9.2%;right:3.2%;bottom:3.2%;display:flex;justify-content:space-between;align-items:baseline}
.dv-axis--y{left:4.6%;top:3.4%;bottom:10%;width:0;display:flex;flex-direction:column-reverse;justify-content:space-between;align-items:center}
.dv-axis--y span,.dv-axis--y small{writing-mode:vertical-rl;transform:rotate(180deg)}
.letter-figure figcaption{margin-top:1.6rem;text-align:center;font-family:var(--font-text);font-size:1.35rem;line-height:1.45;color:var(--color-gray);text-wrap:balance}
@media (width < 640px){
  .dv-figure{margin:3.5rem -1rem 3rem}
  .dv-sheet{aspect-ratio:4/5.4}
  .dv-grid{left:11%;right:2.5%;top:2.5%;bottom:8.5%}
  .dv-cell{padding:.6rem .5rem}
  .dv-emblem{width:min(9rem,70%);margin-bottom:.5rem}
  .letter-figure .dv-kicker{font-size:.95rem!important;letter-spacing:.16em}
  .letter-figure .dv-name{font-size:1.45rem!important;margin-bottom:.3rem!important}
  .letter-figure .dv-line{font-size:1.12rem!important;line-height:1.3!important}
  .dv-cell--title{padding-bottom:1.4rem}
  .letter-figure .dv-title{font-size:1.55rem!important}
  .letter-figure .dv-title-note{font-size:1rem!important}
  .letter-figure .dv-axis{font-size:1rem!important;letter-spacing:.14em}
  .letter-figure .dv-axis small{font-size:1rem!important}
  .dv-axis--x{left:11%;right:2.5%;bottom:2.4%}
  .dv-axis--y{left:5.6%;top:2.5%;bottom:8.5%}
}
"""


def cell(kind, kicker, name, line, art):
    return (f'<div class="dv-cell dv-cell--{kind}">{art}'
            f'<p class="dv-kicker">{kicker}</p><p class="dv-name">{name}</p><p class="dv-line">{line}</p></div>')


def figure():
    cells = [
        cell('preserve', 'Preserve', 'Traditionalism',
             'Human life is an inheritance, not a product to be optimized.', emblem('oak', oak())),
        cell('develop', 'Develop', 'New Humanism',
             'Humanity is an unfinished project.', emblem('vitruvian', vitruvian(), SANGUINE)),
        '<div class="dv-cell dv-cell--title"><p class="dv-title">Three visions of civilization</p>'
        '<p class="dv-title-note">Each manifesto distilled from the writings of its tradition.</p></div>',
        cell('transcend', 'Transcend', 'Posthuman acceleration',
             'Flourishing matters more than its biological carrier.', emblem('wing', wing())),
    ]
    return (
        '<!-- davinci-figure:start -->'
        f'<style>{CSS}</style>'
        '<figure class="dv-figure letter-figure" aria-labelledby="dv-caption">'
        '<div class="dv-sheet">' + sheet_svg() +
        '<div class="dv-grid">' + ''.join(cells) + '</div>'
        '<p class="dv-axis dv-axis--x"><small>lower</small><span>Technological ambition</span><small>higher</small></p>'
        '<p class="dv-axis dv-axis--y"><small>lower</small><span>Human ambition</span><small>higher</small></p>'
        '</div>'
        '<figcaption id="dv-caption">Traditionalism holds human ambition high and technological ambition low; '
        'posthuman acceleration reverses them; New Humanism holds both high.</figcaption>'
        '</figure>'
        '<!-- davinci-figure:end -->'
    )


def main(path):
    h = open(path, encoding='utf-8').read()
    h = re.sub(r'<!-- davinci-figure:start -->.*?<!-- davinci-figure:end -->', '', h, flags=re.S)
    essay = h.index('id="essay"')
    hr = h.index('<hr/>', essay)
    h = h[:hr] + figure() + h[hr:]
    open(path, 'w', encoding='utf-8').write(h)
    print('inserted at', hr)


if __name__ == '__main__':
    main(sys.argv[1])
