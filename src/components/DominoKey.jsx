import PixelCanvas from './PixelCanvas.jsx';
import { paintDominoKey } from './art/hudPixels.js';
import { MENU_PX } from './art/menuVolume.js';
import { useNovo } from './useVisual.js';

/** Os pontos de cada número na metade quadrada da tecla (colunas e linhas 0–2). */
const KEY_PIPS = {
  0: [],
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

/** O sulco do meio de cada tom: o fundo e a quina acesa. */
const GROOVE = { ebony: ['#0c0806', '#4e4034'], ivory: ['#8e7550', '#fffaf0'], blood: ['#1a0503', '#8a3a2a'] };

/**
 * Versão 2.50: a tecla em volume (visual novo), montada em peças no tamanho que for: o corpo da
 * pedra em 9 fatias, o sulco, o pino de latão e os pontos, nos mesmos lugares da pintada (a conta
 * é a de paintDominoKey, em px da pintura; o palco tem o dobro).
 */
function VolumeKey({ tone, pips, h }) {
  const t = GROOVE[tone] ? tone : 'ebony';
  const face = Math.round(h / 2) - 4;
  const ps = face >= 26 ? 4 : 3;
  const c = (face - ps) / 2;
  const off = Math.round(face * 0.28);
  const my = Math.round(face / 2) - 1;
  const pip = MENU_PX[`pip-${t}-${ps * 2}`];
  const [g1, g2] = GROOVE[t];
  return (
    <span className="tl-key-art tl-key-vol" aria-hidden="true">
      <i className="tl-key-body" style={{ borderImageSource: `url(${MENU_PX[`key-${t}`].url})` }} />
      <i className="tl-key-groove" style={{ left: face * 2, height: face * 2 - 10, background: `linear-gradient(90deg, ${g1} 0 2px, ${g2} 2px 3px)` }} />
      <i className="tl-key-pin" style={{ left: face * 2 - 3, top: my * 2 - 1, backgroundImage: `url(${MENU_PX.pin.url})` }} />
      {(KEY_PIPS[pips] ?? []).map(([px, py]) => (
        <i
          key={`${px}-${py}`}
          className="tl-key-pip"
          style={{ left: Math.round(c + (px - 1) * off) * 2 - 2, top: Math.round(c + (py - 1) * off) * 2 - 2, width: pip.w, height: pip.h, backgroundImage: `url(${pip.url})` }}
        />
      ))}
    </span>
  );
}

/**
 * Versão 2.11: a tecla das telas deitadas, uma pedra de dominó deitada (pintada) com o texto
 * por cima. A principal é de marfim (`ivory`); as outras, pretas (`ebony`); a de apagar,
 * vermelha (`blood`). `w`/`h` em unidades do palco (a pintura tem a metade). Versão 2.50: no
 * visual novo, a pedra é em volume (VolumeKey).
 */
export default function DominoKey({ label, note, pips, tone = 'ebony', w = 320, h = 50, onClick, className = '', disabled = false, type = 'button', ...rest }) {
  const novo = useNovo();
  const pw = Math.round(w / 2);
  const ph = Math.round(h / 2);
  return (
    <button type={type} className={`tl-key is-${tone} ${className}`} style={{ width: w, height: h }} onClick={onClick} disabled={disabled} {...rest}>
      {novo ? (
        <VolumeKey tone={tone} pips={pips} h={h} />
      ) : (
        <PixelCanvas cacheKey={`tecla-${tone}-${pips}-${pw}x${ph}`} paint={() => paintDominoKey(pw, ph, { tone, pips })} w={pw} h={ph} scale={2} className="tl-key-art" />
      )}
      <span className="tl-key-text" style={{ left: ph * 2 + 4 }}>
        <span className="tl-key-label">{label}</span>
        {note && <span className="tl-key-note">{note}</span>}
      </span>
    </button>
  );
}
