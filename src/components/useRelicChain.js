/**
 * Versão 1.1 (pacote de gameplay · cadeia): a reação em cadeia dos talismãs na tela (campanha e
 * duelo 1x1 online; a roda clássica não tem talismãs). Com 2+ disparos no mesmo lote de eventos,
 * cada talismã, um depois do outro (engine/relicChain.js): dá um pulo/tremor curto (scale 1.18),
 * solta o número do que fez em cima dele, umas faíscas, e toca o elo com o tom subindo
 * (engine/sfx/cadeia.js). Vale para o ícone que estiver à vista: o nicho/feltro (caixa aberta) ou
 * a miniatura da caixa compacta da vida (data-relic-mini).
 *
 * Fora do React (direto no DOM, Web Animations API, só transform e opacity), como juice.js.
 * O estado da jogada já chegou inteiro: aqui só se escalona a apresentação.
 */
import { useLayoutEffect, useRef } from 'react';
import { chainBySeq, relicChainOf } from '../engine/relicChain.js';
import { playChainLink } from '../engine/sfx/cadeia.js';
import { sound } from '../engine/audioSynth.js';
import { prefersReducedMotion } from './motion.js';
import { sparkBurst } from './juice.js';

let layer = null;
function chainLayer() {
  if (typeof document === 'undefined') return null;
  if (layer?.isConnected) return layer;
  layer = document.createElement('div');
  layer.className = 'cadeia-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  return layer;
}

const visible = (el) => {
  if (el.closest('[aria-hidden="true"]')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

/** Os ícones à vista de um talismã (o slot do nicho/feltro e/ou a miniatura da caixa compacta). */
export function chainTargets(owner, id) {
  if (typeof document === 'undefined') return [];
  const key = `${owner}:${id}`.replace(/"/g, '');
  return [...document.querySelectorAll(`[data-relic-slot="${key}"], [data-relic-mini="${key}"]`)].filter(visible);
}

/** O que pula: o desenho dentro do slot (o botão já flutua no feltro) ou a miniatura. */
const iconOf = (el) => (el.hasAttribute('data-relic-mini') ? el : (el.querySelector(':scope > span') ?? el));

/**
 * Segura o brilho de sempre (o .animate-relic-proc, que dispararia em todos juntos) dos talismãs
 * da cadeia: quem anima agora é o elo, na vez dele.
 */
function holdFlash(links) {
  for (const link of links) {
    for (const el of chainTargets(link.owner, link.id)) {
      const flash = el.querySelector('.animate-relic-proc');
      if (flash) flash.style.animation = 'none';
    }
  }
}

function bump(el) {
  if (!el.animate) return;
  el.animate(
    [
      { transform: 'scale(1) rotate(0deg)' },
      { transform: 'scale(1.18) rotate(-7deg)', offset: 0.22 },
      { transform: 'scale(1.14) rotate(6deg)', offset: 0.44 },
      { transform: 'scale(1.08) rotate(-3deg)', offset: 0.66 },
      { transform: 'scale(1) rotate(0deg)' },
    ],
    { duration: 300, easing: 'steps(5, end)' },
  );
}

/** Quanto cada elo sobe acima do anterior: os números da cadeia viram uma escadinha. */
const LADDER_PX = 14;

function pop(icon, rect, link) {
  const root = chainLayer();
  if (!root) return;
  // na caixa da vida, o número sai por cima da caixa (não tampa os corações); a cada elo, um degrau acima
  const box = icon.closest('.nv-box')?.getBoundingClientRect();
  const top = Math.min(rect.top, box ? box.top + 2 : rect.top) - link.index * LADDER_PX;
  const el = document.createElement('span');
  el.className = 'cadeia-pop';
  el.dataset.tone = link.tone === 'enemy' ? 'enemy' : link.tone === 'info' ? 'info' : 'player';
  // o sinal de menos da fonte de pixel é o hífen (o − tipográfico cai noutra fonte)
  el.textContent = link.value.replace('\u2212', '-');
  el.style.left = `${Math.round(rect.left + rect.width / 2)}px`;
  el.style.top = `${Math.round(Math.max(14, top))}px`;
  root.appendChild(el);
  const at = (dy, s) => `translate(-50%, calc(-100% - ${dy}px)) scale(${s})`;
  const anim = el.animate(
    [
      { transform: at(0, 0.6), opacity: 0 },
      { transform: at(10, 1.25), opacity: 1, offset: 0.16 },
      { transform: at(8, 1), opacity: 1, offset: 0.3 },
      { transform: at(14, 1), opacity: 1, offset: 0.75 },
      { transform: at(24, 0.9), opacity: 0 },
    ],
    { duration: 900, easing: 'ease-out' },
  );
  const remove = () => el.remove();
  anim.onfinish = remove;
  anim.oncancel = remove;
}

/** Um elo: pulo + número + faíscas em cada ícone à vista, e o som. */
function fireLink(link) {
  playChainLink(sound, link.index, link.tone === 'enemy' ? 'enemy' : 'player');
  if (prefersReducedMotion()) return;
  const targets = chainTargets(link.owner, link.id);
  targets.forEach((el, i) => {
    const icon = iconOf(el);
    bump(icon);
    const rect = icon.getBoundingClientRect();
    // o número e as faíscas saem de um ícone só (o primeiro à vista)
    if (i > 0) return;
    if (link.value) pop(icon, rect, link);
    sparkBurst({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, { count: 4 + Math.min(link.index, 4), spread: 22 + link.index * 3 });
  });
}

/**
 * Liga a cadeia a uma lista de eventos (state.events). `flightMs(by)`: o voo da pedra (passe uma
 * função estável, de fora do componente). Devolve uma ref com o mapa seq → elo do
 * último lote, para quem percorre os eventos (o aviso de texto de cada elo espera a vez dele e o
 * sino de sempre não toca por cima). `enabled` falso: nada acontece (mapa vazio).
 * `resetKey` muda numa partida nova cujo `seq` recomeça (o duelo online).
 */
export function useRelicChain(events, { enabled = true, flightMs = null, resetKey = null } = {}) {
  const seen = useRef({ key: resetKey, seq: lastSeq(events) });
  const links = useRef(new Map());
  const timers = useRef(new Set());

  useLayoutEffect(() => {
    if (seen.current.key !== resetKey) seen.current = { key: resetKey, seq: 0 };
    const last = lastSeq(events);
    // o seq recomeçou (run nova): só acompanha daqui
    if (last < seen.current.seq) seen.current.seq = last;
    const fresh = (events ?? []).filter((e) => e.seq > seen.current.seq);
    if (!fresh.length) return;
    seen.current.seq = last;
    const chain = enabled ? relicChainOf(fresh, { flightMs }) : null;
    links.current = chainBySeq(chain);
    if (!chain) return;
    holdFlash(chain);
    // um elo agenda o seguinte: com o aparelho engasgado, o intervalo entre eles se mantém
    const pending = timers.current;
    const next = (i, wait) => {
      const id = setTimeout(() => {
        pending.delete(id);
        fireLink(chain[i]);
        if (i + 1 < chain.length) next(i + 1, Math.max(0, chain[i + 1].at - chain[i].at));
      }, wait);
      pending.add(id);
    };
    next(0, chain[0].at);
  }, [events, enabled, flightMs, resetKey]);

  useLayoutEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((id) => clearTimeout(id));
      pending.clear();
    };
  }, []);

  return links;
}

function lastSeq(events) {
  let max = 0;
  for (const e of events ?? []) if (e.seq > max) max = e.seq;
  return max;
}
