import { describe, expect, it } from 'vitest';
import { KEY_TONES, MENU_PX, MENU_VARS } from '../art/menuVolume.js';
import { hasNovoBack, loadNovoBack } from '../art/novoBacks.js';

/** O cabeçalho de um PNG em data URL (largura, altura) e os nomes dos pedaços dele. */
function pngInfo(url) {
  const PREFIX = 'data:image/png;base64,';
  expect(url.startsWith(PREFIX)).toBe(true);
  const bin = atob(url.slice(PREFIX.length));
  const u32 = (i) => ((bin.charCodeAt(i) << 24) | (bin.charCodeAt(i + 1) << 16) | (bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3)) >>> 0;
  expect(bin.slice(12, 16)).toBe('IHDR');
  const chunks = [];
  for (let i = 8; i + 8 <= bin.length; i += 12 + u32(i)) chunks.push(bin.slice(i + 4, i + 8));
  return { w: u32(16), h: u32(20), chunks };
}

describe('Versão 2.50: as peças dos menus em volume (art/menuVolume.js)', () => {
  it('o CSS só pede peças que existem, e o PNG tem o tamanho anunciado', () => {
    for (const name of MENU_VARS) {
      expect(MENU_PX[name], name).toBeTruthy();
      const png = pngInfo(MENU_PX[name].url);
      expect([png.w, png.h], name).toEqual([MENU_PX[name].w, MENU_PX[name].h]);
    }
  });

  it('as tábuas dos botões têm as medidas das pintadas (48 × 26, fatias de 8)', () => {
    for (const kind of ['pinho', 'play', 'blood', 'brass', 'off']) expect([MENU_PX[`plank-${kind}`].w, MENU_PX[`plank-${kind}`].h]).toEqual([48, 26]);
  });

  it('as 9 fatias cabem (a lousa de 24, o livro de 20, as folhas de 16)', () => {
    for (const [name, slice] of [
      ['lousa', 24],
      ['book', 20],
      ['page-l', 16],
      ['page-r', 16],
      ['tab', 10],
      ['poster', 20],
    ])
      expect(Math.min(MENU_PX[name].w, MENU_PX[name].h), name).toBeGreaterThan(slice * 2);
  });

  it('cada tom da tecla de dominó tem o corpo e os pontos de 6 e de 8', () => {
    for (const tone of KEY_TONES) {
      expect(MENU_PX[`key-${tone}`], tone).toBeTruthy();
      for (const s of [6, 8]) expect([MENU_PX[`pip-${tone}-${s}`].w, MENU_PX[`pip-${tone}-${s}`].h]).toEqual([s + 4, s + 4]);
    }
    expect(MENU_PX.pin).toBeTruthy();
  });
});

describe('Versão 2.50: os cenários das telas deitadas e as maletas (art/novoBacks.js)', () => {
  it('o balcão, o beco, a calçada, o fim da run e o saguão têm o palco com a sobra (1096 × 626)', async () => {
    for (const name of ['counter', 'alley', 'street', 'end', 'room']) {
      expect(hasNovoBack(name), name).toBe(true);
      const url = await loadNovoBack(name);
      const png = pngInfo(url);
      expect([png.w, png.h], name).toEqual([1096, 626]);
      expect(png.chunks.includes('tRNS'), name).toBe(false);
      expect(url.length, name).toBeLessThan(220 * 1024);
    }
  });

  it('o balcãozinho do fim da run vem numa faixa vazada (por cima do busto)', async () => {
    const png = pngInfo(await loadNovoBack('endFront'));
    expect(png.w).toBe(1096);
    expect(png.h).toBe(626 - (246 + 88));
    expect(png.chunks.includes('tRNS')).toBe(true);
  });

  it('as cinco maletas (fechada, bandeja e tampa), as correntes, o cadeado e as fichas', async () => {
    const cases = await loadNovoBack('cases');
    for (const id of ['classica', 'bicheiro', 'borracharia', 'trapaceiro', 'seca']) {
      for (const name of [`case-${id}`, `tray-${id}`]) expect([cases[name].w, cases[name].h], name).toEqual([128, 128]);
      expect([cases[`lid-${id}`].w, cases[`lid-${id}`].h]).toEqual([128, 52]);
    }
    for (const name of ['chains', 'lock', 'lock-open']) expect(cases[name], name).toBeTruthy();
    for (const mode of ['normal', 'hard', 'inferno'])
      for (const st of ['', '-on', '-locked']) expect([cases[`token-${mode}${st}`].w, cases[`token-${mode}${st}`].h]).toEqual([26, 30]);
  });
});
