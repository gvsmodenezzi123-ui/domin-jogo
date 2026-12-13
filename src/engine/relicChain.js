/**
 * Versão 1.1 (pacote de gameplay · cadeia): a reação em cadeia dos talismãs. Quando um mesmo lote
 * de eventos (uma jogada, uma compra, um passe) traz 2 ou mais disparos de talismã, a tela mostra
 * um de cada vez, a cada CHAIN_STEP_MS (na velocidade da partida), com o tom subindo a cada elo.
 *
 * Só leitura: o motor já registra cada disparo como evento { type: 'proc', source: 'relic', id,
 * text, owner } (engine/effects.js → proc). Nada aqui mexe no estado, no RNG, no save ou na rede;
 * o estado da jogada já chegou inteiro, só a apresentação é escalonada.
 */
import { scaleMs } from './gameSpeed.js';

/** Intervalo base entre dois elos da cadeia (ms, na velocidade 1x). */
export const CHAIN_STEP_MS = 130;
/** O aviso do disparo sai este tempo depois da pedra pousar (o mesmo FX_DELAY.proc da mesa). */
export const CHAIN_PROC_DELAY = 90;
/** Quantos talismãs no mesmo lote para virar cadeia (1 só fica como sempre foi). */
export const CHAIN_MIN = 2;

const MINUS = '−';
const sign = (s) => (s === '+' ? '+' : MINUS);

/**
 * O número do que o talismã fez, tirado do próprio aviso dele ("CINZEIRO +$2" → "+$2",
 * "DEDAL: −1♥ NO RIVAL" → "−1♥", "BOLA 8: DANO 2→4" → "x2"). Sem número no aviso, devolve null.
 */
export function procValue(text) {
  const t = String(text ?? '');
  const dmg = t.match(/(\d+)\s*→\s*(\d+)/);
  if (dmg) {
    const before = Number(dmg[1]);
    const after = Number(dmg[2]);
    if (before > 0 && after > before && after % before === 0) return `x${after / before}`;
    const d = after - before;
    return d ? `${d > 0 ? '+' : MINUS}${Math.abs(d)}` : null;
  }
  const mult = t.match(/(?:^|[^A-Z0-9])[xX×](\d+)\b/);
  if (mult) return `x${mult[1]}`;
  const coins = t.match(/([+\-−])\s?\$(\d+)/);
  if (coins) return `${sign(coins[1])}$${coins[2]}`;
  const hearts = t.match(/([+\-−])(\d+)\s?♥/);
  if (hearts) return `${sign(hearts[1])}${hearts[2]}♥`;
  const plain = t.match(/(?:^|\s)([+\-−])(\d+)\b/);
  if (plain) return `${sign(plain[1])}${plain[2]}`;
  return null;
}

/**
 * Os elos da cadeia num lote de eventos novos, ou null (menos de CHAIN_MIN talismãs).
 * `flightMs(by)`: quanto a pedra jogada leva voando até a mesa (o aviso espera ela pousar).
 * Cada elo: { seq, id, owner, tone, text, value, index, delay, at }
 *   delay: o atraso extra deste elo em relação ao aviso de sempre (index × passo)
 *   at:    quando ele acontece, em ms a partir de agora (voo + aviso + delay)
 */
export function relicChainOf(events, { flightMs = null, step = scaleMs(CHAIN_STEP_MS) } = {}) {
  let offset = 0;
  const found = [];
  for (const ev of events ?? []) {
    if (ev.type === 'tilePlaced') offset = flightMs ? flightMs(ev.by) : 0;
    if (ev.type !== 'proc' || ev.source !== 'relic') continue;
    found.push({
      seq: ev.seq,
      id: ev.id,
      owner: ev.owner === 'tioZe' ? 'tioZe' : 'player',
      tone: ev.tone ?? 'player',
      text: ev.text,
      value: procValue(ev.text),
      base: offset,
    });
  }
  if (found.length < CHAIN_MIN) return null;
  return found.map(({ base, ...link }, index) => ({
    ...link,
    index,
    delay: index * step,
    at: base + scaleMs(CHAIN_PROC_DELAY) + index * step,
  }));
}

/** Mapa seq → elo (para quem percorre os eventos um a um). Vazio quando não há cadeia. */
export function chainBySeq(links) {
  const map = new Map();
  for (const link of links ?? []) map.set(link.seq, link);
  return map;
}
