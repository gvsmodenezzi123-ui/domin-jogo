import { memo } from 'react';

/**
 * Versão 4.2: a camada global de luz e cor da partida (deitada). Fica por cima do cenário, do
 * rival e da mesa ao mesmo tempo (abaixo só da sua mão e do HUD), e tinge tudo com a mesma
 * temperatura: o cone de luz da lâmpada, a vinheta nas bordas, a granulação 16-bit e as
 * partículas do ambiente (poeira no facho, fagulha na fogueira, pólen na rua, maresia no mar).
 * As cores de cada cenário vêm das variáveis --env-* (index.css, por `data-env`).
 *
 * Só CSS: as partículas andam por transform/opacity (o compositor faz sozinho), a granulação e o
 * gradiente são parados. Nada aqui recebe toque (pointer-events: none).
 */

/** O tipo de partícula de cada cenário (o resto é poeira no facho de luz). */
const MOTES = {
  landarraial: 'brasa',
  landcalcada: 'polen',
  landpraca: 'polen',
  landfeira: 'polen',
  landquintal: 'polen',
  landpraia: 'maresia',
  landconves: 'maresia',
};

/** Os cenários iluminados por fogo (a luz vem da fogueira e tremula). */
const FIRE = new Set(['landarraial']);

/** 12 partículas com posição, atraso, duração e deriva fixos (sem sorteio: o mesmo a cada abertura). */
const SPOTS = [
  [38, 0, 9.5, 14],
  [44, -3.1, 11, -10],
  [50, -6.4, 8.5, 8],
  [56, -1.7, 12, -16],
  [62, -4.9, 10, 12],
  [47, -8.2, 13, -6],
  [53, -2.6, 9, 18],
  [41, -7.3, 11.5, 10],
  [59, -5.5, 10.5, -12],
  [35, -9.1, 12.5, 6],
  [65, -0.8, 9.8, -8],
  [49, -10.4, 14, 14],
];

function AtmosphereOverlay({ scene = 'landroom' }) {
  const kind = MOTES[scene] ?? 'poeira';
  return (
    <div className="atmo-stack" data-env={scene} aria-hidden="true">
      {/* a luz e a vinheta tingem por soft-light; a granulação e as partículas ficam por cima, normais */}
      <span className="global-atmosphere-overlay" />
      {/* o arraial: a fogueira ilumina tudo do lado dela, tremulando */}
      {FIRE.has(scene) && <span className="atmo-fire" />}
      {FIRE.has(scene) && <span className="atmo-fire is-glow" />}
      <span className="atmo-grain" />
      <span className={`atmo-motes is-${kind}`}>
        {SPOTS.map(([x, delay, dur, drift], i) => (
          <i
            key={i}
            className="atmo-mote"
            style={{ '--x': `${x}%`, '--d': `${delay}s`, '--t': `${dur}s`, '--drift': `${drift}px`, '--s': i % 3 === 0 ? 2 : 1 }}
          />
        ))}
      </span>
    </div>
  );
}

export default memo(AtmosphereOverlay);
