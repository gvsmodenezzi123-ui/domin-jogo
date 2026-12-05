# Versão 3.1: as 18 molduras redesenhadas, cada uma com a SUA silhueta (não só outra cor):
# cantos redondos, chanfrados, serrilhados, coroa por cima, gotas escorrendo, correntes vazadas,
# tubos de neon soltos... A textura continua 30×30 com fatia 7 (o border-image do CSS): a
# profundidade d vai de 0 (fora) a 6 (dentro, já em cima da foto); t é a posição ao longo da
# beirada (repete a cada 8); nos cantos, (cx, cy) é o pixel no canto de cima à esquerda, espelhado.
import math

S, B, P = 30, 7, 8


def hx(c, a=255):
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def mix(a, b, k):
    return tuple(int(round(a[i] + (b[i] - a[i]) * k)) for i in range(4))


LIT = {'top': 1.0, 'left': 0.6, 'right': -0.5, 'bottom': -0.9}


def cells():
    """todo pixel da borda: (x, y, d, side, t, corner, cx, cy). cx/cy: no canto espelhado (0..6)."""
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
            cx = x if x < B else S - 1 - x
            cy = y if y < B else S - 1 - y
            vside = 'top' if y < S // 2 else 'bottom'
            hside = 'left' if x < S // 2 else 'right'
            yield x, y, d, side, (t - B) % P, corner, cx, cy, vside, hside


def paint(tex, fn):
    for x, y, d, side, t, corner, cx, cy, vs, hs in cells():
        c = fn(x=x, y=y, d=d, side=side, t=t, corner=corner, cx=cx, cy=cy, vs=vs, hs=hs)
        if c is not None:
            tex.set(x, y, c)


def shade(pal, side, k):
    """pal escuro→claro; k = tom base (0..len-1); a luz vem de cima à esquerda."""
    lit = LIT[side]
    j = k + (1 if lit > 0.5 else 0) - (1 if lit < 0 else 0)
    return pal[max(0, min(len(pal) - 1, j))]


def disc(cx, cy, ox, oy, r):
    return (cx - ox) ** 2 + (cy - oy) ** 2 <= r * r


# ------------------------------------------------------------------------------------------
# Lv 5 · Madeira de Boteco: tábuas grossas que se cruzam nos cantos (as pontas sobram para fora,
# como caixote de feira), com o veio e os pregos
def madeira(Tex):
    t = Tex(S, S)
    wood = [hx('3a1f0c'), hx('5a3216'), hx('7a4a22'), hx('9a6232'), hx('c08a4c')]
    ink = hx('1a0b03')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # a tábua de cima passa por cima da do lado: a ponta sai até a beirada de fora
            hor = 1 <= cy <= 5
            ver = 1 <= cx <= 5
            if cx == 0 and cy == 0:
                return None
            if hor and cx <= 6:
                if cy in (1, 5):
                    return ink
                if cx == 0:
                    return ink
                if cx == 2 and cy == 3:
                    return hx('b8bcc4')  # o prego
                return wood[3] if cy == 2 else wood[2] if cy == 3 else wood[1]
            if ver and cy <= 6:
                if cx in (1, 5) or cy == 0:
                    return ink
                return wood[2] if cx == 2 else wood[1]
            return None
        if d == 0:
            return None
        if d in (1, 6):
            return ink
        g = shade(wood, side, 2 if d in (2, 3) else 1)
        if (t + d * 3) % 8 == 0:
            return wood[0]
        if d == 2 and t % 4 == 1:
            return wood[4]
        return g

    paint(t, f)
    return t


# Lv 10 · Latão Polido: um filete fino de latão e, nos cantos, quatro rosetas redondas grandes
def latao(Tex):
    t = Tex(S, S)
    br = [hx('5a3e10'), hx('8a6420'), hx('c9a040'), hx('e8c870'), hx('fff0b8')]
    ink = hx('2a1a04')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            if disc(cx, cy, 3, 3, 3.4):
                if not disc(cx, cy, 3, 3, 2.5):
                    return ink
                if disc(cx, cy, 3, 3, 0.8):
                    return hx('a0201a')
                if disc(cx, cy, 2.3, 2.3, 1.0):
                    return br[4]
                return br[3] if (cx + cy) < 6 else br[1]
            if 4 <= d <= 6:
                return ink if d in (4, 6) else br[2]
            return None
        if d == 3 or d == 6:
            return ink
        if d == 4:
            return br[4] if t % 4 == 0 else shade(br, side, 3)
        if d == 5:
            return shade(br, side, 1)
        return None

    paint(t, f)
    return t


# Lv 15 · Copo Suado: vidro de copo americano, cantos bem redondos, translúcido, com as gotas
# escorrendo por fora embaixo
def copo(Tex):
    t = Tex(S, S)
    glass = hx('bfe6f2', 150)
    rim = hx('2a5a6a')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            r = math.hypot(6.5 - cx, 6.5 - cy)
            if r > 6.6:
                return None
            if r > 5.6:
                return rim
            if r > 1.6:
                if r > 4.6 and cx + cy < 7 and vs == 'top':
                    return hx('ffffff', 230)
                return glass
            return None
        if d == 0:
            if side == 'bottom' and t in (2, 6):
                return hx('dff6ff', 220)  # a gota pendurada
            return rim
        if d == 1 and side == 'bottom' and t in (2, 6):
            return hx('dff6ff', 220)
        if d == 6:
            return hx('2a5a6a', 200)
        if d == 1 and side in ('top', 'left'):
            return hx('ffffff', 230)
        if d in (2, 3, 4, 5):
            if (t * 5 + d * 3 + (0 if side in ('top', 'bottom') else 4)) % 13 == 0:
                return hx('ffffff', 240)  # o suor
            return glass if d != 5 else hx('8ac8dc', 170)
        return None

    paint(t, f)
    return t


# Lv 20 · Ficha Clandestina: a borda de fora é recortada em ondas (a serrilha da ficha de
# cassino), listras brancas e vermelhas
def ficha(Tex):
    t = Tex(S, S)
    red, dred, white = hx('c8261c'), hx('7a140e'), hx('f4ead2')
    ink = hx('1a0604')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            if disc(cx, cy, 3.5, 3.5, 3.6):
                if not disc(cx, cy, 3.5, 3.5, 2.7):
                    return ink
                return white if disc(cx, cy, 3.5, 3.5, 1.2) else red
            return None
        bump = 0 if t in (2, 3, 4, 5) else 1  # a serrilha
        if d < bump:
            return None
        if d == bump or d == 6:
            return ink
        stripe = t in (3, 4)
        if d == 5:
            return dred
        return white if stripe else shade([dred, red, hx('e8483a')], side, 1)

    paint(t, f)
    return t


# Lv 25 · Fumaça de Bar: sem tábua nenhuma; a fumaça em espiral, o contorno de fora ondulando e
# meio transparente
def fumaca(Tex):
    t = Tex(S, S)
    smoke = [hx('3a3a40', 200), hx('6a6a72', 170), hx('9a9aa2', 140), hx('cfcfd6', 120)]

    def wave(u):
        return 1 + round(1.2 * math.sin(u * 0.8) + 0.6 * math.sin(u * 1.9))

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        u = x + y * 1.7
        outer = max(0, wave(u))
        if corner:
            r = math.hypot(cx - 3, cy - 3)
            ang = math.atan2(cy - 3, cx - 3)
            sp = (r - ang * 0.9) % 2.4
            if r <= 3.4:
                return smoke[3] if sp < 0.9 else smoke[1]
            return None
        if d < outer:
            return None
        if d == 6:
            return smoke[0]
        k = (d + int(u / 3)) % 4
        return smoke[k]

    paint(t, f)
    return t


# Lv 30 · Chumbo & Correntes: elos de corrente vazados (dá para ver através) e um cadeado no canto
def chumbo(Tex):
    t = Tex(S, S)
    steel = [hx('2a2c32'), hx('4a4e58'), hx('7a808c'), hx('aab0bc'), hx('dde2ea')]
    ink = hx('0c0d10')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o cadeado: a alça em cima e o corpo
            if cy <= 2 and 1 <= cx <= 5:
                if cy == 0 and 2 <= cx <= 4:
                    return ink
                if cx in (1, 5) or (cy == 0):
                    return steel[3] if cx == 1 else steel[1]
                return None
            if 2 <= cy <= 6 and 0 <= cx <= 6:
                if cx in (0, 6) or cy == 6:
                    return ink
                if cx == 3 and cy in (3, 4):
                    return ink  # o buraco da chave
                return steel[3] if cy == 2 else steel[2]
            return None
        # elos: um de pé (aro em volta de um furo) e um de lado (barra fina), alternando
        horiz = t < 4
        if horiz:
            if d in (1, 5):
                return ink
            if d in (2, 4):
                return shade(steel, side, 2)
            if d == 3:
                return None if t in (1, 2) else shade(steel, side, 3)
        else:
            if d in (2, 4):
                return ink
            if d == 3:
                return shade(steel, side, 3)
        if d == 6:
            return hx('000000', 90)
        return None

    paint(t, f)
    return t


# Lv 35 · Ouro de Bicheiro: barroco: arabescos enormes nos cantos (saem para fora) e a beirada
# mais fina, com esmeraldas
def bicheiro(Tex):
    t = Tex(S, S)
    gold = [hx('5a3a08'), hx('9a6a14'), hx('d8a030'), hx('f0c860'), hx('fff0b0')]
    ink = hx('2a1802')
    art = [
        '.ooo...',
        'oGGGoo.',
        'oGLLGGo',
        'oGLeGGo',
        '.oGGGGo',
        '.oGGo..',
        '..oGo..',
    ]
    key = {'o': ink, 'G': gold[2], 'L': gold[4], 'e': hx('1ea050')}

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            ch = art[cy][cx]
            if ch in key:
                return key[ch]
            if 2 <= d <= 6:
                return ink if d in (2, 6) else gold[2]
            return None
        if d < 2:
            # um arabesco a cada beirada (no meio): a folha que sobe para fora
            if t in (3, 4) and d == 1:
                return gold[3]
            if t in (2, 5) and d == 1:
                return ink
            if t in (3, 4) and d == 0:
                return ink
            return None
        if d in (2, 6):
            return ink
        if d == 4 and t in (3, 4):
            return hx('2ad070') if t == 3 else hx('0e6a34')
        return shade(gold, side, 2 if d == 3 else 1)

    paint(t, f)
    return t


# Lv 40 · Neon da Madrugada: dois tubos soltos (rosa por fora, azul por dentro), cantos curvos,
# o brilho vazando em volta; o resto é vazio
def neon(Tex):
    t = Tex(S, S)
    pink, pink2 = hx('ff4fa8'), hx('ffd0ea')
    cyan, cyan2 = hx('2ad0ff'), hx('c8f4ff')

    def tube(r_c, dd, core, glow, light):
        # um tubo na profundidade dd: núcleo claro, a cor em volta, o halo transparente
        if dd == 0:
            return light
        if abs(dd) == 1:
            return core
        if abs(dd) == 2:
            return glow
        return None

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            r = math.hypot(6 - cx, 6 - cy)
            a = tube(0, round(r - 5), pink, hx('ff4fa8', 70), pink2) if r >= 3.5 else None
            b = tube(0, round(r - 2), cyan, hx('2ad0ff', 70), cyan2) if r < 4.5 else None
            return a or b
        a = tube(0, d - 1, pink, hx('ff4fa8', 70), pink2) if d <= 3 else None
        b = tube(0, d - 5, cyan, hx('2ad0ff', 70), cyan2) if d >= 3 else None
        if d == 3:
            return hx('a040c0', 60)
        return a or b

    paint(t, f)
    return t


# Lv 45 · Obsidiana Vulcânica: cristais pretos pontudos para fora (a silhueta serrilhada) e as
# rachaduras de lava
def obsidiana(Tex):
    t = Tex(S, S)
    rock = [hx('0a0810'), hx('1a1424'), hx('2c2238'), hx('4a3a5c')]
    lava = [hx('ff4a10'), hx('ffb030'), hx('fff0a0')]
    spike = [3, 2, 1, 0, 1, 2, 3, 2]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o cristal maior, em diagonal
            if cx + cy <= 1:
                return None
            if abs(cx - cy) <= 1 and cx + cy <= 4:
                return rock[3] if cx < cy else rock[2]
            if cx >= 2 and cy >= 2:
                if cx == cy:
                    return lava[0]
                return rock[1]
            if cx + cy >= 4:
                return rock[1]
            return None
        if d < spike[t]:
            return None
        if d == spike[t]:
            return rock[3] if t < 3 else rock[2]
        if d == 6:
            return rock[0]
        crack = (t + d) % 5 == 0 and d >= 3
        if crack:
            return lava[1] if d == 4 else lava[0]
        return rock[1] if (t + d) % 2 else rock[2]

    paint(t, f)
    return t


# Lv 50 · Coroa da Buxaria: veludo roxo com ouro; EM CIMA, as pontas da coroa com pedras; os
# cantos de baixo são lisos (a coroa tem lado certo)
def coroa(Tex):
    t = Tex(S, S)
    gold = [hx('7a4a08'), hx('c88a20'), hx('f0b64a'), hx('fff0b8')]
    vel = [hx('2a0c4a'), hx('4a1c80'), hx('6a2cb0')]
    ink = hx('1a0828')
    peak = [3, 2, 1, 0, 0, 1, 2, 3]
    gem = ['ff4060', '30c0ff', '40e070', 'ff4060']

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            if vs == 'top':
                # a ponta mais alta da coroa, com a bola de ouro
                if disc(cx, cy, 3, 1.5, 1.6):
                    return gold[3] if cx <= 3 and cy <= 1 else gold[2]
                if cy >= 3 and 1 <= cx:
                    if cy == 3 or cx == 1:
                        return gold[2]
                    return vel[1] if cy < 6 else ink
                return None
            if cx + cy <= 2:
                return None
            if cy <= 1 or cx <= 1:
                return gold[2] if cy == 1 or cx == 1 else ink
            return vel[1] if cy < 6 else ink
        if side == 'top':
            if d < peak[t]:
                return None
            if d == peak[t]:
                return gold[3]
            if d == 4:
                return hx(gem[(x // P) % 4]) if t in (3, 4) else gold[2]
            if d == 5:
                return gold[1]
            if d == 6:
                return ink
            return gold[2] if d < 4 else gold[1]
        if d < 2:
            return None
        if d == 2:
            return gold[2]
        if d == 6:
            return ink
        if d == 5:
            return gold[1]
        return vel[2] if side == 'left' else vel[1]

    paint(t, f)
    return t


# ------------------------------------------------------------------------------------------
# a vendinha (101 a 105)
# Tampinhas de Boteco: só as tampinhas, uma do lado da outra (a serrilha de cada uma é a
# silhueta), em cores diferentes
def tampinhas(Tex):
    t = Tex(S, S)
    caps = [('c8261c', 'ff8a70'), ('e0a020', 'fff0a0'), ('1e7a3c', '7ad89a'), ('2c5aa8', '90c0f8')]
    metal = hx('d8d0c0')

    def cap(u, v, k):
        r = math.hypot(u, v)
        base, light = caps[k % 4]
        if r > 3.6:
            return None
        if r > 2.7:
            return metal if (round(math.atan2(v, u) * 4) % 2 == 0) else hx('8a8070')
        if u < 0 and v < 0 and r > 1:
            return hx(light)
        return hx(base)

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            return cap(cx - 3, cy - 3, 1)
        k = (x // P) + (y // P) + (0 if side in ('top', 'bottom') else 2)
        return cap(t - 3.5, d - 3, k)

    paint(t, f)
    return t


# Azulejo Português: a borda de azulejos quadrados com o rejunte; quadrada mesmo (é azulejo)
def azulejo(Tex):
    t = Tex(S, S)
    blue, dark, white = hx('2a5ab8'), hx('16367a'), hx('f4f8ff')
    grout = hx('a8b4c8')

    def tile(u, v):
        # u, v de 0 a 6: a florzinha
        if u == 3 and v == 3:
            return hx('f0c020')
        if (u, v) in ((3, 1), (3, 5), (1, 3), (5, 3)):
            return blue
        if (u, v) in ((3, 2), (3, 4), (2, 3), (4, 3)):
            return dark
        if (u in (0, 6) and v in (0, 6)):
            return blue
        return white

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if d == 0:
            return dark
        if corner:
            if cx == 0 or cy == 0:
                return dark
            return tile(cx - 1 if cx < 7 else 5, cy - 1) if cx <= 6 and cy <= 6 else white
        if t == 7:
            return grout
        u = t
        v = d - 1
        if d == 6:
            return grout
        return tile(u, v) if u < 7 else white

    paint(t, f)
    return t


# Bandeirinhas de São João: o barbante e as bandeirinhas soltas, nada de moldura em volta
def saojoao(Tex):
    t = Tex(S, S)
    flags = ['d8261c', 'f0c020', '2c6ad8', '2a9a4a', 'e05ab0']
    string = hx('f4ecd8')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o prego onde o barbante está amarrado e o laço
            if disc(cx, cy, 2, 2, 1.5):
                return hx('8a5a2a') if not disc(cx, cy, 1.6, 1.6, 0.6) else hx('d8a060')
            if (cx == cy and cx >= 3) or (cx, cy) in ((4, 2), (2, 4)):
                return string
            return None
        if d == 1:
            return string
        k = (x // P) + (y // P) * 3 + (0 if side in ('top', 'bottom') else 1)
        if 2 <= d <= 6:
            half = (6 - d) * 0.55 + 0.4
            if abs(t - 3.5) <= half:
                c = hx(flags[k % len(flags)])
                if abs(t - 3.5) > half - 0.6:
                    return mix(c, hx('000000'), 0.35)
                return mix(c, hx('ffffff'), 0.3) if d == 2 else c
        return None

    paint(t, f)
    return t


# Confete de Carnaval: a faixa de lantejoulas roxa e, nos cantos de cima, os penachos de pena
def carnaval(Tex):
    t = Tex(S, S)
    sequin = [hx('7a2cc0'), hx('a04ae0'), hx('d090ff'), hx('ffffff')]
    plume = [hx('ff4060'), hx('f0c020'), hx('40d0ff')]
    ink = hx('1e0838')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner and vs == 'top':
            # três penas abrindo em leque para fora
            for i, (ang, col) in enumerate(((0.25, plume[0]), (0.78, plume[1]), (1.32, plume[2]))):
                u, v = 6 - cx, 6 - cy
                r = math.hypot(u, v)
                a = math.atan2(v, u)
                if abs(a - ang) < 0.28 and 2 <= r <= 7.5:
                    return mix(col, hx('ffffff'), 0.4) if abs(a - ang) < 0.08 else col
            if cx >= 4 and cy >= 4:
                return hx('f0c020')
            return None
        if corner:
            if cx < 2 or cy < 2:
                return None
            return ink if cx == 2 or cy == 2 or cx == 6 or cy == 6 else sequin[1]
        if d < 2:
            if d == 1 and (t + x + y) % 5 == 0:
                return plume[(x + y) % 3]  # o confete solto em volta
            return None
        if d in (2, 6):
            return ink
        k = (t + d * 2 + x // P) % 4
        return sequin[k]

    paint(t, f)
    return t


# Diamante do Bicheiro: a moldura octogonal (cantos chanfrados) toda em facetas
def diamante(Tex):
    t = Tex(S, S)
    ice = [hx('4a6a8a'), hx('8aa8c8'), hx('c8e0f4'), hx('eef8ff'), hx('ffffff')]
    ink = hx('1a2434')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            s = cx + cy
            if s < 4:
                return None
            if s == 4:
                return ink
            if s >= 10 and (cx == 6 or cy == 6):
                return ink if s >= 11 else ice[1]
            # a faceta do chanfro: tons em faixas diagonais
            return [ice[4], ice[3], ice[2], hx('9ad8ff'), ice[1], ice[2]][min(5, s - 5)]
        if d == 0 or d == 6:
            return ink
        k = abs(t - 3.5) + abs(d - 3)
        if k < 1.2:
            return ice[4]
        if k < 2.2:
            return hx('9ad8ff')
        if (t < 4) == (d < 3):
            return shade(ice, side, 2)
        return shade(ice, side, 1)

    paint(t, f)
    return t


# ------------------------------------------------------------------------------------------
# os desafios (201 a 203)
# Moldura de Osso: um osso em cada beirada (as juntas engordam para fora) e dois ossos cruzados
# em cada canto
def osso(Tex):
    t = Tex(S, S)
    bone = [hx('8a7e62'), hx('c8bc9c'), hx('ece2c8'), hx('fbf6e6')]
    ink = hx('2a2418')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o X dos ossos cruzados, com as bolinhas nas pontas
            on = abs(cx - cy) <= 0 or abs(cx + cy - 6) <= 0
            knob = disc(cx, cy, 1, 1, 1.1) or disc(cx, cy, 5, 1, 1.1) or disc(cx, cy, 1, 5, 1.1)
            if knob:
                return bone[3] if cx + cy < 4 else bone[2]
            if on:
                return bone[2]
            if abs(cx - cy) == 1 or abs(cx + cy - 6) == 1:
                return ink
            return None
        # o osso: a haste fina (d 3..5) e as juntas nas pontas (t 0..1 e 6..7), mais gordas
        joint = t in (0, 1, 6, 7)
        lo = 1 if joint else 2
        if d < lo:
            return None
        if d == lo or d == 6:
            return ink
        if joint and d == 2 and t in (0, 7):
            return ink  # o vão entre as duas bolinhas da junta
        if d == lo + 1:
            return bone[3] if LIT[side] > 0 else bone[2]
        return bone[1] if d == 5 else bone[2]

    paint(t, f)
    return t


# Moldura Bêbada: vidro verde de garrafa com a cachaça balançando dentro (a beirada de fora
# ondula, como se a moldura estivesse tonta) e a rolha no canto
def bebada(Tex):
    t = Tex(S, S)
    glass = [hx('0a3a1c'), hx('16582a'), hx('2a8a48'), hx('8ae0a0')]
    amber = [hx('a8620e'), hx('d88a1c'), hx('f0b440'), hx('fff0b8')]
    ink = hx('061a0c')
    wob = [1, 1, 0, 0, 1, 1, 2, 2]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # a rolha (cortiça) atravessada
            if disc(cx, cy, 3, 3, 3.3):
                if not disc(cx, cy, 3, 3, 2.4):
                    return hx('3a2208')
                return hx('c89a5a') if (cx * 3 + cy) % 4 else hx('8a5a2a')
            return None
        lo = wob[t]
        if d < lo:
            return None
        if d == lo or d == 6:
            return ink
        lvl = [3, 3, 4, 4, 4, 3, 3, 3][(t + (x // P)) % 8]
        if d >= lvl:
            if (t * 3 + d + x // P) % 9 == 0:
                return amber[3]  # a bolha
            return amber[1] if d < 5 else amber[0]
        if d == lo + 1 and t % 3 == 0:
            return glass[3]
        return glass[2] if d == lo + 1 else glass[1]

    paint(t, f)
    return t


# Moldura de Sangue: ferro preto fino e, por cima, o vermelho escorrendo de cima (as gotas
# penduradas por fora, embaixo) e um coração em cada canto
def sangue(Tex):
    t = Tex(S, S)
    iron = [hx('120606'), hx('241010'), hx('3a1c1c')]
    red, deep, shine = hx('c8101e'), hx('6a0810'), hx('ff7080')
    drip = [0, 3, 1, 0, 2, 0, 4, 1]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o coração
            hrt = disc(cx, cy, 2, 2.2, 1.6) or disc(cx, cy, 4.6, 2.2, 1.6) or (cy >= 3 and abs(cx - 3.3) <= 6 - cy)
            if hrt:
                if (cx, cy) in ((2, 2), (1, 2)):
                    return shine
                return red if cy < 5 else deep
            return None
        if side == 'bottom':
            # as gotas pingando para fora, embaixo
            if d < 2:
                return red if (t in (1, 6) and d == 1) or (t == 6 and d == 0) else None
        if d < 2:
            return None
        if d == 2:
            return red if side != 'bottom' else iron[0]
        if side == 'top' and drip[t] and d - 2 <= drip[t]:
            return deep if d - 2 == drip[t] else red
        if side in ('left', 'right') and t in (2, 3) and d == 3:
            return red
        if d == 6:
            return iron[0]
        return iron[2] if d == 3 else iron[1]

    paint(t, f)
    return t


# ------------------------------------------------------------------------------------------
# versão 3.4: mais cinco na vendinha (106 a 110)
# Mesa de Sinuca: o feltro verde com a borda de madeira por fora e as caçapas pretas nos cantos
def sinuca(Tex):
    t = Tex(S, S)
    wood = [hx('3a1a08'), hx('6a3416'), hx('8a4a22'), hx('b06a34')]
    felt = [hx('0e4a24'), hx('16642e'), hx('1e7a3a')]
    ink = hx('140802')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # a caçapa: o buraco preto com a boca de couro
            if disc(cx, cy, 3.6, 3.6, 3.2):
                if disc(cx, cy, 3.6, 3.6, 2.0):
                    return hx('050505')
                return hx('5a2e10')
            if cx + cy <= 3:
                return None
            return wood[2] if min(cx, cy) <= 2 else felt[1]
        if d == 0 or d == 6:
            return ink
        if d <= 2:
            if d == 1 and t in (3, 4):
                return hx('f4ead2')  # o diamante de marcação da tabela
            return shade(wood, side, 2 if d == 1 else 1)
        return felt[2] if d == 3 else felt[1] if d == 4 else felt[0]

    paint(t, f)
    return t


# Calçadão de Copacabana: as ondas de pedra portuguesa, preto e branco, o contorno de fora ondulando
def calcadao(Tex):
    t = Tex(S, S)
    black, white, ink = hx('1a1a1a'), hx('f4f0e6'), hx('050505')

    def wave(u):
        return 1.5 * math.sin(u * math.pi / 4)

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        u = t if not corner else (cx + cy)
        if corner:
            r = math.hypot(cx - 3, cy - 3)
            if r > 3.5:
                return None
            # o canto: um redemoinho de onda
            return black if (r + math.atan2(cy - 3, cx - 3) * 0.8) % 2.4 < 1.2 else white
        edge = 0 if t in (6, 7, 0) else 1
        if d < edge:
            return None
        if d == 6:
            return ink
        mid = 3 + wave(t + (x + y) // P * 0)
        return black if d < mid else white

    paint(t, f)
    return t


# Xilogravura de Cordel: preto no papel cru, os talhos de goiva e um sol de cordel em cada canto
def cordel(Tex):
    t = Tex(S, S)
    paper, ink = hx('efe2c0'), hx('141008')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o sol: o miolo e os raios
            r = math.hypot(cx - 3, cy - 3)
            if r <= 1.6:
                return ink
            if r <= 3.6:
                a = math.atan2(cy - 3, cx - 3)
                return ink if round(a / (math.pi / 4)) % 2 == 0 and r > 2.2 else paper
            return None
        if d == 0 or d == 6:
            return ink
        if d == 1 or d == 5:
            return paper
        # os talhos: triângulos alternados (dente de serra) entre os dois filetes
        k = t % 4
        if side in ('top', 'left'):
            return ink if d - 2 <= k % 3 and k != 3 else paper
        return ink if 4 - d <= k % 3 and k != 3 else paper

    paint(t, f)
    return t


# Pisca-Pisca de Natal: o fio verde em volta e as lampadinhas coloridas penduradas para fora
def piscapisca(Tex):
    t = Tex(S, S)
    wire = hx('1e5a28')
    bulbs = ['ff3040', 'f0c020', '30d060', '40a0ff', 'ff60d0']

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o laço de fita vermelha
            if (cx, cy) in ((2, 2), (3, 3), (4, 4), (2, 4), (4, 2), (3, 2), (2, 3)):
                return hx('d81c2c') if (cx + cy) % 2 == 0 else hx('ff6070')
            if 4 <= d <= 4:
                return wire
            return None
        if d == 4:
            return wire
        if t in (2, 3, 4, 5) and d in (1, 2, 3):
            k = (x // P) * 2 + (y // P) + (0 if side in ('top', 'bottom') else 1) + (0 if t < 4 else 1)
            if t in (3, 4) or d == 2:
                if d == 3:
                    return hx('6a6a5a')  # o soquete
                c = hx(bulbs[k % len(bulbs)])
                return mix(c, hx('ffffff'), 0.5) if d == 1 and t == 3 else c
        return None

    paint(t, f)
    return t


# Vitral de Capela: chumbo preto separando os vidros coloridos, arco nos cantos
def vitral(Tex):
    t = Tex(S, S)
    lead = hx('101014')
    glass = ['d82a3a', '2a5ad8', 'f0c020', '2aa04a', '8a3ad8', 'f07a20']

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            r = math.hypot(6.5 - cx, 6.5 - cy)
            if r > 6.6:
                return None
            if r > 5.8 or abs(r - 3.2) < 0.5:
                return lead
            if r < 3.2:
                return mix(hx(glass[4]), hx('ffffff'), 0.25)
            return hx(glass[2]) if cx > cy else hx(glass[0])
        if d in (0, 6, 3) or t == 7:
            return lead
        k = ((x // P) + (y // P) * 2 + (1 if d > 3 else 0) + (0 if side in ('top', 'bottom') else 3)) % len(glass)
        c = hx(glass[k])
        if d in (1, 4) and t in (1, 2):
            return mix(c, hx('ffffff'), 0.45)
        return c

    paint(t, f)
    return t


# versão 4.0: as molduras dos desafios novos (204 e 205)
# Moldura do Leilão: ouro grosso com as notas de dinheiro presas e o martelo de leilão nos cantos
def leilao(Tex):
    t = Tex(S, S)
    gold = [hx('6a4208'), hx('a87418'), hx('e0a830'), hx('f8d870'), hx('fff4c0')]
    note = [hx('2a6a3a'), hx('4a9a5a'), hx('8ad89a')]
    ink = hx('2a1a04')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # o martelo: a cabeça (um barril deitado) e o cabo na diagonal
            if 1 <= cy <= 3 and 0 <= cx <= 4:
                return ink if cy in (1, 3) and cx in (0, 4) else gold[3] if cy == 1 else gold[2] if cy == 2 else gold[1]
            if cx == cy and cx >= 3:
                return hx('8a4a1a')
            if (cx, cy) in ((4, 3), (3, 4)):
                return hx('5a2a0a')
            if d >= 5:
                return ink if d == 6 else gold[2]
            return None
        if d == 0 or d == 6:
            return ink
        # a cada beirada, uma nota de dinheiro presa por cima do ouro (no meio do período)
        if t in (2, 3, 4, 5) and 1 <= d <= 4:
            if d in (1, 4):
                return note[0]
            return note[2] if (t == 3 and d == 2) else note[1]
        return shade(gold, side, 3 if d == 1 else 2 if d == 2 else 1)

    paint(t, f)
    return t


# Moldura da Lua: o céu da madrugada (azul-noite com as estrelinhas) e a lua minguante nos cantos
def luar(Tex):
    t = Tex(S, S)
    night = [hx('0a1030'), hx('141c48'), hx('22306a')]
    silver = hx('c8d4f0')
    ink = hx('04060e')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # a lua: o círculo claro menos o círculo deslocado (a fatia)
            moon = disc(cx, cy, 3, 3, 3.1) and not disc(cx, cy, 4.4, 2.2, 2.6)
            if moon:
                return hx('fff6d0') if cx + cy < 5 else hx('e8dca8')
            if d <= 1:
                return ink if d == 0 else silver
            return night[1]
        if d == 0 or d == 6:
            return ink
        if d == 1 or d == 5:
            return silver if d == 1 else hx('7a88b8')
        # as estrelinhas (umas maiores)
        k = (t * 3 + d * 5 + x // P + y // P) % 13
        if k == 0:
            return hx('ffffff')
        if k == 6:
            return hx('a8b8f0')
        return night[2] if d == 2 else night[1] if d == 3 else night[0]

    paint(t, f)
    return t


# ------------------------------------------------------------------------------------------
# versão 4.1: a Moldura do Criador (só pelo painel dev). Ouro maciço em três faixas, a beirada de
# fora recortada em labaredas de ouro (a silhueta), um rubi lapidado no meio de cada lado e uma
# roseta de ouro com rubi grande em cada canto. As faíscas e a coroa são o efeito (CSS); a coroa
# sai de criador_parts().
GOLD = ['5a3204', '8a5a0c', 'c88a20', 'f0b64a', 'ffe08a', 'fffbe0']


def criador(Tex):
    t = Tex(S, S)
    g = [hx(c) for c in GOLD]
    ruby = [hx('5a0410'), hx('a0101e'), hx('e8303a'), hx('ff9aa0')]
    ink = hx('2a1402')
    # as labaredas da beirada de fora (altura da ponta em cada t)
    lick = [0, 2, 1, 0, 1, 2, 0, 1]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            # a roseta: o anel de ouro e o rubi grande no meio
            r2 = (cx - 3) ** 2 + (cy - 3) ** 2
            if r2 <= 2.3:
                if (cx, cy) == (2, 2):
                    return ruby[3]
                return ruby[2] if cx + cy <= 6 else ruby[1]
            if r2 <= 5.2:
                return ruby[0] if r2 > 4.2 and cx + cy > 6 else g[1]
            if r2 <= 10.5:
                # as pétalas da roseta (dentes)
                k = int((math.atan2(cy - 3, cx - 3) + math.pi) / (math.pi / 4))
                return (g[4] if cx + cy < 6 else g[3]) if k % 2 == 0 else g[2]
            if d >= 5:
                return ink if d == 6 else g[2]
            return None
        if d < 2 - lick[t]:
            return None
        # a ponta da labareda de ouro e a borda de dentro
        if d < 2:
            return g[5] if d == 2 - lick[t] else g[4]
        if d == 6:
            return ink
        # o rubi no meio do lado (a cada 8, no t 3 e 4)
        if t in (3, 4) and 3 <= d <= 4:
            return ruby[3] if (t == 3 and d == 3) else ruby[2] if d == 3 else ruby[1]
        if t in (2, 5) and 3 <= d <= 4:
            return g[0]
        if d == 2:
            return shade(g, side, 4)
        if d == 5:
            return shade(g, side, 1)
        # o friso gravado no meio
        return shade(g, side, 3 if (t + d) % 4 else 2)

    paint(t, f)
    return t


def criador_parts(Tex):
    """a coroa (17×10) que flutua em cima da moldura."""
    g = [hx(c) for c in GOLD]
    ruby, sap, em = hx('e8303a'), hx('3a9aff'), hx('40e070')
    ink = hx('2a1402')
    # a coroa: três pontas (a do meio mais alta, com a bola), o aro com as pedras
    crows = [
        '........o........',
        '.o.....oHo.....o.',
        'oHo....yHy....oHo',
        'yHy...yHHHy...yHy',
        'yHHy.yHHrHHy.yHHy',
        'yHHHyHHHHHHHyHHHy',
        'oooooooooooooooo.',
        'yHmsmmHmrmHmmemHy',
        'ymmsmmmmrmmmmemmy',
        'ddddddddddddddddd',
    ]
    crows[6] = 'ooooooooooooooooo'
    cpal = {'o': g[5], 'H': g[4], 'y': g[3], 'm': g[2], 'd': g[1], 'r': ruby, 's': sap, 'e': em}
    crown = Tex(17, len(crows))
    for y, row in enumerate(crows):
        for x, ch in enumerate(row):
            if ch in cpal:
                crown.set(x, y, cpal[ch])
    crown.set(8, 4, hx('ffffff'))

    return {'crown': crown}


# ------------------------------------------------------------------------------------------
# versão 4.1: as cinco molduras LENDÁRIAS (os baús da loja), no nível da do criador: cada uma
# com a sua silhueta e as peças vivas do efeito (CSS), de legend_parts().
# 311 · Fênix: penas de fogo em escamas (do ouro ao carmim), as labaredas saindo da beirada de
# fora e uma pedra de fogo em cada canto
def fenix(Tex):
    t = Tex(S, S)
    fire = [hx('3a0004'), hx('7a0a0a'), hx('c0200e'), hx('f05a14'), hx('ff9a2a'), hx('ffd25a'), hx('fff4c0')]
    ink = hx('1a0200')
    lick = [1, 0, 2, 1, 0, 1, 2, 0]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            r2 = (cx - 3) ** 2 + (cy - 3) ** 2
            if r2 <= 2.5:
                return fire[6] if (cx, cy) == (2, 2) else fire[5] if cx + cy <= 6 else fire[4]
            if r2 <= 6:
                return fire[1]
            if r2 <= 11:
                k = int((math.atan2(cy - 3, cx - 3) + math.pi) / (math.pi / 3))
                return fire[3] if k % 2 else fire[4]
            if d >= 5:
                return ink if d == 6 else fire[2]
            return None
        if d < 2 - lick[t]:
            return None
        if d < 2:
            return fire[6] if d == 2 - lick[t] else fire[5]
        if d == 6:
            return ink
        # as penas: escamas em meia-lua, cada uma clara em cima e escura embaixo
        k = (t + (d % 2) * 4) % 8
        if d == 2:
            return fire[5]
        tone = 4 if k < 3 else 3 if k < 6 else 2
        if d == 5:
            tone -= 1
        return shade(fire, side, tone)

    paint(t, f)
    return t


# 312 · Galáxia: o céu de anil com a Via Láctea passando (o rosa e o ciano), as estrelas e um
# planetinha com anel em cada canto
def galaxia(Tex):
    t = Tex(S, S)
    sky = [hx('05031a'), hx('120b34'), hx('1e1452'), hx('2e1f7a')]
    neb = [hx('ff5ad2'), hx('5ad2ff'), hx('a07aff')]
    star = hx('ffffff')
    ink = hx('8a9aff')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            if disc(cx, cy, 3.4, 3.4, 2.1):
                return hx('ffb04a') if cx + cy <= 6 else hx('c0601a')
            if abs((cx - 3.4) * 0.5 + (cy - 3.4) * -0.5) < 0.6 and 1 <= cx <= 6 and 1 <= cy <= 6:
                return hx('f0e0ff')
            if d >= 5:
                return sky[1] if d == 5 else ink
            if d >= 1:
                return sky[1]
            return None
        if d == 0:
            return None
        if d == 1 or d == 6:
            return ink
        v = math.sin(x * 0.55 + y * 0.35) + math.sin(x * 0.2 - y * 0.5)
        if (x * 7 + y * 13) % 23 == 0:
            return star
        if v > 1.2:
            return neb[0] if (x + y) % 2 else neb[2]
        if v < -1.3:
            return neb[1]
        return sky[2] if d in (2, 5) else sky[3] if d == 3 else sky[1]

    paint(t, f)
    return t


# 313 · Tempestade: a nuvem de chumbo em gomos (a silhueta de fora fofa), as rachaduras de raio
# azul cortando e um parafuso de aço em cada canto
def raio(Tex):
    t = Tex(S, S)
    cloud = [hx('1a2232'), hx('2e384c'), hx('4e5c74'), hx('6a7a92'), hx('9aaac4')]
    bolt = [hx('5ad8ff'), hx('e8f8ff')]
    ink = hx('06101a')
    puff = [0, 1, 1, 0, 1, 2, 2, 1]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            if disc(cx, cy, 3, 3, 1.6):
                return cloud[4] if (cx, cy) == (2, 2) else cloud[2]
            if disc(cx, cy, 3, 3, 2.6):
                return cloud[1]
            if cx + cy < 3:
                return None
            if d >= 5:
                return ink if d == 6 else cloud[1]
            return cloud[3] if cx < cy else cloud[2]
        if d < puff[t]:
            return None
        if d == 6:
            return ink
        # o raio: um zigue-zague que corre pela faixa do meio
        zz = 3 + (1 if t in (1, 2, 5) else 0) - (1 if t in (3, 7) else 0)
        if d == zz and t in (0, 1, 2, 3, 5):
            return bolt[1] if t == 1 else bolt[0]
        if d == puff[t]:
            return cloud[4]
        return shade(cloud, side, 3 if d <= 3 else 2 if d == 4 else 1)

    paint(t, f)
    return t


# 314 · Carnaval: o veludo roxo coberto de lantejoula (cada uma de uma cor), a franja de ouro
# por fora e uma rosácea de pluma em cada canto
def carnaval(Tex):
    t = Tex(S, S)
    vel = [hx('2a0a4a'), hx('4a1a80'), hx('6a2ab0'), hx('8a4ad8')]
    gold = [hx('a85a08'), hx('ffd04a'), hx('fffbe0')]
    seq = [hx('ff3caa'), hx('ffd228'), hx('3cdcff'), hx('78ff78'), hx('ff8228')]
    ink = hx('1a0428')

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            r = math.hypot(cx - 3, cy - 3)
            if r <= 1.3:
                return gold[2]
            if r <= 3.2:
                k = int((math.atan2(cy - 3, cx - 3) + math.pi) / (math.pi / 4))
                return seq[k % 5]
            if d >= 5:
                return ink if d == 6 else vel[1]
            if d >= 1:
                return gold[1] if (cx + cy) % 2 else gold[0]
            return None
        if d == 0:
            return gold[1] if t % 2 == 0 else None
        if d == 1:
            return gold[1]
        if d == 6:
            return ink
        if (t + d) % 2 == 0 and 2 <= d <= 4:
            return seq[(x // 2 + y // 2) % 5]
        return shade(vel, side, 2 if d < 5 else 1)

    paint(t, f)
    return t


# 315 · Abismo: escamas de breu com o veneno verde aceso nas juntas, os dentes para fora e um
# olho verde em cada canto
def abismo(Tex):
    t = Tex(S, S)
    dark = [hx('000302'), hx('061210'), hx('0e221e'), hx('16302a'), hx('2a5048')]
    tox = [hx('0a6a2a'), hx('2aff7a'), hx('d8ffe0')]
    ink = hx('000000')
    teeth = [0, 1, 2, 1, 0, 1, 2, 1]

    def f(x, y, d, side, t, corner, cx, cy, vs, hs):
        if corner:
            if disc(cx, cy, 3, 3, 1.1):
                return ink
            if disc(cx, cy, 3, 3, 2.2):
                return tox[1] if (cx, cy) != (4, 4) else tox[2]
            if disc(cx, cy, 3, 3, 3.1):
                return tox[0]
            if d >= 5:
                return ink if d == 6 else dark[2]
            return dark[1] if cx + cy > 2 else None
        if d < 2 - teeth[t] // 2 and not (t in (2, 6) and d >= 0):
            return None
        if d < 2:
            return hx('d8e8d0') if t in (2, 6) else None if d == 0 else dark[3]
        if d == 6:
            return ink
        # as escamas: a junta acesa de veneno a cada 4
        if (t % 4 == 0 and d in (3, 4)) or (d == 4 and t % 4 == 2):
            return tox[1] if d == 3 else tox[0]
        return shade(dark, side, 3 if d == 2 else 2 if d < 5 else 1)

    paint(t, f)
    return t


def legend_parts(Tex):
    """As peças vivas das lendárias: as asas da Fênix, o planeta, a nuvem com o raio, a máscara de
    carnaval e o olho do abismo (aberto e fechado)."""
    def grid(rows, pal):
        tx = Tex(len(rows[0]), len(rows))
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in pal:
                    tx.set(x, y, pal[ch])
        return tx

    fire = {'w': hx('fff4c0'), 'y': hx('ffd25a'), 'o': hx('ff9a2a'), 'r': hx('f05a14'), 'R': hx('c0200e'), 'd': hx('7a0a0a')}
    wing = grid([
        '..........yw',
        '........yyoy',
        '......yyoor.',
        '....yyoorrR.',
        '..yyoorrRR..',
        '.yoorrRRd...',
        'yoorrRRd....',
        'oorrRRd.....',
        '.orRRd......',
        '..rRd.......',
        '...Rd.......',
        '....d.......',
    ], fire)
    planet = grid([
        '...........ww',
        '.....oooo..w.',
        '...ooyyyoo.w.',
        '..oyywyyyorw.',
        '.oyyyyyyyRw..',
        '.oyyyyyyRw...',
        'wwoyyyyRwo...',
        '.wRoyyRwRo...',
        '..wRRRwRR....',
        '.w..RRRR.....',
        'w............',
    ], {'w': hx('f0e0ff'), 'o': hx('ffb04a'), 'y': hx('ffd890'), 'R': hx('c0601a'), 'r': hx('e08a3a')})
    cloud = grid([
        '.....ggg..........',
        '...gglllgg.ggg....',
        '..glllllllglllg...',
        '.gllllllllllllllg.',
        'gllllllllllllllllg',
        'gmmmmmmmmmmmmmmmmg',
        '.gmmmmmmmmmmmmmmg.',
        '..ddddddddddddd...',
        '.......bb.........',
        '......bb..........',
        '.....bbbbb........',
        '.......bb.........',
        '......bb..........',
        '.....b............',
    ], {'g': hx('2e384c'), 'l': hx('9aaac4'), 'm': hx('6a7a92'), 'd': hx('3e4a60'), 'b': hx('e8f8ff')})
    mask = grid([
        '..p.............p...',
        '.ppp...........ppp..',
        '.pyp...........pyp..',
        '..pyy.........yyp...',
        '...ygggggggggggy....',
        '..gggkkggggkkgggg...',
        '.ggskkkksggskkkksgg.',
        '.ggskkkksggskkkksgg.',
        '..gggkkggyggkkgggg..',
        '...gggggg..gggggg...',
        '.....ggg....ggg.....',
    ], {'p': hx('ff3caa'), 'y': hx('ffd228'), 'g': hx('ffd04a'), 'k': hx('1a0428'), 's': hx('3cdcff')})
    eye_rows = [
        '....ggggggg....',
        '..ggGGGGGGGgg..',
        '.gGGwwkkkwwGGg.',
        'gGGwwkkKkkwwGGg',
        '.gGGwwkkkwwGGg.',
        '..ggGGGGGGGgg..',
        '....ggggggg....',
    ]
    eye_pal = {'g': hx('0a6a2a'), 'G': hx('2aff7a'), 'w': hx('d8ffe0'), 'k': hx('000000'), 'K': hx('ff3a3a')}
    eye = grid(eye_rows, eye_pal)
    shut = grid(['...............', '...............', '..ggggggggggg..', 'gGGGGGGGGGGGGGg', '..ggggggggggg..', '...............', '...............'], eye_pal)
    # o olho numa tira de dois quadros (aberto | fechado), para o CSS piscar com steps
    eyes = Tex(eye.w * 2, eye.h)
    eyes.im.alpha_composite(eye.im, (0, 0))
    eyes.im.alpha_composite(shut.im, (eye.w, 0))
    chests = {}
    for theme in CHEST_THEMES:
        c, o = fenix_chest(Tex, theme)
        chests[f'chest_{theme}'] = c
        chests[f'chestOpen_{theme}'] = o
    chest, chest_open = chests['chest_fenix'], chests['chestOpen_fenix']
    wing_l = Tex(wing.w, wing.h)
    wing_l.im.paste(wing.im.transpose(0), (0, 0))
    return {'wing': wing, 'wingL': wing_l, 'planet': planet, 'cloud': cloud, 'mask': mask, 'eye': eyes, 'chest': chest, 'chestOpen': chest_open, **chests}


# versão 4.1: os cinco baús (a madeira, as cintas e o emblema da tampa de cada tema)
CHEST_THEMES = {
    'fenix': {'wood': ['3a0408', '6a0a10', '9a1418', 'c02a20', 'e04a2a'], 'gold': ['5a3204', 'a86a10', 'e8a830', 'ffd86a', 'fff4c0'], 'gem': 'ff3a4a',
              'emb': ['....g....', '...ggg...', 'g..gwg..g', 'gg.ggg.gg', '.ggggggg.', '..ggggg..', '...g.g...']},
    'galaxia': {'wood': ['0a0620', '170f42', '1e1452', '2e1f7a', '4a3ab0'], 'gold': ['3a3a6a', '7a8ac8', 'b8c4ff', 'e0e8ff', 'ffffff'], 'gem': 'ff5ad2',
                'emb': ['....g....', '....g....', '..ggggg..', 'gggwgwggg', '..ggggg..', '.gg...gg.', 'g.......g']},
    'raio': {'wood': ['1a2232', '2e384c', '4e5c74', '6a7a92', '8a9ab4'], 'gold': ['1a5a8a', '2a8ac8', '5ad8ff', 'a8ecff', 'e8f8ff'], 'gem': 'ffffff',
             'emb': ['.....gg..', '....gg...', '...gg....', '..ggggg..', '....gg...', '...gg....', '..g......']},
    'carnaval': {'wood': ['2a0a4a', '4a1a80', '6a2ab0', '8a4ad8', 'b07af0'], 'gold': ['a85a08', 'd89a20', 'ffd04a', 'ffe88a', 'fffbe0'], 'gem': '3cdcff',
                 'emb': ['g.......g', 'gg.....gg', '.ggggggg.', 'gg.ggg.gg', 'gwgg.ggwg', '.ggg.ggg.', '..g...g..']},
    'abismo': {'wood': ['000302', '061210', '0e221e', '16302a', '2a5048'], 'gold': ['0a6a2a', '1ab060', '2aff7a', 'a8ffc0', 'd8ffe0'], 'gem': 'ff3a3a',
               'emb': ['...ggg...', '.ggggggg.', 'gggwwwggg', 'ggwwkwwgg', 'gggwwwggg', '.ggggggg.', '...ggg...']},
}


def fenix_chest(Tex, theme='fenix'):
    """O Baú da Fênix (40×34): madeira vermelha laqueada, as cintas e as quinas de ouro, a fênix
    gravada na tampa e o cadeado de rubi. Fechado e aberto (a tampa para trás, a luz saindo)."""
    W, H = 40, 34
    th = CHEST_THEMES[theme]
    wood = [hx(c) for c in th['wood']]
    gold = [hx(c) for c in th['gold']]
    gem = hx(th['gem'])
    ink = hx('0a0204')

    def body(t, y0):
        # a caixa: de y0 até o pé, com as tábuas, as cintas de ouro e as quinas
        for y in range(y0, H):
            for x in range(2, W - 2):
                edge = x in (2, W - 3) or y == H - 1
                if edge:
                    t.set(x, y, ink)
                    continue
                k = 3 if x < 8 else 2 if x < W - 8 else 1
                if (y - y0) % 6 == 0:
                    k -= 1
                c = wood[max(0, k)]
                if x in (9, 10, W - 11, W - 10):
                    c = gold[3] if x in (9, W - 11) else gold[1]
                if x < 6 or x > W - 7:
                    c = gold[2] if (x + y) % 5 else gold[4]
                    if x in (3, W - 4):
                        c = gold[1]
                t.set(x, y, c)
        for x in range(2, W - 2):
            t.set(x, y0, ink)
            t.set(x, y0 + 1, gold[3] if 3 <= x <= W - 4 else ink)

    def lock(t, y):
        cx = W // 2
        for dy in range(6):
            for dx in range(-3, 4):
                c = gold[2] if abs(dx) < 3 else gold[1]
                if dy in (2, 3) and abs(dx) <= 1:
                    c = gem if (dx, dy) != (0, 2) else hx('ffffff')
                t.set(cx + dx, y + dy, c)
        t.set(cx - 3, y, ink)
        t.set(cx + 3, y, ink)

    def lid(t, top, h):
        # a tampa arredondada com a fênix gravada (as asas abertas em ouro)
        for y in range(top, top + h):
            for x in range(1, W - 1):
                rr = ((x - (W - 1) / 2) / ((W - 2) / 2)) ** 2 + ((top + h - 1 - y) / (h + 2)) ** 2
                if rr > 1:
                    continue
                edge = rr > 0.9
                k = 4 if y < top + 3 else 3 if y < top + h // 2 else 2
                c = ink if edge else wood[k]
                if not edge and (x in (9, 10, W - 11, W - 10)):
                    c = gold[3] if x in (9, W - 11) else gold[1]
                t.set(x, y, c)
        # a fênix: o corpo e as asas
        cx = W // 2
        for j, row in enumerate(th['emb']):
            for i, ch in enumerate(row):
                if ch != '.':
                    t.set(cx - 4 + i, top + 2 + j, ink if ch == 'k' else gold[4] if ch == 'w' else gold[3] if j < 3 else gold[2])

    closed = Tex(W, H)
    lid(closed, 6, 12)
    body(closed, 17)
    lock(closed, 15)
    opened = Tex(W, H)
    # a luz saindo do baú aberto
    for y in range(0, 22):
        for x in range(4, W - 4):
            spread = (22 - y) / 22
            if abs(x - (W - 1) / 2) < 6 + spread * 12 and (x + y) % 2 == 0:
                opened.set(x, y, (255, 230, 150, int(40 + 120 * (y / 22))))
    lid(opened, 0, 9)
    body(opened, 17)
    for x in range(4, W - 4):
        opened.set(x, 18, hx('fff4c0'))
        opened.set(x, 19, hx('ffd86a'))
    return closed, opened


LEGEND_FRAMES = [(311, fenix), (312, galaxia), (313, raio), (314, carnaval), (315, abismo)]


FRAMES = [(5, madeira), (10, latao), (15, copo), (20, ficha), (25, fumaca), (30, chumbo), (35, bicheiro), (40, neon), (45, obsidiana), (50, coroa)]
SHOP_FRAMES = [(101, tampinhas), (102, azulejo), (103, saojoao), (104, carnaval), (105, diamante), (106, sinuca), (107, calcadao), (108, cordel), (109, piscapisca), (110, vitral)]
CHALLENGE_FRAMES = [(201, osso), (202, bebada), (203, sangue), (204, leilao), (205, luar)]
CREATOR_FRAMES = [(301, criador)]
