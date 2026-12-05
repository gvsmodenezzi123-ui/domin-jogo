# python3 sway.py <sala.png> <sala-hole.png> <mascara.png> <src/components/art/rooms/landX.js> <day|still>
# Versão 4.1: a sala que mexe. O módulo passa a ter, como imagem principal, a sala SEM o que
# balança (renderizada com HOLE=1: o muro, o céu e o chão de trás aparecem onde estavam as copas e a
# roupa) e, por cima, as peças soltas em três camadas, tiradas da sala completa: `swayTop` (presas em
# cima: bandeirinhas, roupa no varal, lona, rede), `swayBottom` (presas embaixo: copas, palmas,
# plantas) e `swayFlame` (o fogo). A máscara (swaymask.mjs) diz o jeito de cada pixel; o contorno da
# pixel art em volta (1 px) vai junto com a peça vizinha.
import base64, io, os, subprocess, sys
import numpy as np
from PIL import Image

full_p, hole_p, mask_p, mod, kind = sys.argv[1:6]
here = os.path.dirname(os.path.abspath(__file__))
# a sala sem as peças: a imagem principal do módulo (a mesma paleta e conferência de sempre)
if hole_p == '-':
    hole_p = full_p
subprocess.run([sys.executable, os.path.join(here, 'tomodule.py'), hole_p, mod, kind], check=True)

F = np.asarray(Image.open(full_p).convert('RGBA')).astype(int)
Hh = np.asarray(Image.open(hole_p).convert('RGBA')).astype(int)
M = np.asarray(Image.open(mask_p).convert('RGBA'))
cat = np.zeros(M.shape[:2], np.int8)
R0, G0, B0 = M[..., 0] > 128, M[..., 1] > 128, M[..., 2] > 128
cat[R0 & ~G0 & ~B0] = 1  # em cima
cat[G0 & ~R0 & ~B0] = 2  # embaixo
cat[B0 & ~G0] = 3  # fogo
cat[R0 & G0] = 4  # pendurado, devagar
cat[G0 & B0] = 5  # pisca no lugar
# o contorno: 1 px em volta pega o jeito do vizinho
h, w = cat.shape
grown = cat.copy()
for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
    sh = np.zeros_like(cat)
    sh[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = cat[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    grown = np.where((grown == 0) & (sh > 0), sh, grown)
diff = np.abs(F[..., :3] - Hh[..., :3]).sum(axis=2) > 18
moving = (cat > 0) | ((grown > 0) & diff)
moving &= F[..., 3] > 0

def layer(k):
    # (o que pisca não sai da sala: a camada é ele mesmo, mais aceso, por cima)
    sel = (grown == k) & (F[..., 3] > 0) if k == 5 else moving & (grown == k)
    if not sel.any():
        return None, 0
    A = np.zeros((h, w, 4), np.uint8)
    if k == 5:
        lit = np.clip(F[..., :3] * 1.35 + 28, 0, 255)
        A[sel, :3] = lit[sel].astype(np.uint8)
    else:
        A[sel] = F[sel].astype(np.uint8)
    A[sel, 3] = 255
    buf = io.BytesIO()
    Image.fromarray(A, 'RGBA').save(buf, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), int(sel.sum())

text = open(mod).read()
lines = []
for name, k in (('swayTop', 1), ('swayBottom', 2), ('swayFlame', 3), ('swaySwing', 4), ('swayGlow', 5)):
    url, n = layer(k)
    if url:
        lines.append(f"export const {name} = '{url}';")
        print(mod, name, n, 'px')
text = text.rstrip('\n') + "\n// versão 4.1: as peças soltas que mexem por cima da sala (art/roomSway.js)\n" + '\n'.join(lines) + '\n'
open(mod, 'w').write(text)
