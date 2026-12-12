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

/** Os cenários abertos (o vento leva pólen/maresia pela cena inteira, e mais partículas). */
const OPEN = new Set(['landcalcada', 'landpraca', 'landfeira', 'landquintal', 'landpraia', 'landconves']);

/**
 * As partículas: [x %, y %, atraso s, duração s, deriva px]. Fixas (sem sorteio: o mesmo a cada
 * abertura). Versão 4.2: cada uma nasce numa altura diferente (antes saíam todas da mesma linha).
 * Nas salas fechadas, 12 no facho de luz; nos cenários abertos, 40 espalhadas pela cena toda.
 */
const SPOTS = [
  [38, 72, 0, 9.5, 14],
  [44, 64, -3.1, 11, -10],
  [50, 78, -6.4, 8.5, 8],
  [56, 68, -1.7, 12, -16],
  [62, 74, -4.9, 10, 12],
  [47, 60, -8.2, 13, -6],
  [53, 82, -2.6, 9, 18],
  [41, 66, -7.3, 11.5, 10],
  [59, 62, -5.5, 10.5, -12],
  [35, 76, -9.1, 12.5, 6],
  [65, 70, -0.8, 9.8, -8],
  [49, 58, -10.4, 14, 14],
];
const OPEN_SPOTS = Array.from({ length: 40 }, (_, i) => [
  -12 + ((i * 7) % 12),
  4 + ((i * 37) % 90),
  -(((i * 1.37) % 18) + 0.2),
  12 + ((i * 5) % 7),
  ((i * 13) % 37) - 18,
]);

function AtmosphereOverlay({ scene = 'landroom' }) {
  const kind = MOTES[scene] ?? 'poeira';
  const spots = OPEN.has(scene) ? OPEN_SPOTS : SPOTS;
  return (
    <div className="atmo-stack" data-env={scene} aria-hidden="true">
      {/* a luz e a vinheta tingem por soft-light; a granulação e as partículas ficam por cima, normais */}
      <span className="global-atmosphere-overlay" />
      {/* o arraial: a fogueira ilumina tudo do lado dela, tremulando */}
      {FIRE.has(scene) && <span className="atmo-fire" />}
      {FIRE.has(scene) && <span className="atmo-fire is-glow" />}
      <span className="atmo-grain" />
      <span className={`atmo-motes is-${kind}`}>
        {spots.map(([x, y, delay, dur, drift], i) => (
          <i
            key={i}
            className="atmo-mote"
            style={{ '--x': `${x}%`, '--y': `${y}%`, '--d': `${delay}s`, '--t': `${dur}s`, '--drift': `${drift}px`, '--s': i % 3 === 0 ? 2 : 1 }}
          />
        ))}
      </span>
    </div>
  );
}

export default memo(AtmosphereOverlay);
