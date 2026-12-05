/**
 * Versão 2.17: o busto do rival sentado do outro lado da mesa é a figura nova inteira
 * (art/figurePixels.js, 88×84: a cabeça grande, os ombros e o peito, com o objeto de cada um).
 * O pé do busto escurece na sombra da beirada da mesa, que cobre o resto.
 *
 * `silhouette`: a figura escura com só o recorte da luz (o adversário do duelo on-line, que
 * não tem retrato).
 */
import { paintKit } from './botecoScene.js';
import { FIG_H, FIG_MOUTH, FIG_SHOULDER, FIG_W, paintFigure } from './figurePixels.js';
import { SEATED_H, SEATED_W, paintProfile, paintSeatedProfile } from './figProfile.js';
import { gestureFront } from './figGesture.js';
import { blankBoard, castFront, castLoading, castOf, castPending, castProfile, castSeated } from './castHD.js';

const { hex, buffer } = paintKit;

export const BUST_W = FIG_W;
export const BUST_H = FIG_H;
/** A linha que senta na beirada da mesa (um pouco abaixo dos ombros) e a da boca. */
export const BUST_RAIL = FIG_SHOULDER + 8;
export const BUST_MOUTH = FIG_MOUTH;

const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
const alphaAt = (b, x, y) => (x < 0 || y < 0 || x >= b.w || y >= b.h ? 0 : b.data[(y * b.w + x) * 4 + 3]);
const colorAt = (b, x, y) => {
  const i = (y * b.w + x) * 4;
  return [b.data[i], b.data[i + 1], b.data[i + 2]];
};

/** Só a silhueta: tudo escuro, com o recorte quente da lâmpada na borda esquerda e no alto. */
function silhouetteOf(b) {
  const out = buffer(b.w, b.h);
  out.S = b.S;
  const dark = hex('#0d0907');
  const rim = hex('#c99a5a');
  for (let y = 0; y < b.h; y += 1) {
    for (let x = 0; x < b.w; x += 1) {
      const a = alphaAt(b, x, y);
      if (a < 200) continue;
      const edge = !alphaAt(b, x - 1, y) || !alphaAt(b, x, y - 1);
      const lum = (colorAt(b, x, y).reduce((s, v) => s + v, 0) / 765) * 0.12;
      out.put(x, y, edge && y < b.h - 8 * (b.S ?? 1) ? mix(dark, rim, 0.55) : mix(dark, hex('#3a2a20'), lum));
    }
  }
  return out;
}

/**
 * O busto de `spec` no humor `mood` (os mesmos do retrato: idle, thinking, smug, hurt, blink) e
 * com a boca aberta enquanto fala (`speaking`). BUST_W×BUST_H, fundo transparente.
 */
export function paintBust(spec, mood = 'idle', speaking = false, { silhouette = false, profile = null, gesture = null, frame = 0, raise = null } = {}) {
  // versão 2.46: o personagem em volume (art/castHD.js), quando os quadros dele já chegaram
  // (`raise` 0 ou 1: o braço do emote ainda subindo)
  // (versão 4.0: o personagem do criador chega aos pedaços: só usa o lado que já está pronto)
  const hd = castOf(spec);
  if (hd && (profile ? hd.side?.idle : hd.front?.idle)) {
    const out = profile ? castProfile(hd, mood, speaking, profile) : castFront(hd, mood, speaking, gesture, frame, raise);
    for (let y = (BUST_RAIL - 8) * 2; y < BUST_H * 2; y += 1) {
      const k = ((y - (BUST_RAIL - 8) * 2) / ((BUST_H - (BUST_RAIL - 8)) * 2)) * 0.42;
      for (let x = 0; x < BUST_W * 2; x += 1) if (alphaAt(out, x, y)) out.put(x, y, [8, 5, 3], k);
    }
    return silhouette ? silhouetteOf(out) : out;
  }
  // versão 4.1: os quadros dele ainda não chegaram: nada de desenho antigo (aparece já certo)
  if (castLoading() && (hd || castPending(spec))) return blankBoard(176, 168);
  // versão 2.18: `profile` ('right' | 'left'): de lado, olhando para esse lado (quem senta nas laterais)
  let out = profile ? paintProfile(spec, mood, speaking, profile) : paintFigure(spec, mood, speaking);
  // versão 2.45: o emote feito com a mão dele (só de frente)
  if (gesture && !profile) out = gestureFront(out, spec, gesture, frame);
  // a beirada da mesa faz sombra no peito: o pé do busto escurece
  for (let y = BUST_RAIL - 8; y < BUST_H; y += 1) {
    const k = ((y - (BUST_RAIL - 8)) / (BUST_H - (BUST_RAIL - 8))) * 0.42;
    for (let x = 0; x < BUST_W; x += 1) if (alphaAt(out, x, y)) out.put(x, y, [8, 5, 3], k);
  }
  return silhouette ? silhouetteOf(out) : out;
}

/** Versão 2.32: o corpo inteiro sentado de lado (quem senta nas laterais da roda). */
export { SEATED_H, SEATED_W };

/**
 * Quem senta nas laterais da roda, de corpo inteiro na cadeira (`chair`: 'madeira' ou
 * 'plastico'), olhando para `facing`. Sem a sombra da beirada (a mesa não cobre o peito: as
 * pernas é que entram embaixo dela). SEATED_W×SEATED_H.
 */
export function paintSeatedBust(spec, mood = 'idle', speaking = false, { silhouette = false, facing = 'right', chair = 'madeira', part = 'all', gesture = null, frame = 0, raise = null } = {}) {
  // versão 2.46: o personagem em volume (a cadeira nova vem com ele)
  const hd = castOf(spec);
  if (hd?.side?.idle && hd.side.legs) {
    const out = castSeated(hd, mood, speaking, facing, chair, part, gesture, frame, raise);
    return silhouette && part !== 'chair' ? silhouetteOf(out) : out;
  }
  if (castLoading() && (hd || castPending(spec))) return blankBoard(240, 328);
  // versão 2.45: o emote feito com a mão dele (o braço de cá erguido)
  const out = paintSeatedProfile(gesture ? { ...spec, __gesture: gesture, __frame: frame } : spec, mood, speaking, facing, chair, part);
  // (a cadeira não vira sombra: só quem senta nela)
  return silhouette && part !== 'chair' ? silhouetteOf(out) : out;
}
