import RivalAvatar from '../components/RivalAvatar.jsx';
import { frameOf } from '../engine/playerProgression.js';
import { frameClass } from './onlineProfile.js';

/**
 * Versão 2.51: o retrato de um jogador online dentro da moldura que ele equipou (Lv 5 a 50) e,
 * para os outros, o selo do nível na ponta de cima à esquerda da foto.
 */
export function OnlineAvatar({ face, photo = null, name = '', frame = 0, level = null, size = 64, badge = true, className = '', empty = false }) {
  return (
    // versão 3.1: nos retratos grandes, 1 pixel da moldura vale 2 px (o desenho dela aparece)
    // versão 4.1: `empty` = só a moldura, sem retrato dentro (as vitrines: perfil, coleção, loja)
    <span className={`online-avatar-frame ${frameClass(frame)} ${empty ? 'is-empty' : ''} ${className}`} style={{ width: size, height: size, '--of-px': size >= 72 ? '2px' : '1px' }}>
      <span className="online-avatar-pic">
        {/* versão 3.3: a foto do perfil (só neste aparelho) no lugar do personagem */}
        {empty ? null : photo ? <img className="online-avatar-photo" src={photo} alt="" width={size - 8} height={size - 8} draggable={false} /> : <RivalAvatar rival={{ art: face ?? 'tioZe', name }} size={size - 8} smoke={false} />}
      </span>
      <FrameFx frame={frame} />
      {badge && <LevelBadge level={level} />}
    </span>
  );
}

/**
 * Versão 3.1: as peças do efeito de cada moldura animada (index.css, "os efeitos das
 * molduras"): `sweep` é o brilho que corre, `star` a faísca, `p` uma partícula (gota, brasa,
 * bolha, confete...). A ordem conta: o CSS acha cada uma pelo lugar (nth-of-type).
 */
const FX_PARTS = {
  10: ['sweep', 'star', 'star'],
  15: ['sweep', 'p', 'p'],
  20: ['p', 'p', 'p'],
  25: ['p', 'p'],
  30: ['sweep', 'star', 'star'],
  35: ['sweep', 'star', 'star'],
  40: ['p', 'p', 'p'],
  45: ['p', 'p', 'p'],
  50: ['sweep', 'star', 'star'],
  101: ['star', 'star', 'star'],
  102: ['sweep'],
  103: ['p', 'p', 'p'],
  104: ['p', 'p', 'star'],
  105: ['sweep', 'star', 'star'],
  106: ['p'],
  107: ['sweep', 'star'],
  108: ['sweep', 'star', 'star'],
  109: ['p', 'p', 'p'],
  110: ['sweep', 'p'],
  201: ['p', 'p'],
  202: ['p', 'p', 'p'],
  203: ['p', 'p'],
  204: ['sweep', 'p', 'p'],
  205: ['star', 'star'],
  // versão 4.1: a do criador (as faíscas subindo e a coroa flutuando)
  301: ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'crown'],
  // versão 4.1: as lendárias (as asas da Fênix, o planeta, a nuvem do raio, a máscara e o olho)
  311: ['p', 'p', 'p', 'p', 'p', 'p', 'wing', 'wing'],
  312: ['star', 'star', 'star', 'star', 'orbit'],
  313: ['p', 'p', 'p', 'p', 'p', 'p', 'cloud'],
  314: ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'mask'],
  315: ['p', 'p', 'p', 'p', 'eye'],
};

/**
 * A moldura por cima do retrato (o aro de pixel da moldura) e, nas animadas (Lv 10 em diante), o
 * efeito que corre nela (só transform e opacity: a GPU faz, 60 FPS no Safari do iPhone).
 */
export function FrameFx({ frame }) {
  const f = frameOf(frame);
  if (!f) return null;
  return (
    <>
      <span className={`online-frame-ring ring-lv${f.level}`} aria-hidden="true" />
      {f.dynamic && (
        <span className={`online-frame-fx fx-lv${f.level}`} aria-hidden="true">
          {(FX_PARTS[f.level] ?? []).map((part, i) => (
            <i key={i} className={`of-${part}`} />
          ))}
        </span>
      )}
    </>
  );
}

/**
 * Versão 3.6: o selo do nível muda com a faixa: 10–19 ouro (o reflexo da pedra de ouro), 20–29
 * rubi aceso, 30–39 prata com faíscas, 40–49 preto com o número vermelho e faíscas vermelhas, 50
 * arco-íris com uma chaminha que troca de cor junto.
 */
const tierOf = (level) => (level >= 50 ? 'arco' : level >= 40 ? 'preto' : level >= 30 ? 'prata' : level >= 20 ? 'rubi' : level >= 10 ? 'ouro' : null);
const TIER_SPARKS = { prata: 2, preto: 2, arco: 0 };

/** O selo do nível sozinho (para pôr num retrato que já existe). */
export function LevelBadge({ level }) {
  if (level == null) return null;
  const tier = tierOf(level);
  return (
    <span className={`avatar-level-badge-tl font-pixel ${tier ? `lvt lvt-${tier}` : ''}`} aria-label={`nível ${level}`}>
      {tier ? (
        <>
          {tier === 'arco' && <i className="lvt-flame" aria-hidden="true" />}
          <span className="lvt-face">{level}</span>
          {Array.from({ length: TIER_SPARKS[tier] ?? 0 }, (_, i) => (
            <i key={i} className="lvt-spark" aria-hidden="true" />
          ))}
        </>
      ) : (
        level
      )}
    </span>
  );
}

/**
 * Versão 2.51: o resumo do que a partida rendeu (a experiência, as moedas, o nível que subiu e a
 * moldura nova). `summary` vem de claimMatchReward.
 */
export function RewardSummary({ summary, className = '' }) {
  if (!summary) return null;
  const up = summary.level > summary.levelBefore;
  const coins = summary.coinsDelta;
  return (
    <div className={`online-reward font-pixel ${className}`} role="status" aria-live="polite">
      <span className="online-reward-xp">+{summary.xp} XP</span>
      <span className={`online-reward-coins ${coins < 0 ? 'is-loss' : ''}`}>
        <i className="online-coin" aria-hidden="true" />
        {coins > 0 ? `+${coins}` : coins}
      </span>
      {up && (
        <span className="online-reward-up">
          NV {summary.levelBefore} → {summary.level}
        </span>
      )}
      {summary.newFrames?.length > 0 && <span className="online-reward-frame">MOLDURA NOVA: {summary.newFrames.map((l) => frameOf(l)?.name).join(', ')}</span>}
    </div>
  );
}
