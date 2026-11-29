import { useSyncExternalStore } from 'react';
import { CHALLENGES, CHALLENGE_IDS } from '../data/meta.js';
import { loadChallenges, loadEquippedFrame, saveEquippedFrame, subscribeMeta } from '../engine/meta.js';
import PagedBlocks from './PagedBlocks.jsx';
import { CHALLENGE_FRAMES } from '../engine/playerProgression.js';
import { OnlineAvatar } from '../pvp/OnlineAvatar.jsx';
import { usePhoto } from '../pvp/profilePhoto.js';
import { npcFace, updateOnlineProfile, useOnlineProfile } from '../pvp/onlineProfile.js';
import DominoTile from './DominoTile.jsx';
import { TileSkinContext } from './tileSkin.js';

const challengesKey = () => {
  const { unlocked, done } = loadChallenges();
  return `${unlocked.join(',')}|${done.join(',')}`;
};
const frameKey = () => loadEquippedFrame() ?? '';

/**
 * Desafios (Patch 0.8.0): regras extremas, liberadas por metas. Trancado mostra a meta;
 * liberado mostra a regra e o JOGAR (abre o Balcão de Maletas com o desafio valendo);
 * concluído dá a moldura, que dá para equipar aqui (ela enfeita a sua mão na mesa). Versão 3.1:
 * dá também a moldura do retrato (a da conta, equipada no PERFIL, aba DESAFIOS).
 * Patch 0.9.3: sem scroll, um cartão por bloco em páginas (PagedBlocks).
 */
export default function ChallengesModal({ onPlay }) {
  const profile = useOnlineProfile();
  const photo = usePhoto();
  const face = npcFace(profile.selectedNpcId);
  const key = useSyncExternalStore(subscribeMeta, challengesKey, () => '|');
  const frame = useSyncExternalStore(subscribeMeta, frameKey, () => '');
  const [unlockedRaw, doneRaw] = key.split('|');
  const unlocked = unlockedRaw ? unlockedRaw.split(',') : [];
  const done = doneRaw ? doneRaw.split(',') : [];

  return (
    <PagedBlocks className="min-h-0 flex-1" gap={8} label="Páginas dos desafios">
      {CHALLENGE_IDS.map((id) => {
        const challenge = CHALLENGES[id];
        const open = unlocked.includes(id);
        const finished = done.includes(id);
        const equipped = frame === challenge.frame;
        const portrait = CHALLENGE_FRAMES.find((f) => f.challenge === id);
        // versão 4.0: os desafios novos dão uma pedra (a do perfil) ou só a moldura do retrato
        const tileReward = challenge.reward === 'pedra' ? challenge.skin : null;
        const handFrame = Boolean(challenge.frame);
        const prize = tileReward ? `${challenge.rewardName} (PEDRA ANIMADA)` : handFrame ? `${challenge.frameName} (MÃO E RETRATO)` : `${challenge.rewardName} (RETRATO)`;
        const skinOn = tileReward && profile.equippedTileSkin === tileReward;
        return (
          <div key={id} role="group" aria-label={open ? challenge.name : 'Desafio bloqueado'} className={`challenge-card ${open ? '' : 'is-locked'} ${finished ? 'is-done' : ''}`}>
            {/* versão 3.1: concluído, mostra o seu retrato na moldura que o desafio deu */}
            {finished && tileReward ? (
              <TileSkinContext.Provider value={tileReward}>
                <span className="challenge-tile" aria-hidden="true">
                  <DominoTile values={[6, 6]} orientation="vertical" unit={16} depth={2} />
                </span>
              </TileSkinContext.Provider>
            ) : finished && portrait ? (
              <OnlineAvatar face={face} photo={photo} frame={portrait.level} size={42} badge={false} className="challenge-portrait" />
            ) : (
              <span className={`challenge-frame ${handFrame ? `frame-${challenge.frame}` : ''} ${finished ? '' : 'is-dim'}`} aria-hidden="true">
                {open ? '♠' : '?'}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-pixel text-[8px] leading-snug text-bone-50">
                {open ? challenge.name.toUpperCase() : 'BLOQUEADO'}
                {finished && <span className="challenge-done"> · CONCLUÍDO</span>}
              </p>
              {open ? (
                <>
                  <p className="mt-0.5 font-term text-[16px] leading-[1.05] text-bone-200">{challenge.rule}</p>
                  <p className="mt-1 flex items-center gap-1 font-pixel text-[7px] text-amber-300">
                    PRÊMIO: {prize.toUpperCase()}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" data-tone="play" className="btn-pixel btn-mini" onClick={() => onPlay(id)}>
                      {finished ? 'JOGAR DE NOVO' : 'JOGAR'}
                    </button>
                    {finished && handFrame && (
                      <button type="button" data-tone="brass" className="btn-pixel btn-mini" onClick={() => saveEquippedFrame(equipped ? null : challenge.frame)} aria-pressed={equipped}>
                        {equipped ? 'TIRAR MOLDURA' : 'EQUIPAR MOLDURA'}
                      </button>
                    )}
                    {finished && tileReward && (
                      <button type="button" data-tone="brass" className="btn-pixel btn-mini" onClick={() => updateOnlineProfile({ equippedTileSkin: skinOn ? null : tileReward })} aria-pressed={skinOn}>
                        {skinOn ? 'TIRAR PEDRA' : 'USAR PEDRA'}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="book-unlock-goal mt-1">
                  <p className="font-pixel text-[7px] leading-snug text-amber-300">[?] COMO DESBLOQUEAR:</p>
                  <p className="mt-0.5 font-term text-[15px] leading-[1.05] text-amber-100">{challenge.goal}</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </PagedBlocks>
  );
}
