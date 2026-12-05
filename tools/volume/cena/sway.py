# python3 sway.py <sala.png> <mascara.png> <src/components/art/rooms/landX.js>
# Versão 4.1: a camada que balança (as cores da sala pronta onde a máscara é branca), acrescentada
# ao módulo da sala como `export const sway` (PNG em data URL, transparente fora das copas).
import base64, io, sys
import numpy as np
from PIL import Image

src, mask, mod = sys.argv[1:4]
A = np.asarray(Image.open(src).convert('RGBA')).copy()
M = np.asarray(Image.open(mask).convert('RGBA'))[..., 3] > 0
A[~M] = 0
A[M, 3] = 255
im = Image.fromarray(A, 'RGBA')
buf = io.BytesIO()
im.save(buf, 'PNG', optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
text = open(mod).read()
if 'export const sway' in text:
    text = text[: text.index('export const sway')]
text = text.rstrip('\n') + f"\n// versão 4.1: o que balança (copas, palmas, bandeirinhas), por cima da sala\nexport const sway = 'data:image/png;base64,{b64}';\n"
open(mod, 'w').write(text)
print(mod, 'balança', int(M.sum()), 'px', len(b64), 'b64')
