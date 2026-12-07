import { describe, expect, it } from 'vitest';
import { CHAR_CODE_MAX, DEFAULT_CHAR, OPT, PALETTES, applyPatch, charKeyOf, decodeChar, encodeChar, isCharCode, isCharKey, randomChar, sanitizeChar, specOf } from '../../character/charModel.js';
import { CAST_PRESETS } from '../../character/castPresets.js';
import { CATS, CROP, CROP_VIEW, PER_PAGE } from '../../character/creatorParts.js';
import { FH, FW, GESTURE_BASE, GESTURE_N, SH, SW } from '../../character/charConst.js';
import { GESTURE_FACE, GESTURE_N as TOOL_GESTURE_N } from '../../../tools/volume/gestures.mjs';
import { PORTRAITS } from '../../components/art/portraitSpecs.js';
import { DEFAULT_ONLINE_PROFILE, profilePayload, sanitizeOnlineProfile, sanitizePeerProfile } from '../playerProgression.js';
import { createTable } from '../../table/tableEngine.js';

/** O sorteio fixo dos testes (mulberry32). */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Versão 4.0: o personagem do criador (o código)', () => {
  it('o padrão e os sorteados vão e voltam pelo código sem perder nada', () => {
    const code = encodeChar(DEFAULT_CHAR);
    expect(code.startsWith('c1')).toBe(true);
    expect(code.length).toBeLessThanOrEqual(CHAR_CODE_MAX);
    expect(decodeChar(code)).toEqual(sanitizeChar(DEFAULT_CHAR));
    const rand = seeded(400);
    for (let i = 0; i < 60; i += 1) {
      const st = randomChar(rand);
      const c = encodeChar(st);
      expect(c.length, c).toBeLessThanOrEqual(CHAR_CODE_MAX);
      expect(isCharCode(c)).toBe(true);
      expect(encodeChar(decodeChar(c))).toBe(c);
    }
  });

  it('código estragado, de outro formato ou comprido demais não passa', () => {
    const code = encodeChar(DEFAULT_CHAR);
    for (const bad of [null, undefined, 42, '', 'c2' + code.slice(2), 'x' + code, code.slice(0, -3), `${code}00`, code.replace(/[0-9a-f]/, 'Z'), 'c1'.padEnd(CHAR_CODE_MAX + 5, '0')]) {
      expect(isCharCode(bad), String(bad).slice(0, 20)).toBe(false);
    }
  });

  it('a chave no elenco é curta, fixa e diferente para personagens diferentes', () => {
    const a = encodeChar(DEFAULT_CHAR);
    const b = encodeChar(applyPatch(DEFAULT_CHAR, { chapeu: 'fedora' }));
    expect(isCharKey(charKeyOf(a))).toBe(true);
    expect(charKeyOf(a)).toBe(charKeyOf(a));
    expect(charKeyOf(a)).not.toBe(charKeyOf(b));
    // nunca colide com um personagem do jogo
    for (const key of Object.keys(PORTRAITS)) expect(isCharKey(key), key).toBe(false);
  });

  it('o elenco inteiro vira ponto de partida no provador', () => {
    expect(CAST_PRESETS.length).toBe(28);
    expect(new Set(CAST_PRESETS.map((c) => c.key)).size).toBe(CAST_PRESETS.length);
    for (const c of CAST_PRESETS) {
      expect(PORTRAITS[c.key], c.key).toBeTruthy();
      expect(isCharCode(c.code), c.key).toBe(true);
      expect(c.short.length, c.key).toBeLessThanOrEqual(12);
    }
    expect(CAST_PRESETS.some((c) => c.key === 'donoDaNoite')).toBe(false);
  });

  it('as escolhas do corpo chegam no desenho (bota, mangas, barriga, idade)', () => {
    const st = applyPatch(DEFAULT_CHAR, { calcado: 'bota', mangas: 'arregacadas', barriga: '2.4', idade: 'old' });
    const spec = specOf(st);
    expect(spec.vol.boots).toBe(true);
    expect(spec.vol.rolled).toBe(true);
    expect(spec.vol.belly).toBeCloseTo(2.4);
    expect(specOf(DEFAULT_CHAR).vol.boots).toBe(false);
  });

  it('trocar o chapéu esquece o ajuste da linha do cabelo de quem veio do elenco', () => {
    const st = { ...DEFAULT_CHAR, ajuste: { hairLine: 3, bags: 1.5 } };
    expect(applyPatch(st, { chapeu: 'cap' }).ajuste?.hairLine).toBeUndefined();
    expect(applyPatch(st, { olhos: OPT.olhos[1][0] }).ajuste?.bags).toBeUndefined();
    expect(applyPatch(st, { roupaCor: PALETTES.roupa[3] }).ajuste).toEqual({ hairLine: 3, bags: 1.5 });
  });
});

describe('Versão 4.0: o provador', () => {
  it('cada parte aponta para opções, recortes e paletas que existem', () => {
    expect(PER_PAGE).toBe(8);
    for (const cat of CATS) {
      expect(cat.parts.length, cat.id).toBeGreaterThan(0);
      for (const part of cat.parts) {
        const what = `${cat.id}/${part.id}`;
        if (part.tiles) {
          expect(OPT[part.tiles], what).toBeTruthy();
          const box = CROP[part.crop];
          expect(box, what).toBeTruthy();
          const view = CROP_VIEW[part.crop] ?? 'front';
          const [W, H] = view === 'front' ? [FW, FH] : [SW, SH];
          expect(box[0] >= 0 && box[1] >= 0 && box[2] <= W && box[3] <= H && box[2] > box[0] && box[3] > box[1], what).toBe(true);
          // as partes do corpo sentado viram o espelho de lado
          if (view !== 'front') expect(part.side, what).toBe(true);
        }
        for (const [key, , pal] of part.colors ?? []) {
          expect(PALETTES[pal], `${what} ${key}`).toBeTruthy();
          expect(key in DEFAULT_CHAR, `${what} ${key}`).toBe(true);
        }
        for (const [key] of part.toggles ?? []) expect(key in DEFAULT_CHAR, `${what} ${key}`).toBe(true);
        if (part.preview) expect(CROP[part.preview], what).toBeTruthy();
      }
    }
  });

  it('os emotes do personagem novo são os mesmos do motor (quadros e rosto de baixo)', () => {
    expect(GESTURE_N).toEqual(TOOL_GESTURE_N);
    for (const [id, face] of Object.entries(GESTURE_BASE)) expect(face, id).toBe(GESTURE_FACE[id] === 'laugh' ? 'idle' : GESTURE_FACE[id]);
  });
});

describe('Versão 4.0: o personagem na mesa online', () => {
  const code = encodeChar(DEFAULT_CHAR);

  it('o perfil guarda o código e manda junto para a mesa', () => {
    expect(DEFAULT_ONLINE_PROFILE.char).toBeNull();
    const p = sanitizeOnlineProfile({ ...DEFAULT_ONLINE_PROFILE, char: code });
    expect(p.char).toBe(code);
    expect(profilePayload(p).char).toBe(code);
    expect(sanitizeOnlineProfile({ ...DEFAULT_ONLINE_PROFILE, char: 'lixo' }).char).toBeNull();
    expect('char' in profilePayload(DEFAULT_ONLINE_PROFILE)).toBe(false);
  });

  it('o que chega dos outros passa pelo filtro (e quem não tem segue com o rosto do elenco)', () => {
    expect(sanitizePeerProfile({ level: 5, char: code }).char).toBe(code);
    expect(sanitizePeerProfile({ level: 5, char: `${code}x` }).char).toBeNull();
    expect(sanitizePeerProfile({ level: 5 }).char).toBeNull();
  });

  it('a mesa leva o código de cada cadeira (e descarta o que for grande demais)', () => {
    const t = createTable({
      seed: 7,
      seats: [
        { id: 's0', name: 'Gui', face: 'tioZe', char: code },
        { id: 's1', name: 'Neide', face: 'neide' },
        { id: 's2', name: 'Xx', face: 'zeca', char: 'c1'.padEnd(CHAR_CODE_MAX + 1, '0') },
      ],
    });
    expect(t.seats.map((s) => s.char)).toEqual([code, null, null]);
    expect(t.seats.map((s) => s.face)).toEqual(['tioZe', 'neide', 'zeca']);
  });
});

describe('Versão 4.0: trocar só a cor no provador sai sem raios', () => {
  it('a forma de uma ficha ignora as cores, mas não o que aparece ou some', async () => {
    const { lookKeyOf, shapeKeyOf } = await import('../../character/charModel.js');
    const st = { ...DEFAULT_CHAR };
    const recolor = applyPatch(st, { pele: PALETTES.pele[2], cabeloCor: PALETTES.cabelo[5], roupaCor: PALETTES.roupa[7] });
    expect(shapeKeyOf(specOf(recolor))).toBe(shapeKeyOf(specOf(st)));
    expect(lookKeyOf(specOf(recolor))).not.toBe(lookKeyOf(specOf(st)));
    // a parede não entra em nenhuma das duas
    expect(lookKeyOf(specOf(applyPatch(st, { parede: 'brick', paredeCima: PALETTES.parede[3] })))).toBe(lookKeyOf(specOf(st)));
    // trocar a peça, ou pôr um batom onde não tinha, muda a forma
    expect(shapeKeyOf(specOf(applyPatch(st, { roupa: 'suit' })))).not.toBe(shapeKeyOf(specOf(st)));
    expect(shapeKeyOf(specOf(applyPatch(st, { labios: PALETTES.batom[0] })))).not.toBe(shapeKeyOf(specOf(applyPatch(st, { labios: null }))));
  });

  it('a repintura sai igualzinha ao desenho de raios com a cor nova', async () => {
    const { renderImage, recolorImage } = await import('../../../tools/volume/custom.mjs');
    const region = [56, 40, 120, 104];
    const st = { ...DEFAULT_CHAR };
    const { px } = renderImage(specOf(st), 'front', 'idle', 1, region, null, true);
    const next = applyPatch(st, { pele: PALETTES.pele[3], cabeloCor: PALETTES.cabelo[2], iris: PALETTES.iris[1] });
    const direct = renderImage(specOf(next), 'front', 'idle', 1, region);
    const again = recolorImage(specOf(next), 'front', 'idle', null, px);
    expect(again.length).toBe(direct.length);
    let diff = 0;
    for (let i = 0; i < direct.length; i += 1) if (direct[i] !== again[i]) diff += 1;
    expect(diff).toBe(0);
  }, 30000);
});
