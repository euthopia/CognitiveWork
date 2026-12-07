"""Custom geometric lowercase "cognitivework", drawn as centre-lines with round caps.

Grid: baseline y=0, x-height centre-line y=-80 (visual x-height 96 with the 16 stroke),
ascenders to -124, descender to +44. Rounds are circles of radius 40, like the symbol's C.
"""
import math

S = 22          # stroke (matches the symbol at lockup scale)
R = 40          # bowl radius

def p(a, r=R, c=(40, -40)):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))

def f(x): return f'{x:.2f}'

def glyph(ch):
    """(paths, dots, advance width)."""
    if ch == 'c':
        s, e = p(-50), p(50)
        return [f'M{f(s[0])} {f(s[1])} A{R} {R} 0 1 0 {f(e[0])} {f(e[1])}'], [], 80
    if ch == 'o':
        return ['M0 -40 A40 40 0 1 0 80 -40 A40 40 0 1 0 0 -40 Z'], [], 80
    if ch == 'g':
        h = p(150, 40, (40, 10))
        return ['M0 -40 A40 40 0 1 0 80 -40 A40 40 0 1 0 0 -40 Z',
                f'M80 -80 L80 10 A40 40 0 0 1 {f(h[0])} {f(h[1])}'], [], 80
    if ch == 'n':
        return ['M0 0 L0 -80', 'M0 -40 A40 40 0 0 1 80 -40 L80 0'], [], 80
    if ch == 'i':
        return ['M0 0 L0 -80'], [(0, -116)], 0
    if ch == 't':
        return ['M0 -112 L0 -20 A20 20 0 0 0 20 0', 'M-16 -80 L26 -80'], [], 30
    if ch == 'v':
        return ['M0 -80 L36 0 L72 -80'], [], 72
    if ch == 'e':
        e = p(42)
        return [f'M2 -40 L80 -40 A40 40 0 1 0 {f(e[0])} {f(e[1])}'], [], 80
    if ch == 'w':
        return ['M0 -80 L24 0 L48 -64 L72 0 L96 -80'], [], 96
    if ch == 'r':
        return ['M0 0 L0 -80', 'M0 -40 A40 40 0 0 1 40 -80'], [], 40
    if ch == 'k':
        return ['M0 0 L0 -124', 'M62 -80 L2 -30', 'M24 -48 L66 0'], [], 66
    raise ValueError(ch)

# Optical spacing, measured centre-line to centre-line: about 20 units of visible white
# between straights (S + 20), less where a round or the open c already brings air.
ROUND = set('cogev')
def gap(a, b):
    straight = S + 20
    if a == 'c': return straight - 12
    if a in ROUND and b in ROUND: return straight - 8
    if a in ROUND or b in ROUND: return straight - 4
    return straight

def wordmark(text, colours, x0=0.0, y0=0.0, scale=1.0):
    """colours: a function index -> colour. Returns (svg body, width, top, bottom)."""
    body, x = [], 0.0
    for i, ch in enumerate(text):
        paths, dots, adv = glyph(ch)
        col = colours(i)
        g = [f'<path d="{d}"/>' for d in paths]
        g += [f'<circle cx="{dx}" cy="{dy}" r="{S*0.62:.1f}" fill="{col}" stroke="none"/>' for dx, dy in dots]
        body.append(f'<g transform="translate({f(x)} 0)" stroke="{col}">' + ''.join(g) + '</g>')
        x += adv
        if i + 1 < len(text): x += gap(ch, text[i + 1])
    inner = ''.join(body)
    group = (f'<g transform="translate({f(x0)} {f(y0)}) scale({scale})" fill="none" '
             f'stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round">{inner}</g>')
    return group, x * scale, -124 * scale, 44 * scale
