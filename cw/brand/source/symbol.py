"""CognitiveWork symbol "Done": a C (thinking) that finishes as a check (work done, approved).

Construction on a 256 grid, all solid fills (no strokes):
  C: centre (125,128), centre-line radius 80, from -60deg the long way round to 90deg.
  Check arm: from the C's bottom (125,208) to (211,98), about 52deg.
  Stroke weight w (32 regular, 42 small-size cut); round caps and a round joint.
"""
import math, sys

def symbol(w: float, fill: str = '#000', arm_end=(211.0, 98.0)) -> str:
    cx, cy, r = 125.0, 128.0, 80.0
    h = w / 2
    a0, a1 = math.radians(-60), math.radians(90)
    pt = lambda rad, a: (cx + rad * math.cos(a), cy + rad * math.sin(a))
    o0, o1 = pt(r + h, a0), pt(r + h, a1)
    i0, i1 = pt(r - h, a0), pt(r - h, a1)
    # Ring segment: outer arc counterclockwise the long way, inner arc back.
    ring = (f'M{o0[0]:.2f} {o0[1]:.2f} A{r+h} {r+h} 0 1 0 {o1[0]:.2f} {o1[1]:.2f} '
            f'L{i1[0]:.2f} {i1[1]:.2f} A{r-h} {r-h} 0 1 1 {i0[0]:.2f} {i0[1]:.2f} Z')
    s = pt(r, a0)
    v = (cx, cy + r)
    e = arm_end
    dx, dy = e[0] - v[0], e[1] - v[1]
    n = math.hypot(dx, dy)
    px, py = -dy / n * h, dx / n * h
    arm = (f'M{v[0]+px:.2f} {v[1]+py:.2f} L{e[0]+px:.2f} {e[1]+py:.2f} '
           f'L{e[0]-px:.2f} {e[1]-py:.2f} L{v[0]-px:.2f} {v[1]-py:.2f} Z')
    circle = lambda c: (f'M{c[0]-h:.2f} {c[1]:.2f} a{h} {h} 0 1 0 {w} 0 a{h} {h} 0 1 0 {-w} 0 Z')
    d = ' '.join([ring, arm, circle(s), circle(v), circle(e)])
    return f'<path fill="{fill}" d="{d}"/>'

def svg(body: str, title='CognitiveWork', view='0 0 256 256') -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">\n'
            f'  <title>{title}</title>\n  {body}\n</svg>\n')

if __name__ == '__main__':
    out = sys.argv[1]
    open(f'{out}/symbol.svg', 'w').write(svg(symbol(32)))
    open(f'{out}/symbol-small.svg', 'w').write(svg(symbol(42, arm_end=(207.0, 104.0)), 'CognitiveWork (small sizes)'))
