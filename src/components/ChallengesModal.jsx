import { useState, useSyncExternalStore } from 'react';
import { CHALLENGES, CHALLENGE_IDS } from '../data/meta.js';
import { loadChallenges, loadEquippedFrame, saveEquippedFrame, subscribeMeta } from '../engine/meta.js';
import { CHALLENGE_FRAMES } from '../engine/playerProgression.js';
import { OnlineAvatar } from '../pvp/OnlineAvatar.jsx';
import { updateOnlineProfile, useOnlineProfile } from '../pvp/onlineProfile.js';
import { sound } from '../engine/audioSynth.js';
import DominoTile from './DominoTile.jsx';
import { TileSkinContext } from './tileSkin.js';

const challengesKey = () => {
  const { unlocked, done } = loadChallenges();
  return `${unlocked.join(',')}|${done.join(',')}`;
};
const frameKey = () => loadEquippedFrame() ?? '';

/** O prêmio de um desafio: a pedra animada ou a moldura do retrato (as antigas dão também a da mão). */
function prizeOf(id) {
  const c = CHALLENGES[id];
  const portrait = CHALLENGE_FRAMES.find((f) => f.challenge === id) ?? null;
  if (c.reward === 'pedra') return { kind: 'pedra', skin: c.skin, name: c.rewardName, note: 'Pedra animada, vale em todos os modos' };
  if (c.frame) return { kind: 'moldura', portrait, hand: c.frame, name: c.frameName, note: 'Moldura da mão e do retrato' };
  return { kind: 'moldura', portrait, name: c.rewardName, note: 'Moldura do retrato' };
}

/** O desenho do prêmio (pequeno no quadro, grande na ficha). */
function PrizeArt({ prize, big = false }) {
  if (prize.kind === 'pedra') {
    return (
      <TileSkinContext.Provider value={prize.skin}>
        <span className="chx-tile" aria-hidden="true">
          <DominoTile values={[6, 6]} orientation="vertical" unit={big ? 20 : 16} depth={big ? 3 : 2} />
        </span>
      </TileSkinContext.Provider>
    );
  }
  return prize.portrait ? <OnlineAvatar frame={prize.portrait.level} size={big ? 58 : 46} badge={false} empty /> : null;
}

/**
 * Versão 4.1: os DESAFIOS refeitos. Antes, um cartão por bloco em páginas (PagedBlocks), que
 * cortava os cartões ao meio entre as colunas. Agora é como o álbum: à esquerda o quadro com os
 * desafios (cada um com o prêmio desenhado e o selo do estado: trancado, aberto, concluído);
 * à direita a ficha do escolhido (a regra, o prêmio grande, como liberar e os botões). Sem rolar.
 */
export default function ChallengesModal({ onPlay }) {
  const profile = useOnlineProfile();
  const key = useSyncExternalStore(subscribeMeta, challengesKey, () => '|');
  const frame = useSyncExternalStore(subscribeMeta, frameKey, () => '');
  const [unlockedRaw, doneRaw] = key.split('|');
  const unlocked = unlockedRaw ? unlockedRaw.split(',') : [];
  const done = doneRaw ? doneRaw.split(',') : [];
  const stateOf = (id) => (done.includes(id) ? 'done' : unlocked.includes(id) ? 'open' : 'locked');
  // de saída, o primeiro aberto ainda por vencer (senão o primeiro)
  const [picked, setPicked] = useState(() => CHALLENGE_IDS.find((id) => stateOf(id) === 'open') ?? CHALLENGE_IDS[0]);

  const c = CHALLENGES[picked];
  const st = stateOf(picked);
  const prize = prizeOf(picked);
  const handOn = prize.hand && frame === prize.hand;
  const skinOn = prize.kind === 'pedra' && profile.equippedTileSkin === prize.skin;
  const count = done.length;

  return (
    <div className="chx">
      <div className="chx-board">
        <p className="chx-count font-pixel">
          VENCIDOS <b>{count}</b>/{CHALLENGE_IDS.length}
        </p>
        <div className="chx-grid" role="listbox" aria-label="Desafios">
          {CHALLENGE_IDS.map((id) => {
            const s = stateOf(id);
            const on = id === picked;
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={on}
                aria-label={s === 'locked' ? 'Desafio bloqueado' : `${CHALLENGES[id].name}${s === 'done' ? ', concluído' : ''}`}
                className={`chx-cell is-${s} ${on ? 'is-on' : ''}`}
                onClick={() => {
                  if (on) return;
                  sound.playTileSlam(false);
                  setPicked(id);
                }}
              >
                <span className="chx-art">{s === 'locked' ? <span className="chx-q font-pixel">?</span> : <PrizeArt prize={prizeOf(id)} />}</span>
                <span className="chx-name font-pixel">{s === 'locked' ? 'BLOQUEADO' : CHALLENGES[id].name.toUpperCase()}</span>
                {s === 'done' && (
                  <i className="chx-check" aria-hidden="true">
                    ✓
                  </i>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <section className={`chx-sheet is-${st}`} aria-live="polite">
        <header className="chx-head">
          <h3 className="chx-title font-pixel">{st === 'locked' ? 'DESAFIO TRANCADO' : c.name.toUpperCase()}</h3>
          <span className={`chx-stamp is-${st} font-pixel`}>{st === 'done' ? 'CONCLUÍDO' : st === 'open' ? 'ABERTO' : 'TRANCADO'}</span>
        </header>
        {st === 'locked' ? (
          <div className="chx-body">
            <p className="chx-k font-pixel">COMO LIBERAR</p>
            <p className="chx-text">{c.goal}</p>
            <p className="chx-k font-pixel">PRÊMIO</p>
            <p className="chx-text is-dim">Só aparece quando o desafio abrir.</p>
          </div>
        ) : (
          <div className="chx-body">
            <p className="chx-k font-pixel">A REGRA</p>
            <p className="chx-text">{c.rule}</p>
            <div className="chx-prize">
              <span className={`chx-prize-art ${st === 'done' ? '' : 'is-dim'}`}>
                <PrizeArt prize={prize} big />
              </span>
              <span className="min-w-0">
                <span className="chx-k font-pixel">{st === 'done' ? 'PRÊMIO GANHO' : 'PRÊMIO'}</span>
                <span className="chx-prize-name font-pixel">{prize.name.toUpperCase()}</span>
                <span className="chx-text is-small">{prize.note}</span>
              </span>
            </div>
          </div>
        )}
        <footer className="chx-foot">
          {st !== 'locked' && (
            <button type="button" data-tone="play" className="btn-pixel btn-mini" onClick={() => onPlay(picked)}>
              {st === 'done' ? 'JOGAR DE NOVO' : 'JOGAR'}
            </button>
          )}
          {st === 'done' && prize.hand && (
            <button type="button" data-tone="brass" className="btn-pixel btn-mini" onClick={() => saveEquippedFrame(handOn ? null : prize.hand)} aria-pressed={handOn}>
              {handOn ? 'TIRAR DA MÃO' : 'NA MÃO'}
            </button>
          )}
          {st === 'done' && prize.portrait && (
            <button
              type="button"
              data-tone="brass"
              className="btn-pixel btn-mini"
              aria-pressed={profile.equippedFrameLevel === prize.portrait.level}
              onClick={() => updateOnlineProfile({ equippedFrameLevel: profile.equippedFrameLevel === prize.portrait.level ? 0 : prize.portrait.level })}
            >
              {profile.equippedFrameLevel === prize.portrait.level ? 'TIRAR DO RETRATO' : 'NO RETRATO'}
            </button>
          )}
          {st === 'done' && prize.kind === 'pedra' && (
            <button type="button" data-tone="brass" className="btn-pixel btn-mini" onClick={() => updateOnlineProfile({ equippedTileSkin: skinOn ? null : prize.skin })} aria-pressed={skinOn}>
              {skinOn ? 'TIRAR PEDRA' : 'USAR PEDRA'}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
