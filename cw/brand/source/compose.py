"""Compose the lockups from symbol.py and wordmark.py."""
import sys
sys.path.insert(0, sys.argv[1])
from symbol import symbol
from wordmark import wordmark

OUT = sys.argv[1]
GREEN, INK, PAPER, MINT, WHITE = '#0B7A5A', '#0E1A16', '#F5F6F2', '#5FD3A6', '#FFFFFF'
TEXT = 'cognitivework'
split = TEXT.index('work')

def svg(view, body, title='CognitiveWork'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">\n  <title>{title}</title>\n  {body}\n</svg>\n'

def horizontal(mark_col, a, b, name):
    # Symbol 256 box at height 192 (scale .75); wordmark x-height centred on the symbol's centre.
    s = 0.75
    mark = f'<g transform="scale({s})">{symbol(32, mark_col)}</g>'
    sc = 0.86
    wm, w, top, bot = wordmark(TEXT, lambda i: b if i >= split else a, x0=210, y0=96 + 40 * sc, scale=sc)
    width = 210 + w + 24
    open(f'{OUT}/{name}', 'w').write(svg(f'0 0 {width:.0f} 192', mark + wm))
    return width

def stacked(mark_col, a, b, name):
    sc = 0.86
    w = wordmark(TEXT, lambda i: a, scale=sc)[1]
    m = 288                      # the symbol's 256 box, drawn at 288
    width = max(w, m) + 48
    mark = f'<g transform="translate({(width - m) / 2:.1f} 0) scale({m / 256})">{symbol(32, mark_col)}</g>'
    wm, *_ = wordmark(TEXT, lambda i: b if i >= split else a, x0=(width - w) / 2, y0=m + 24 + 96 * sc, scale=sc)
    open(f'{OUT}/{name}', 'w').write(svg(f'0 0 {width:.0f} {m + 24 + 96*sc + 44*sc + 16:.0f}', mark + wm))

def app_icon(name, size=1024):
    # macOS-style tile: 824 square, radius 185, centred in 1024; white mark at 60% of the tile.
    tile = f'<rect x="100" y="100" width="824" height="824" rx="185" fill="{GREEN}"/>'
    s = 824 * 0.66 / 256
    off = 100 + (824 - 256 * s) / 2
    mark = f'<g transform="translate({off:.1f} {off:.1f}) scale({s:.4f})">{symbol(32, WHITE)}</g>'
    open(f'{OUT}/{name}', 'w').write(svg(f'0 0 {size} {size}', tile + mark, 'CognitiveWork app icon'))

def app_icon_small(name):
    # 16-32 px: full-bleed tile, heavier small-size cut.
    tile = f'<rect width="256" height="256" rx="56" fill="{GREEN}"/>'
    mark = f'<g transform="translate(32 32) scale(0.75)">{symbol(42, WHITE, arm_end=(207.0, 104.0))}</g>'
    open(f'{OUT}/{name}', 'w').write(svg('0 0 256 256', tile + mark, 'CognitiveWork icon (small sizes)'))

horizontal(GREEN, INK, GREEN, 'lockup-horizontal.svg')
horizontal(MINT, WHITE, MINT, 'lockup-horizontal-on-dark.svg')
horizontal('#000', '#000', '#000', 'lockup-horizontal-black.svg')
stacked(GREEN, INK, GREEN, 'lockup-stacked.svg')
app_icon('app-icon.svg')
app_icon_small('app-icon-small.svg')
open(f'{OUT}/symbol-green.svg', 'w').write(svg('0 0 256 256', symbol(32, GREEN)))
