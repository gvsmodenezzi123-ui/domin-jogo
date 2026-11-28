import { useEffect, useState } from 'react';
import { MAX_LEVEL, frameOf, getXpForNextLevel } from '../engine/playerProgression.js';
import { OnlineAvatar } from '../pvp/OnlineAvatar.jsx';
import { usePhoto } from '../pvp/profilePhoto.js';
import { npcFace, useOnlineProfile, useRewardToast } from '../pvp/onlineProfile.js';

/**
 * Versão 3.0: o bloco da conta no canto de cima à direita (tela inicial, mesa online): o retrato
 * com a moldura (toca e abre o PERFIL), o NV com a barra de XP e as MOEDAS DA CONTA. (A LOJA é
 * um dos botões do menu principal.)
 */
export default function GlobalProfileHud({ onProfile, className = '' }) {
  const p = useOnlineProfile();
  const photo = usePhoto();
  const need = getXpForNextLevel(p.level);
  const pct = need === 0 ? 100 : Math.round((p.xp / need) * 100);
  return (
    <div className={`global-profile-hud-tr ${className}`} role="group" aria-label={`Sua conta: nível ${p.level}, ${p.coins} moedas`}>
      <button type="button" className="gph-face" aria-label="Abrir o perfil" onClick={onProfile}>
        <OnlineAvatar face={npcFace(p.selectedNpcId)} photo={photo} frame={p.equippedFrameLevel} size={44} badge={false} />
      </button>
      <div className="global-profile-info">
        <div className="global-profile-header font-pixel">
          <span className="gph-lv">NV {String(p.level).padStart(2, '0')}</span>
          <span className="gph-coins" aria-label={`${p.coins} moedas da conta`}>
            <i className="online-coin" aria-hidden="true" />
            {p.coins}
          </span>
        </div>
        <div className="global-xp-track" aria-hidden="true">
          <div className="global-xp-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="gph-xp font-pixel">{p.level >= MAX_LEVEL ? 'NV 50 · NO TOPO' : `${p.xp} / ${need} XP`}</span>
      </div>
    </div>
  );
}

/**
 * Versão 3.0: o aviso do que a partida rendeu na conta (+XP, +moedas, nível novo), por cima da
 * mesa, por alguns segundos. Só mostra o que foi pago depois de a tela abrir.
 */
export function RewardToast() {
  const toast = useRewardToast();
  const [since] = useState(() => Date.now());
  const [doneKey, setDoneKey] = useState(null);
  const shown = toast && toast.at >= since && doneKey !== toast.key ? toast : null;
  useEffect(() => {
    if (!shown) return undefined;
    const t = setTimeout(() => setDoneKey(shown.key), 4200);
    return () => clearTimeout(t);
  }, [shown]);
  if (!shown) return null;
  const s = shown.summary;
  const up = s.level > s.levelBefore;
  return (
    <div key={shown.key} className="reward-toast font-pixel" role="status" aria-live="polite">
      <span className="rt-xp">+{s.xp} XP</span>
      {s.coinsDelta !== 0 && (
        <span className={`rt-coins ${s.coinsDelta < 0 ? 'is-loss' : ''}`}>
          <i className="online-coin" aria-hidden="true" />
          {s.coinsDelta > 0 ? `+${s.coinsDelta}` : s.coinsDelta}
        </span>
      )}
      {up && <span className="rt-up">NV {s.level}!</span>}
      {s.newFrames?.length > 0 && <span className="rt-frame">MOLDURA NOVA: {s.newFrames.map((l) => frameOf(l)?.name).join(', ')}</span>}
    </div>
  );
}
