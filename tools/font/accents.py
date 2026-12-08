"""Versão 4.1: as maiúsculas acentuadas do Press Start 2P com o acento por cima da letra inteira.
(No original o Á é um A achatado com um pixel; nos tamanhos do jogo o acento some.)"""
import sys, base64
sys.path.insert(0, '/tmp/fontwork/shim')
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools import subset

P = 125  # um pixel
src = TTFont('/tmp/fontwork/PressStart2P.woff2')
gs = src.getGlyphSet()
cmap = src.getBestCmap()

def px(pen, cells):
    for (x, y) in cells:
        x0, y0 = x * P, y * P
        pen.moveTo((x0, y0)); pen.lineTo((x0, y0 + P)); pen.lineTo((x0 + P, y0 + P)); pen.lineTo((x0 + P, y0)); pen.closePath()

# as linhas 8 e 9 (y 1000..1250) ficam acima da letra; o cedilha usa as linhas 0 e -1
ACC = {
    'acute': [(4, 8), (5, 9)],
    'grave': [(3, 9), (4, 8)],
    'circ': [(2, 8), (3, 9), (4, 9), (5, 8)],
    'tilde': [(1, 8), (2, 9), (3, 9), (4, 8), (5, 8), (6, 9)],
    'diaer': [(2, 8), (5, 8)],
    'ced': [(3, 0), (4, 0), (4, -1), (3, -1)],
}
MAP = {
    'À': ('A', 'grave'), 'Á': ('A', 'acute'), 'Â': ('A', 'circ'), 'Ã': ('A', 'tilde'), 'Ä': ('A', 'diaer'),
    'È': ('E', 'grave'), 'É': ('E', 'acute'), 'Ê': ('E', 'circ'), 'Ë': ('E', 'diaer'),
    'Ì': ('I', 'grave'), 'Í': ('I', 'acute'), 'Î': ('I', 'circ'), 'Ï': ('I', 'diaer'),
    'Ò': ('O', 'grave'), 'Ó': ('O', 'acute'), 'Ô': ('O', 'circ'), 'Õ': ('O', 'tilde'), 'Ö': ('O', 'diaer'),
    'Ù': ('U', 'grave'), 'Ú': ('U', 'acute'), 'Û': ('U', 'circ'), 'Ü': ('U', 'diaer'),
    'Ñ': ('N', 'tilde'), 'Ç': ('C', 'ced'),
}
glyf = src['glyf']
for ch, (base, acc) in MAP.items():
    name = cmap[ord(ch)]
    pen = TTGlyphPen(gs)
    gs[base].draw(pen)
    px(pen, ACC[acc])
    glyf[name] = pen.glyph()
    src['hmtx'][name] = src['hmtx'][base]
out = '/tmp/fontwork/ps2p-full.ttf'
src.flavor = None
src.save(out)
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = []
opts.name_IDs = ['*']
opts.notdef_outline = False
font = subset.load_font(out, opts)
sub = subset.Subsetter(opts)
sub.populate(unicodes=[ord(c) for c in MAP])
sub.subset(font)
subset.save_font(font, '/tmp/fontwork/ps2p-acentos.woff2', opts)
data = open('/tmp/fontwork/ps2p-acentos.woff2', 'rb').read()
print(len(data))
open('/tmp/fontwork/ps2p-acentos.b64', 'w').write(base64.b64encode(data).decode())
