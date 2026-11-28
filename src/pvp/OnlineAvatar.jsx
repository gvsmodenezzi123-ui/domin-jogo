import RivalAvatar from '../components/RivalAvatar.jsx';
import { frameOf, getXpForNextLevel, MAX_LEVEL } from '../engine/onlineProgression.js';
import { useOnlineProfile } from './onlineProfile.js';

/**
 * Versão 2.51: o retrato de um jogador online dentro da moldura que ele equipou (Lv 5 a 50) e,
 * para os outros, o selo do nível na ponta de cima à esquerda da foto.
 */
export function OnlineAvatar({ face, name = '', frame = 0, level = null, size = 64, badge = true, className = '' }) {
  return (
    <span className={`online-avatar-frame ${frameClass(frame)} ${className}`} style={{ width: size, height: size }}>
      <span className="online-avatar-pic">
        <RivalAvatar rival={{ art: face ?? 'tioZe', name }} size={size - 8} smoke={false} />
      </span>
      <FrameFx frame={frame} />
      {badge && level != null && (
        <span className="avatar-level-badge-tl font-pixel" aria-label={`nível ${level}`}>
          {level}
        </span>
      )}
    </span>
  );
}

/** As classes da moldura ("online-frame frame-lv25"), para pôr num retrato que já existe. */
export function frameClass(frame) {
  const f = frameOf(frame);
  return f ? `online-frame frame-lv${f.level}` : '';
}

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
          <i />
        </span>
      )}
    </>
  );
}

/** O selo do nível sozinho (para pôr num retrato que já existe). */
export function LevelBadge({ level }) {
  if (level == null) return null;
  return (
    <span className="avatar-level-badge-tl font-pixel" aria-label={`nível ${level}`}>
      {level}
    </span>
  );
}

/** Versão 2.51: a barra de XP de quem está jogando, no canto de baixo à direita (fora da partida). */
export function LocalXpBar() {
  const p = useOnlineProfile();
  const need = getXpForNextLevel(p.level);
  const pct = need === 0 ? 100 : Math.round((p.xp / need) * 100);
  return (
    <div className="local-player-xp-bar-br font-pixel" role="status" aria-label={`Nível ${p.level}, ${p.xp} de ${need} de experiência, ${p.coins} moedas`}>
      <div className="local-xp-head">
        <span className="local-xp-lv">NV {String(p.level).padStart(2, '0')}</span>
        <span className="local-xp-coins">
          <i className="online-coin" aria-hidden="true" />
          {p.coins}
        </span>
      </div>
      <div className="local-xp-track">
        <div className="local-xp-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="local-xp-num">{p.level >= MAX_LEVEL ? 'NV 50 · NO TOPO' : `${p.xp} / ${need} XP`}</div>
    </div>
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
