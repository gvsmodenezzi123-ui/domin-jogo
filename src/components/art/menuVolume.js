/**
 * Versão 2.50: os menus em volume. As peças (menuVolumePx.js) saem de
 * tools/volume/cena/novo/menukit.mjs, no mesmo encanamento das salas, do HUD e do mapa: as tábuas dos
 * botões (nas medidas das pintadas, para o CSS de sempre valer), o quadro de giz das janelas, o livro
 * da Coleção (o couro, as folhas, as abas e a fita), as miudezas das configurações e a tecla de
 * dominó em peças (DominoKey). 1 pixel da arte = 1 px do palco. Só no visual novo: o clássico fica
 * com as texturas pintadas (o CSS pergunta por [data-ui='novo']).
 */
import { MENU_PX } from './menuVolumePx.js';

export { MENU_PX };

/** As peças que viram variáveis do CSS (`--mv-<nome>`). */
export const MENU_VARS = Object.freeze([
  'plank-pinho',
  'plank-play',
  'plank-blood',
  'plank-brass',
  'plank-off',
  'lousa',
  'book',
  'page-l',
  'page-r',
  'ribbonv',
  'tab',
  'tab-on',
  'goldframe',
  'corner-tl',
  'corner-tr',
  'corner-bl',
  'corner-br',
  'knob',
  'sw-on',
  'sw-off',
  'groove',
  'poster',
]);

/** Os tons da tecla de dominó em volume (o corpo, os pontos e o sulco de cada um). */
export const KEY_TONES = Object.freeze(['ebony', 'ivory', 'blood']);

/** Deixa as peças no :root (`--mv-*`), para o CSS, e liga os menus em volume (.mv-vol). */
export function installMenuVolume() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const name of MENU_VARS) root.style.setProperty(`--mv-${name}`, `url(${MENU_PX[name].url})`);
  root.classList.add('mv-vol');
}
