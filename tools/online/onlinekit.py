# python3 tools/online/onlinekit.py [prévia.png]
# Versão 2.51: as peças do perfil online em pixel art pintada pixel a pixel (sem imagem baixada):
#   - as 10 molduras (Lv 5 a 50), cada uma uma textura 30×30 para o border-image (fatia 7: os
#     cantos com o enfeite da moldura e as beiradas que repetem a cada 8 px);
#   - as 5 fichas da aposta (16×16), a moeda (9×9) e a plaquinha do nível (9-slice 12×12, fatia 4).
# Escreve src/components/art/onlinePx.js (data URLs). Com um caminho, salva também a prévia
# ampliada de tudo para conferir.
import base64, io, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'src', 'components', 'art', 'onlinePx.js')

S = 30  # lado da textura da moldura
B = 7  # a borda (fatia)
P = 8  # o período das beiradas


def hx(c, a=255):
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(4))


class Tex:
    def __init__(self, w, h):
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.px = self.im.load()
        self.w, self.h = w, h

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            if len(c) == 4 and c[3] < 255 and self.px[x, y][3] > 0:
                base = self.px[x, y]
                a = c[3] / 255
                self.px[x, y] = tuple(int(round(base[i] * (1 - a) + c[i] * a)) for i in range(3)) + (max(base[3], c[3]),)
            else:
                self.px[x, y] = c

    def get(self, x, y):
        return self.px[x, y]


# ------------------------------------------------------------------------------------------
# a geometria da moldura: para cada pixel da borda, o lado, a profundidade (0 = fora) e a
# posição ao longo da beirada (o padrão repete a cada P no meio; os cantos são enfeite próprio)
def border_cells():
    for y in range(S):
        for x in range(S):
            d = min(x, y, S - 1 - x, S - 1 - y)
            if d >= B:
                continue
            corner = (x < B or x >= S - B) and (y < B or y >= S - B)
            if d == y:
                side, t = 'top', x
            elif d == S - 1 - y:
                side, t = 'bottom', x
            elif d == x:
                side, t = 'left', y
            else:
                side, t = 'right', y
            yield x, y, d, side, (t - B) % P, corner


LIT = {'top': 1.0, 'left': 0.75, 'right': -0.55, 'bottom': -0.9}


def bevel(tex, pal, outline, inner=None, ramp=(1, 2, 3, 4, 5)):
    """pal: escuro → claro (5 tons). A luz vem de cima à esquerda; a beirada de dentro desce."""
    inner = inner or outline
    for x, y, d, side, t, corner in border_cells():
        if d == 0:
            c = outline
        elif d == B - 1:
            c = inner
        else:
            lit = LIT[side]
            # 1: quina de fora (pega a luz), 2–4: o corpo, 5: quina de dentro (sombra ao contrário)
            if d == 1:
                k = 4 if lit > 0 else 1
            elif d == B - 2:
                k = 1 if lit > 0 else 3
            else:
                k = 3 if lit > 0.5 else 2 if lit > 0 else 1 + (d == 3)
            c = pal[min(4, max(0, k))]
        tex.set(x, y, c)


def on_edges(tex, fn):
    """fn(x, y, d, side, t) → cor ou None, só nas beiradas (fora dos cantos)."""
    for x, y, d, side, t, corner in border_cells():
        if not corner:
            c = fn(x, y, d, side, t)
            if c is not None:
                tex.set(x, y, c)


def corners(tex, art):
    """art: linhas 7×7 do canto de cima à esquerda; espelha para os outros três."""
    m = {}
    for row in art:
        pass
    for cy, row in enumerate(art['rows']):
        for cx, ch in enumerate(row):
            c = art['key'].get(ch)
            if c is None:
                continue
            for (x, y) in ((cx, cy), (S - 1 - cx, cy), (cx, S - 1 - cy), (S - 1 - cx, S - 1 - cy)):
                tex.set(x, y, c)


def along(side, d):
    """a coordenada ao longo da beirada → (dx, dy) para andar nela."""
    return (1, 0) if side in ('top', 'bottom') else (0, 1)


# ------------------------------------------------------------------------------------------
def madeira():
    t = Tex(S, S)
    pal = [hx('3a1f0c'), hx('5a3216'), hx('7a4a22'), hx('9a6232'), hx('c08a4c')]
    bevel(t, pal, hx('1a0b03'), hx('241206'))
    # o veio da madeira: riscos escuros e claros ao longo da tábua, e o entalhe em V a cada 8
    def grain(x, y, d, side, t_):
        if d in (2, 3, 4):
            if (t_ + d * 3) % 8 == 0:
                return hx('4a2810')
            if (t_ + d * 5) % 8 == 3 and d == 3:
                return hx('a87040')
            if t_ == 4 and d == 3:
                return hx('2e1808')  # o entalhe
            if t_ in (3, 5) and d == 2:
                return hx('5a3216')
        return None

    on_edges(t, grain)
    corners(t, {'rows': [
        '.......',
        '.ooooo.',
        '.oLLMo.',
        '.oLndo.',
        '.oMddo.',
        '.ooooo.',
        '.......',
    ], 'key': {'o': hx('1a0b03'), 'L': hx('d8a060'), 'M': hx('a06a35'), 'n': hx('f0d8a0'), 'd': hx('6b3f1d')}})
    # o prego no meio do bloco do canto
    for (x, y) in ((3, 3), (S - 4, 3), (3, S - 4), (S - 4, S - 4)):
        t.set(x, y, hx('8a8e96'))
    return t


def latao():
    t = Tex(S, S)
    pal = [hx('5a3e10'), hx('8a6420'), hx('c9a040'), hx('e8c870'), hx('fff0b8')]
    bevel(t, pal, hx('2a1a04'), hx('3a2608'))
    # o filete gravado no meio e o reflexo em diagonal
    def engrave(x, y, d, side, t_):
        if d == 3 and t_ % 4 == 0:
            return hx('a07a28')
        if d == 2 and (t_ == 6):
            return hx('fff8d8')
        return None

    on_edges(t, engrave)
    corners(t, {'rows': [
        '.......',
        '.oooo..',
        '.orRo..',
        '.oRro..',
        '.oooo..',
        '.......',
        '.......',
    ], 'key': {'o': hx('3a2608'), 'r': hx('fff0b8'), 'R': hx('b08a30')}})
    for (x, y) in ((2, 2), (S - 3, 2), (2, S - 3), (S - 3, S - 3)):
        t.set(x, y, hx('ffffff'))
    return t


def copo():
    t = Tex(S, S)
    a = 210
    pal = [hx('3c7486', a), hx('5c9aac', a), hx('8ccadb', a), hx('b8e6f2', a), hx('eafcff', 240)]
    bevel(t, pal, hx('183842'), hx('24505c'))
    # as gotas de suor no vidro: um pingo claro com a sombra embaixo, salteados
    def drops(x, y, d, side, t_):
        if d == 3 and t_ == 2:
            return hx('ffffff')
        if d == 4 and t_ == 2:
            return hx('3c7486')
        if d == 2 and t_ == 6:
            return hx('eafcff')
        if d == 4 and t_ == 5:
            return hx('ffffff', 220)
        return None

    on_edges(t, drops)
    corners(t, {'rows': [
        '.......',
        '.hh....',
        '.h.....',
        '.......',
        '.......',
        '.......',
        '.......',
    ], 'key': {'h': hx('ffffff')}})
    return t


def ficha():
    t = Tex(S, S)
    pal = [hx('5a0c08'), hx('8a1410'), hx('b8261c'), hx('d8402c'), hx('f07050')]
    bevel(t, pal, hx('2a0402'), hx('3a0806'))
    # as listras brancas da ficha de cassino (2 px brancos a cada 8) e o pontilhado de dentro
    def stripes(x, y, d, side, t_):
        if 1 <= d <= 5 and t_ in (2, 3):
            return hx('f4ead2') if d < 5 else hx('c8bca0')
        if d == 3 and t_ in (6,):
            return hx('f4ead2')
        return None

    on_edges(t, stripes)
    corners(t, {'rows': [
        '.......',
        '.wwwww.',
        '.wkkkw.',
        '.wkrkw.',
        '.wkkkw.',
        '.wwwww.',
        '.......',
    ], 'key': {'w': hx('f4ead2'), 'k': hx('1a1410'), 'r': hx('d8402c')}})
    return t


def fumaca():
    t = Tex(S, S)
    pal = [hx('24221f'), hx('3c3934'), hx('5a5650'), hx('7c7870'), hx('a8a49a')]
    bevel(t, pal, hx('0e0d0c'), hx('181614'))
    # as volutas de fumaça: curvas claras que vão e voltam
    wave = [2, 2, 3, 4, 4, 4, 3, 2]

    def curls(x, y, d, side, t_):
        if d == wave[t_]:
            return hx('c8c4ba', 230)
        if d == wave[(t_ + 4) % 8] and d in (2, 3):
            return hx('8a867e')
        return None

    on_edges(t, curls)
    corners(t, {'rows': [
        '.......',
        '.ss....',
        '.s.s...',
        '..ss...',
        '.......',
        '.......',
        '.......',
    ], 'key': {'s': hx('d8d4ca')}})
    return t


def chumbo():
    t = Tex(S, S)
    pal = [hx('1e2024'), hx('34373c'), hx('4c5058'), hx('6c7078'), hx('9aa0a8')]
    bevel(t, pal, hx('08090a'), hx('121316'))
    # a corrente: um elo deitado e um em pé, alternados ao longo da beirada
    def chain(x, y, d, side, t_):
        if t_ < 5:
            # o elo deitado: um anel 5×3 (d 2..4)
            if d in (2, 4) and 0 < t_ < 4:
                return hx('b8bec6') if d == 2 else hx('5a5e66')
            if d == 3 and t_ in (0, 4):
                return hx('8a9098')
            if d == 3 and 0 < t_ < 4:
                return hx('121316')
        else:
            if d == 3 and t_ in (5, 6, 7):
                return hx('c8ced6') if t_ == 6 else hx('7a8088')
        return None

    on_edges(t, chain)
    corners(t, {'rows': [
        '.......',
        '.ooooo.',
        '.oLLMo.',
        '.oLkMo.',
        '.oMMDo.',
        '.ooooo.',
        '.......',
    ], 'key': {'o': hx('08090a'), 'L': hx('a8aeb6'), 'M': hx('6c7078'), 'D': hx('3c4046'), 'k': hx('121316')}})
    return t


def bicheiro():
    t = Tex(S, S)
    pal = [hx('6a4208'), hx('a8701c'), hx('e0a038'), hx('f8d070'), hx('fff4c0')]
    bevel(t, pal, hx('2a1802'), hx('3a2404'))
    # o ouro trabalhado: losangos gravados ao longo
    def filigree(x, y, d, side, t_):
        diamond = {0: (3,), 1: (2, 4), 2: (3,), 4: (3,), 5: (2, 4), 6: (3,)}
        if d in diamond.get(t_, ()):
            return hx('a8701c')
        if t_ == 1 and d == 3:
            return hx('fff4c0')
        return None

    on_edges(t, filigree)
    corners(t, {'rows': [
        '.......',
        '..ooo..',
        '.oGgGo.',
        '.ogGgo.',
        '.oGgGo.',
        '..ooo..',
        '.......',
    ], 'key': {'o': hx('2a1802'), 'G': hx('1e8a4a'), 'g': hx('7af0a0')}})
    return t


def neon():
    t = Tex(S, S)
    # o tubo escuro com o gás aceso no meio (rosa) e a borda de dentro azul
    pal = [hx('140410'), hx('22081c'), hx('2e0c26'), hx('3a1030'), hx('4a1840')]
    bevel(t, pal, hx('050104'), hx('0a0208'))

    def tube(x, y, d, side, t_):
        if d == 3:
            return hx('ffd0ea')
        if d in (2, 4):
            return hx('ff4fa8')
        if d == 5:
            return hx('5cdcff', 200)
        return None

    # o tubo dá a volta inteira (as quinas dobram, como o neon de verdade)
    for x, y, d, side, t_, corner in border_cells():
        c = tube(x, y, d, side, t_)
        if c is not None:
            t.set(x, y, c)
    # os suportes do tubo (os grampinhos escuros) nas quinas
    corners(t, {'rows': [
        '.......',
        '.gg....',
        '.g.....',
        '.......',
        '.......',
        '.......',
        '.......',
    ], 'key': {'g': hx('8a8e96')}})
    return t


def obsidiana():
    t = Tex(S, S)
    pal = [hx('050307'), hx('0e0a12'), hx('1a1420'), hx('2c2434'), hx('4a3e58')]
    bevel(t, pal, hx('000000'), hx('2a0a02'))
    # as rachaduras de lava: um raio que corta a pedra e brilha
    crack = [2, 3, 3, 4, 4, 3, 2, 2]

    def lava(x, y, d, side, t_):
        if d == crack[t_] and t_ not in (6, 7):
            return hx('ff7a24') if t_ % 3 else hx('ffd060')
        if d == 1 and t_ == 2:
            return hx('8a7aa0')  # o brilho do vidro vulcânico
        return None

    on_edges(t, lava)
    corners(t, {'rows': [
        '.......',
        '.kkkk..',
        '.kOyk..',
        '.kyOk..',
        '.kkkk..',
        '.......',
        '.......',
    ], 'key': {'k': hx('000000'), 'O': hx('ff7a24'), 'y': hx('ffd060')}})
    return t


def coroa():
    t = Tex(S, S)
    # o veludo roxo entre dois filetes de ouro
    for x, y, d, side, tt, corner in border_cells():
        lit = LIT[side]
        if d == 0:
            c = hx('2a1802')
        elif d == 1:
            c = hx('fff0b8') if lit > 0 else hx('e0a038')
        elif d == B - 2:
            c = hx('e0a038') if lit > 0 else hx('fff0b8')
        elif d == B - 1:
            c = hx('1a0828')
        else:
            c = [hx('4a1c80'), hx('6a2cb0'), hx('8a48d8')][(d - 2) if lit > 0 else max(0, 2 - (d - 2) - 1)]
        t.set(x, y, c)

    def jewels(x, y, d, side, t_):
        if d == 3 and t_ == 4:
            return hx('ff4060')
        if d in (2, 4) and t_ == 4:
            return hx('f0b64a')
        if d == 3 and t_ in (3, 5):
            return hx('f0b64a')
        return None

    on_edges(t, jewels)
    corners(t, {'rows': [
        'ooooooo',
        'oGGGGGo',
        'oGrrGGo',
        'oGrRGGo',
        'oGGGGGo',
        'oGGGGo.',
        'ooooo..',
    ], 'key': {'o': hx('2a1802'), 'G': hx('f0b64a'), 'r': hx('ff4060'), 'R': hx('ffd0d8')}})
    return t



# ------------------------------------------------------------------------------------------
# versão 2.52: as molduras da vendinha (101 a 105)
def tampinhas():
    t = Tex(S, S)
    pal = [hx('2a1608'), hx('3e2210'), hx('543018'), hx('6a3e20'), hx('8a5630')]
    bevel(t, pal, hx('120802'), hx('1a0c04'))
    caps = [('c8261c', 'ff6a50'), ('e0a020', 'fff0a0'), ('1e7a3c', '6ad08a'), ('2c5aa8', '80b0f0')]

    # as tampinhas pregadas na tábua, uma a cada 8 (a borda serrilhada, o miolo e o brilho)
    def caps_at(x, y, d, side, t_):
        cx = 4 if t_ >= 0 else 0
        dx = t_ - 3.5
        dy = d - 3
        r2 = dx * dx + dy * dy
        k = ((x // P) + (y // P) + (0 if side in ('top', 'bottom') else 1)) % 4
        base, light = caps[k]
        if r2 <= 7.5:
            if r2 > 5:
                return hx('d8d0c0') if (t_ + d) % 2 == 0 else hx(base)
            if dx < 0 and dy < 0:
                return hx(light)
            return hx(base)
        return None

    on_edges(t, caps_at)
    corners(t, {'rows': [
        '.......',
        '.ssss..',
        '.sYYs..',
        '.sYys..',
        '.ssss..',
        '.......',
        '.......',
    ], 'key': {'s': hx('d8d0c0'), 'Y': hx('e0a020'), 'y': hx('fff0a0')}})
    return t


def azulejo():
    t = Tex(S, S)
    pal = [hx('9aa8c0'), hx('c8d4e8'), hx('eef2fa'), hx('f8faff'), hx('ffffff')]
    bevel(t, pal, hx('102a5c'), hx('1a3a7a'))
    blue, dark = hx('2a5ab8'), hx('16367a')

    # o desenho do azulejo: uma florzinha azul a cada 8 e o losango entre elas
    def flower(x, y, d, side, t_):
        if 1 <= d <= 5:
            if (t_ == 3 or t_ == 4) and d in (2, 4):
                return blue
            if t_ in (2, 5) and d == 3:
                return blue
            if t_ in (3, 4) and d == 3:
                return dark
            if t_ in (0, 7) and d == 3:
                return blue
        return None

    on_edges(t, flower)
    corners(t, {'rows': [
        '.......',
        '.bbbbb.',
        '.bwbwb.',
        '.bbdbb.',
        '.bwbwb.',
        '.bbbbb.',
        '.......',
    ], 'key': {'b': blue, 'w': hx('ffffff'), 'd': dark}})
    return t


def saojoao():
    t = Tex(S, S)
    pal = [hx('7a5a20'), hx('a8823a'), hx('c8a050'), hx('dcb868'), hx('f0d488')]
    bevel(t, pal, hx('3a2808'), hx('4a3410'))
    flags = ['d8261c', 'f0c020', '2c6ad8', '2a9a4a']

    # o barbante e as bandeirinhas penduradas nele (o triângulo apontando para dentro)
    def bunting(x, y, d, side, t_):
        if d == 1:
            return hx('f4ecd8')
        k = ((x // P) + (y // P) + (0 if side in ('top', 'bottom') else 2)) % 4
        if 2 <= d <= 5:
            half = (5 - d) * 0.75 + 0.5
            if abs(t_ - 3.5) <= half:
                c = hx(flags[k])
                return mix(c, hx('ffffff'), 0.35) if d == 2 and t_ < 4 else c
        return None

    on_edges(t, bunting)
    corners(t, {'rows': [
        '.......',
        '.rrrr..',
        '.ryyr..',
        '.ryyr..',
        '.rrrr..',
        '.......',
        '.......',
    ], 'key': {'r': hx('d8261c'), 'y': hx('f0c020')}})
    return t


def carnaval():
    t = Tex(S, S)
    pal = [hx('2a0a4a'), hx('3e1468'), hx('521e86'), hx('6a2ca4'), hx('8a44c8')]
    bevel(t, pal, hx('140428'), hx('1e0838'))
    conf = ['ff4060', 'f0c020', '40d0ff', '60e070', 'ff8a2a', 'ffffff']

    # a serpentina dourada em zigue-zague e os confetes salpicados
    zig = [2, 3, 4, 5, 5, 4, 3, 2]

    def party(x, y, d, side, t_):
        if d == zig[t_]:
            return hx('ffd84a')
        h = (x * 7 + y * 13) % 11
        if 1 <= d <= 5 and h == 0:
            return hx(conf[(x + y) % len(conf)])
        return None

    on_edges(t, party)
    corners(t, {'rows': [
        '.......',
        '.p.y...',
        '..g..b.',
        '.y.p...',
        '...b.g.',
        '.g.....',
        '.......',
    ], 'key': {'p': hx('ff4060'), 'y': hx('f0c020'), 'g': hx('60e070'), 'b': hx('40d0ff')}})
    return t


def diamante():
    t = Tex(S, S)
    pal = [hx('6a7a90'), hx('a8b8cc'), hx('d4e0ec'), hx('eef6ff'), hx('ffffff')]
    bevel(t, pal, hx('1a2434'), hx('2a3648'))

    # as facetas: losangos claros e escuros alternados, com um ponto de luz azul
    def facets(x, y, d, side, t_):
        if 1 <= d <= 5:
            k = abs(t_ - 3.5) + abs(d - 3)
            if k < 1.6:
                return hx('ffffff')
            if k < 2.6:
                return hx('9ad8ff')
            if k > 4.2:
                return hx('8a9ab0')
        return None

    on_edges(t, facets)
    corners(t, {'rows': [
        '...w...',
        '..wWb..',
        '.wWWWb.',
        'wWWBWWb',
        '.bWWWb.',
        '..bWb..',
        '...b...',
    ], 'key': {'w': hx('ffffff'), 'W': hx('d8f0ff'), 'B': hx('6ac0ff'), 'b': hx('6a8aa8')}})
    return t


SHOP_FRAMES = [(101, tampinhas), (102, azulejo), (103, saojoao), (104, carnaval), (105, diamante)]


# ------------------------------------------------------------------------------------------
# versão 3.1: as molduras dos desafios (201 a 203), uma por desafio vencido
def osso():
    """Só no Osso: ossinhos amarrados lado a lado, com a junta (as duas bolinhas) a cada 8."""
    t = Tex(S, S)
    pal = [hx('8a7e62'), hx('b8aa88'), hx('d8ccac'), hx('ece2c8'), hx('fbf6e6')]
    bevel(t, pal, hx('2a2418'), hx('3a3222'))
    shade, crack = hx('a89a78'), hx('6a5e44')

    def joints(x, y, d, side, t_):
        if not 1 <= d <= 5:
            return None
        # a junta: duas bolinhas nas pontas de cada osso (t 0 e 7), o vão escuro entre os ossos
        if t_ in (0, 7):
            if d == 3:
                return hx('3a3222')
            return hx('fbf6e6') if d in (1, 2) and t_ == 0 else shade if d in (4, 5) else None
        if t_ in (1, 6) and d in (1, 5):
            return pal[3] if d == 1 else shade
        # a rachadura no meio do osso
        if t_ == 4 and d == 3 and (x + y) % 16 < 8:
            return crack
        return None

    on_edges(t, joints)
    corners(t, {'rows': [
        '.......',
        '.bb.bb.',
        '.bWWWb.',
        '..WeW..',
        '.bWWWb.',
        '.bb.bb.',
        '.......',
    ], 'key': {'b': hx('ece2c8'), 'W': hx('fbf6e6'), 'e': hx('2a2418')}})
    # o amarrado de barbante nas juntas dos cantos
    for (x, y) in ((3, 1), (S - 4, 1), (3, S - 2), (S - 4, S - 2), (1, 3), (S - 2, 3), (1, S - 4), (S - 2, S - 4)):
        t.set(x, y, hx('8a5a2a'))
    return t


def bebada():
    """Mesa Bêbada: o vidro verde de garrafa com a cachaça dentro e as bolhinhas subindo."""
    t = Tex(S, S)
    pal = [hx('0e3a1c'), hx('16582a'), hx('1f7a3a'), hx('3aa058'), hx('8ae0a0')]
    bevel(t, pal, hx('061a0c'), hx('0a2814'))
    amber = [hx('a8620e'), hx('d88a1c'), hx('f0b440')]

    def drink(x, y, d, side, t_):
        if 2 <= d <= 4:
            # a cachaça balança: o nível sobe e desce ao longo da beirada
            lvl = [2, 2, 3, 3, 4, 4, 3, 3][t_]
            if d >= lvl:
                c = amber[min(2, d - lvl)] if side in ('top', 'left') else amber[max(0, 2 - (d - lvl))]
                if (t_ * 3 + d + x // P) % 11 == 0:
                    return hx('fff0b8')  # a bolha
                return c
        if d == 1 and t_ % 4 == 1:
            return hx('d8ffe0')  # o brilho do vidro
        return None

    on_edges(t, drink)
    corners(t, {'rows': [
        '.......',
        '..rrr..',
        '.rRRRr.',
        '.rRyRr.',
        '.rRRRr.',
        '..rrr..',
        '.......',
    ], 'key': {'r': hx('8a1a10'), 'R': hx('d83a20'), 'y': hx('f0c020')}})
    return t


def sangue():
    """Tudo ou Nada: o ferro escuro com o vermelho escorrendo e um coração em cada canto."""
    t = Tex(S, S)
    pal = [hx('1a0c0c'), hx('2a1414'), hx('3a1c1c'), hx('4e2626'), hx('6a3434')]
    bevel(t, pal, hx('080202'), hx('0e0404'))
    red, deep, shine = hx('c01020'), hx('7a0810'), hx('ff6070')

    def drips(x, y, d, side, t_):
        if not 1 <= d <= 5:
            return None
        # a faixa de sangue rente à beirada de fora e as gotas escorrendo para dentro
        if d == 1:
            return shine if t_ == 2 else red
        length = [0, 3, 0, 0, 1, 0, 2, 0][t_]
        if length and d - 1 <= length:
            return shine if d == 2 and t_ == 1 else deep if d - 1 == length else red
        if d == 3 and t_ in (2, 3):
            return pal[4]  # o rebite do ferro
        return None

    on_edges(t, drips)
    corners(t, {'rows': [
        '.......',
        '.RR.RR.',
        'RrrRrrR',
        'RrsrrrR',
        '.RrrrR.',
        '..RrR..',
        '...R...',
    ], 'key': {'R': hx('7a0810'), 'r': hx('e01a2c'), 's': hx('ffb0b8')}})
    return t


CHALLENGE_FRAMES = [(201, osso), (202, bebada), (203, sangue)]

FRAMES = [(5, madeira), (10, latao), (15, copo), (20, ficha), (25, fumaca), (30, chumbo), (35, bicheiro), (40, neon), (45, obsidiana), (50, coroa)]


# ------------------------------------------------------------------------------------------
# as fichas da aposta (16×16): a ficha de cassino vista de cima, com as listras na borda
CHIP_ROWS = [
    '.....oooooo.....',
    '...ooBBwwBBoo...',
    '..oBBBwwwwBBBo..',
    '.oBBBBBBBBBBBBo.',
    '.oBBbbbbbbbbBBo.',
    'owBBbFFFFFFbBBwo',
    'owwBbFIIIIFbBwwo',
    'oBBBbFIccIFbBBBo',
    'oBBBbFIccIFbBBBo',
    'owwBbFIIIIFbBwwo',
    'owBBbFFFFFFbBBwo',
    '.oBBbbbbbbbbBBo.',
    '.oBBBBBBBBBBBBo.',
    '..oBBBwwwwBBBo..',
    '...ooBBwwBBoo...',
    '.....oooooo.....',
]
CHIPS = {
    'amistosa': ('9a9488', 'f4ead2', 'cfc6b0'),
    'baixa': ('2c5aa8', 'f4ead2', '5a8ad8'),
    'media': ('1e7a3c', 'f4ead2', '48b068'),
    'alta': ('22201e', 'f0b64a', '4a4640'),
    'pesada': ('6a2cb0', 'f0b64a', '9a5ae0'),
    # versão 3.2: a de ouro (500) e a do bicheiro (1000)
    'ouro': ('d8a020', '2a1a04', 'fff0a0'),
    'bicheiro': ('9a0e1e', 'ffd84a', 'e04050'),
}


def chip(base, stripe, rim):
    t = Tex(16, 16)
    key = {'o': hx('120a04'), 'B': hx(base), 'w': hx(stripe), 'b': hx(rim), 'F': hx(base), 'I': hx(rim), 'c': hx(stripe)}
    for y, row in enumerate(CHIP_ROWS):
        for x, ch in enumerate(row):
            if ch in key:
                t.set(x, y, key[ch])
    # a luz de cima à esquerda e a sombra embaixo (a espessura da ficha)
    for x in range(4, 12):
        if t.get(x, 1)[3]:
            t.set(x, 1, mix(t.get(x, 1), hx('ffffff'), 0.35))
    for x in range(3, 13):
        if t.get(x, 14)[3]:
            t.set(x, 14, mix(t.get(x, 14), hx('000000'), 0.35))
    return t


COIN_ROWS = [
    '..ooooo..',
    '.oYYYYGo.',
    'oYWYYYGDo',
    'oYYGGYGDo',
    'oYYGYYGDo',
    'oYYGGYGDo',
    'oGYYYYGDo',
    '.oDDDDDo.',
    '..ooooo..',
]


def coin():
    t = Tex(9, 9)
    key = {'o': hx('2a1608'), 'Y': hx('f0b64a'), 'W': hx('fff3b8'), 'G': hx('c88a24'), 'D': hx('8a5a14')}
    for y, row in enumerate(COIN_ROWS):
        for x, ch in enumerate(row):
            if ch in key:
                t.set(x, y, key[ch])
    return t


# a plaquinha do nível: madeira escura com o filete de latão (9-slice 12×12, fatia 4)
def badge():
    t = Tex(12, 12)
    for y in range(12):
        for x in range(12):
            d = min(x, y, 11 - x, 11 - y)
            if d == 0:
                c = hx('1a0b03')
            elif d == 1:
                c = hx('ffe08a') if (y <= x and y < 11 - x) or x == 1 and y < 11 else hx('a8701c')
                if y == 1 or x == 1:
                    c = hx('ffe08a')
                if y == 10 or x == 10:
                    c = hx('a8701c')
            elif d == 2:
                c = hx('2a1608')
            else:
                c = hx('4a2c12') if y < 6 else hx('3a200c')
            t.set(x, y, c)
    for (x, y) in ((0, 0), (11, 0), (0, 11), (11, 11)):
        t.set(x, y, (0, 0, 0, 0))
    return t


# ------------------------------------------------------------------------------------------
# versão 2.51: as gravuras dos cartazes dos modos (impressão de lambe-lambe em duas tintas,
# preta e vermelha, com retícula; o papel é o do cartaz, então o fundo fica transparente)
INK = hx('241608')
RED = hx('b0281c')
PAPER = hx('efe0b8')
IW, IH = 92, 56


def halftone(x, y, k):
    """a retícula da tinta: k = 0 (nada) a 1 (chapado)."""
    m = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    return (m[y % 4][x % 4] + 0.5) / 16 < k


def tile_rot(t, cx, cy, ang, a, b, w=18, h=34):
    """uma pedra de dominó girada (a borda e o risco do meio em tinta preta, as pintas 2×2)."""
    import math
    ca, sa = math.cos(ang), math.sin(ang)
    R = int(max(w, h))
    grid = {0: [], 1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
    step = w / 3.4
    for y in range(cy - R, cy + R + 1):
        for x in range(cx - R, cx + R + 1):
            dx, dy = x - cx + 0.5, y - cy + 0.5
            u = dx * ca + dy * sa
            v = -dx * sa + dy * ca
            if abs(u) > w / 2 or abs(v) > h / 2:
                continue
            # o canto arredondado
            if abs(u) > w / 2 - 2 and abs(v) > h / 2 - 2 and (abs(u) - (w / 2 - 2)) ** 2 + (abs(v) - (h / 2 - 2)) ** 2 > 4:
                continue
            edge = abs(u) > w / 2 - 1.6 or abs(v) > h / 2 - 1.6
            c = INK if edge or abs(v) < 0.8 else PAPER
            if not edge and abs(v) >= 0.8:
                half = -1 if v < 0 else 1
                val = a if half < 0 else b
                for (px, py) in grid[val]:
                    pu, pv = px * step, half * h / 4 + py * step * 0.85
                    if abs(u - pu) < 1.4 and abs(v - pv) < 1.4:
                        c = INK
            t.set(x, y, c)


def tile_up(t, x0, y0, a, b, w=20, h=38):
    """uma pedra de dominó em pé, desenhada pixel a pixel (pintas 2×2 numa grade de 3)."""
    grid = {0: [], 1: [(1, 1)], 2: [(0, 0), (2, 2)], 3: [(0, 0), (1, 1), (2, 2)], 4: [(0, 0), (2, 0), (0, 2), (2, 2)], 5: [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2)], 6: [(0, 0), (2, 0), (0, 1), (2, 1), (0, 2), (2, 2)]}
    for y in range(h):
        for x in range(w):
            corner = (x in (0, w - 1)) and (y in (0, h - 1))
            if corner:
                continue
            edge = x in (0, 1, w - 2, w - 1) and not (1 < y < h - 2) or x in (0, w - 1) or y in (0, h - 1)
            c = INK if edge else PAPER
            t.set(x0 + x, y0 + y, c)
    # a sombra embaixo (a espessura da pedra) e o risco do meio
    for x in range(1, w - 1):
        t.set(x0 + x, y0 + h - 2, INK)
        t.set(x0 + x, y0 + h // 2, INK)
    for half, val in ((0, a), (1, b)):
        oy = y0 + 3 + half * (h // 2)
        for (gx, gy) in grid[val]:
            px = x0 + 4 + gx * 5
            py = oy + gy * 5
            for dy in range(2):
                for dx in range(2):
                    t.set(px + dx, py + dy, INK)
    # o brilho na quina de cima
    t.set(x0 + 2, y0 + 2, PAPER)


def art_duelo():
    import math
    t = Tex(IW, IH)
    cx, cy = IW // 2, IH // 2 + 4
    # a explosão vermelha onde as pedras se encontram (raios em retícula)
    bx, by = cx, cy - 15
    for y in range(IH):
        for x in range(IW):
            dx, dy = x - bx, (y - by) * 1.2
            r = math.hypot(dx, dy)
            ang = math.atan2(dy, dx)
            ray = (math.cos(ang * 7) + 1) / 2
            if 4 < r < 22 and ray > 0.5 and halftone(x, y, 1.1 - r / 22):
                t.set(x, y, RED)
            if r <= 5:
                t.set(x, y, RED)
    # as duas pedras, inclinadas uma contra a outra (o 6|6 e o 5|6, a batida)
    # (em pé, sem girar: pixel limpo) uma de frente para a outra, o 6|6 contra o 5|6
    tile_up(t, cx - 25, cy - 16, 6, 6)
    tile_up(t, cx + 5, cy - 16, 5, 6)
    # os risquinhos do estalo
    for (x0, y0, x1, y1) in ((bx - 12, by - 9, bx - 8, by - 6), (bx + 12, by - 9, bx + 8, by - 6), (bx, by - 14, bx, by - 9)):
        n = max(abs(x1 - x0), abs(y1 - y0))
        for k in range(n + 1):
            t.set(round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n), INK)
    return t


def art_roda():
    import math
    t = Tex(IW, IH)
    cx, cy = IW // 2, IH // 2 + 2
    rx, ry = 26, 15
    # as 5 cadeiras em volta (pretas, vistas de cima, com o encosto)
    for i in range(5):
        a = -math.pi / 2 + i * 2 * math.pi / 5 + math.pi / 5
        px, py = round(cx + math.cos(a) * (rx + 7)), round(cy + math.sin(a) * (ry + 7))
        # a banqueta redonda (o assento vermelho com o aro preto)
        for y in range(-5, 6):
            for x in range(-5, 6):
                d = x * x + y * y
                if d <= 24:
                    t.set(px + x, py + y, INK if d > 12 else (RED if halftone(px + x, py + y, 0.8) else PAPER))
    # o tampo da mesa (vermelho com retícula) e a borda preta
    for y in range(IH):
        for x in range(IW):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1:
                if d > 0.82:
                    t.set(x, y, INK)
                elif halftone(x, y, 0.75 - d * 0.35):
                    t.set(x, y, RED)
                else:
                    t.set(x, y, PAPER)
    # a fileira de pedras no meio da mesa
    for k, (dx, dy, horiz) in enumerate(((-12, 0, True), (0, 0, True), (12, 0, True), (0, -7, False))):
        w, h = (10, 5) if horiz else (5, 10)
        x0, y0 = cx + dx - w // 2, cy + dy - h // 2
        if not horiz:
            continue
        for y in range(h):
            for x in range(w):
                edge = x in (0, w - 1) or y in (0, h - 1)
                t.set(x0 + x, y0 + y, INK if edge or x == w // 2 else PAPER)
        t.set(x0 + 2, y0 + 2, INK)
        t.set(x0 + 7, y0 + 2, INK)
    return t


def url(tex):
    buf = io.BytesIO()
    tex.im.save(buf, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    # versão 3.1: as molduras saem do framekit.py (cada uma com a sua silhueta)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import framekit
    frames = [(lv, fn(Tex)) for lv, fn in framekit.FRAMES + framekit.SHOP_FRAMES + framekit.CHALLENGE_FRAMES + framekit.CREATOR_FRAMES + framekit.LEGEND_FRAMES]
    parts = framekit.criador_parts(Tex)
    chips = [(k, chip(*v)) for k, v in CHIPS.items()]
    c, b = coin(), badge()
    lines = [
        '// gerado por tools/online/onlinekit.py: as peças do perfil online (PNG em data URL)',
        '/** As molduras (textura 30×30, fatia 7 do border-image), por nível. */',
        'export const FRAME_PX = {',
    ]
    lines += [f"  {lv}: '{url(t)}'," for lv, t in frames]
    lines += ['};', '/** Versão 4.1: as peças do efeito da Moldura do Criador (coroa, asa e labareda). */', 'export const CREATOR_PX = {']
    lines += [f"  {k}: '{url(t)}'," for k, t in parts.items()]
    lines += ['};', '/** Versão 4.1: as peças vivas das molduras lendárias (asa, planeta, nuvem, máscara e olho). */', 'export const LEGEND_PX = {']
    lines += [f"  {k}: '{url(t)}'," for k, t in framekit.legend_parts(Tex).items()]
    lines += ['};', '/** As fichas da aposta (16×16). */', 'export const CHIP_PX = {']
    lines += [f"  {k}: '{url(t)}'," for k, t in chips]
    lines += ['};', '/** As gravuras dos cartazes dos modos (92×56, papel transparente). */', f"export const MODE_ART_PX = {{ duelo: '{url(art_duelo())}', roda: '{url(art_roda())}' }};"]
    lines += [f"export const COIN_PX = '{url(c)}';", f"/** A plaquinha do nível (12×12, fatia 4). */\nexport const BADGE_PX = '{url(b)}';", '']
    with open(OUT, 'w') as f:
        f.write('\n'.join(lines))
    print('ok', OUT, os.path.getsize(OUT))
    if len(sys.argv) > 1:
        sc = 8
        sheet = Image.new("RGBA", ((S + 4) * 5 * sc, ((S + 4) * 6 + 20) * sc), hx('3a3020'))
        for i, (lv, tx) in enumerate(frames):
            sheet.alpha_composite(tx.im.resize((S * sc, S * sc), Image.NEAREST), ((i % 5) * (S + 4) * sc, (i // 5) * (S + 4) * sc))
        for i, (k, tx) in enumerate(parts.items()):
            sheet.alpha_composite(tx.im.resize((tx.w * sc, tx.h * sc), Image.NEAREST), ((i + 1) * (S + 4) * sc, 5 * (S + 4) * sc))
        y0 = (S + 4) * 6 * sc
        for i, (k, tx) in enumerate(chips):
            sheet.alpha_composite(tx.im.resize((16 * sc, 16 * sc), Image.NEAREST), (i * 18 * sc, y0))
        sheet.alpha_composite(c.im.resize((9 * sc, 9 * sc), Image.NEAREST), (5 * 18 * sc, y0))
        sheet.alpha_composite(b.im.resize((12 * sc, 12 * sc), Image.NEAREST), (5 * 18 * sc + 11 * sc, y0))
        for i, a in enumerate((art_duelo(), art_roda())):
            bg = Image.new('RGBA', (IW * sc, IH * sc), PAPER)
            bg.alpha_composite(a.im.resize((IW * sc, IH * sc), Image.NEAREST))
            sheet2 = sheet
            sheet = Image.new('RGBA', (max(sheet2.width, (IW + 4) * 2 * sc), sheet2.height + (IH + 4) * sc * (1 if i == 0 else 0)), hx('3a3020'))
            sheet.alpha_composite(sheet2, (0, 0))
            sheet.alpha_composite(bg, (i * (IW + 4) * sc, sheet2.height - (IH + 4) * sc * (0 if i == 0 else 1) if i else sheet2.height))
        sheet.save(sys.argv[1])


main()
