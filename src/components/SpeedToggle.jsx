import { sound } from '../engine/audioSynth.js';
import { speedLabel } from '../engine/speedTiming.js';
import { useGameSpeed } from './useGameSpeed.js';

const GEARS = Object.freeze({ '1x': [0], '1.5x': [0, 1], '2x': [0, 1, 2] });

/**
 * Versão 1.1: a velocidade da partida (1x, 1.5x, 2x) na mesa: a plaquinha de madeira embaixo
 * do MENU, no canto de cima à direita. Cada toque passa para a próxima; vale na hora (a vez do
 * rival, a compra, o voo das pedras) e fica guardada no aparelho.
 */
export default function SpeedToggle() {
  const [speed, cycle] = useGameSpeed();
  const label = speedLabel(speed);
  return (
    <button
      type="button"
      className="speed-key font-pixel"
      data-speed={label}
      onClick={() => {
        sound.playClick();
        cycle();
      }}
      aria-label={`Velocidade da partida: ${label}. Toque para trocar.`}
    >
      {/* uma setinha por marcha: 1x uma, 1.5x duas, 2x três */}
      <span className="speed-key-arrows" aria-hidden="true">
        {GEARS[label].map((k) => (
          <i key={k} />
        ))}
      </span>
      <span className="speed-key-num">{label}</span>
    </button>
  );
}
