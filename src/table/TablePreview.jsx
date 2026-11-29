import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mapOf } from '../data/tableMaps.js';
import { sound } from '../engine/audioSynth.js';
import TableLobby, { TableRules } from './TableLobby.jsx';
import TableScreen from './TableScreen.jsx';
import { TABLE_FACES, tableNote } from './seats.js';
import { useLocalTable } from './useLocalTable.js';
import { EMOTE_MS, botReactions, emoteReady, pushEmote } from './emotes.js';
import { botProfile } from '../engine/onlineProgression.js';
import { myFace as myFaceOf, useOnlineProfile } from '../pvp/onlineProfile.js';
import { setPhotoUse, usePhoto, usePhotoUse, useRawPhoto } from '../pvp/profilePhoto.js';
import { SeatPhotoContext } from './seatPhotos.js';

/** Quem senta nas cadeiras de bot da mesa local (versão 2.51: com nível e moldura, sem prêmio). */
const BOTS = Object.freeze(
  [
    { id: 's1', name: 'Neide', face: 'neide', bot: true, ready: true },
    { id: 's2', name: 'Baiano', face: 'baiano', bot: true, ready: true },
    { id: 's3', name: 'Sofia', face: 'sofia', bot: true, ready: true },
    // versão 2.33: o quinto da roda de 5
    { id: 's4', name: 'Zeca', face: 'zeca', bot: true, ready: true },
  ].map((b) => ({ ...b, ...botProfile(b.name) })),
);

/** A semente e a chave de uma partida nova (o relógio fica fora do desenho da tela). */
function newGame() {
  const now = Date.now();
  return { seed: (now & 0xffffff) >>> 0, key: now };
}

/**
 * A mesa local (o motor da roda com bots). Versão 3.0: exportada para a PARTIDA RÁPIDA, que
 * passa `reward` (o pódio paga a conta) e `onMenu` (o menu da mesa volta ao título).
 */
export function LocalTable({ seats, seed, hearts, rule, teams = false, scoring = 'coracoes', map = null, onLeave, onMenu = null, muted, onToggleMute, reward = null }) {
  const rules = useMemo(() => ({ batida: rule, teams, scoring }), [rule, teams, scoring]);
  const { state, view, clock, act, nextRound, rematch } = useLocalTable({ seats, seed, hearts, coins: 100, rules, turnSec: 30 });
  // versão 2.33: os emotes no treino (os seus e, no fim da rodada, os dos bots de vez em quando)
  const [emotes, setEmotes] = useState({});
  const emoteN = useRef(0);
  // versão 3.8: a sua foto do perfil na sua cadeira (s0), se você usa foto
  const myPhoto = usePhoto();
  const photos = useMemo(() => (myPhoto ? { s0: myPhoto } : null), [myPhoto]);
  const lastSent = useRef(null);
  const showEmote = useCallback((seat, id) => {
    emoteN.current += 1;
    const key = emoteN.current;
    setEmotes((feed) => pushEmote(feed, seat, id, key));
  }, []);
  const sendEmote = useCallback(
    (id) => {
      const now = Date.now();
      if (!emoteReady(lastSent.current, now)) return;
      lastSent.current = now;
      showEmote('s0', id);
    },
    [showEmote],
  );
  // (para conferir o visual: `dispatchEvent(new CustomEvent('buxaria-emote', { detail: { seat, id } }))`)
  useEffect(() => {
    const onEmote = (e) => showEmote(e.detail?.seat, e.detail?.id);
    window.addEventListener('buxaria-emote', onEmote);
    return () => window.removeEventListener('buxaria-emote', onEmote);
  }, [showEmote]);
  const roundResult = state.phase === 'roundOver' || state.phase === 'matchOver' ? state.result : null;
  const seatsRef = useRef(state.seats);
  useEffect(() => {
    seatsRef.current = state.seats;
  }, [state.seats]);
  useEffect(() => {
    if (!roundResult) return undefined;
    const ids = botReactions(roundResult, seatsRef.current).map((r, i) => setTimeout(() => showEmote(r.seat, r.emote), 900 + i * EMOTE_MS * 0.6));
    return () => ids.forEach(clearTimeout);
  }, [roundResult, showEmote]);
  return (
    <SeatPhotoContext.Provider value={photos}>
    <TableScreen
      emotes={emotes}
      onEmote={sendEmote}
      view={view}
      map={map}
      me="s0"
      clock={clock}
      onIntent={act}
      onNextRound={nextRound}
      onRematch={rematch}
      onLeave={onLeave}
      onMenu={onMenu ?? onLeave}
      reward={reward}
      muted={muted}
      onToggleMute={onToggleMute}
    />
    </SeatPhotoContext.Provider>
  );
}

/**
 * Versão 2.4: a mesa de 2 a 4 com bots, sem internet (o TREINAR COM BOTS do modo online, e a
 * prévia do HUD). A mesa online troca os bots por pessoas.
 */
export default function TablePreview({ onExit = null, muted: mutedProp, onToggleMute: toggleProp, onTrack = null }) {
  const [config, setConfig] = useState({ seats: 4, batida: 'todos', hearts: 5, turn: 30, teams: false, scoring: 'coracoes', map: 'boteco' });
  // versão 2.13: a trilha da sala escolhida (o modo online toca)
  const track = mapOf(config.map).music;
  useEffect(() => onTrack?.(track), [onTrack, track]);
  // versão 4.0: você senta com o seu personagem do criador (nada de escolher rosto aqui)
  const profile = useOnlineProfile();
  const myFace = myFaceOf();
  const myChar = profile.char ?? null;
  const rawPhoto = useRawPhoto();
  const photoUse = usePhotoUse();
  // versão 2.13: no treino, você escolhe a cadeira (os bots trocam de lugar com você)
  const [myPlace, setMyPlace] = useState(0);
  const [game, setGame] = useState(null);
  const [mutedLocal, setMutedLocal] = useState(() => Boolean(sound.isMuted));
  const muted = mutedProp ?? mutedLocal;

  /** As cadeiras na ordem da mesa, com você na posição escolhida. */
  const arrange = (n) => {
    // versão 2.51: o bot com o mesmo rosto que o seu troca por um rosto livre
    const free = TABLE_FACES.filter((f) => f !== myFace && !BOTS.some((b) => b.face === f));
    const out = BOTS.slice(0, n - 1).map((b) => (b.face === myFace ? { ...b, face: free[0] ?? b.face } : b));
    out.splice(Math.min(myPlace, n - 1), 0, { id: 's0', name: 'Você', face: myFace, char: myChar, ready: true });
    return out;
  };
  const start = () => {
    sound.init();
    sound.playClick();
    const seats = arrange(config.seats).map((s) => (s.id === 's0' ? { id: 's0', name: 'Você', face: myFace, char: myChar } : s));
    setGame({ seats, ...newGame() });
  };
  const toggleMute = () => {
    if (toggleProp) {
      toggleProp();
      return;
    }
    sound.init();
    setMutedLocal(sound.toggleMute());
  };

  if (game) {
    return (
      <LocalTable
        key={game.key}
        seats={game.seats}
        seed={game.seed}
        hearts={config.hearts}
        rule={config.batida}
        teams={config.seats === 4 && config.teams}
        scoring={config.scoring}
        map={config.map}
        onLeave={() => setGame(null)}
        muted={muted}
        onToggleMute={toggleMute}
      />
    );
  }
  const slots = arrange(config.seats);
  return (
    <TableLobby
      title={`MESA DE ${config.seats}${config.seats === 4 && config.teams ? ' · DUPLAS' : ''}`}
      code="TREINO COM BOTS"
      slots={slots}
      you="s0"
      myPhoto={rawPhoto}
      photoUse={photoUse}
      onPhotoUse={(mode) => {
        sound.playClick();
        setPhotoUse(mode);
      }}
      onMove={(place) => {
        sound.playClick();
        setMyPlace(place);
      }}
      options={
        <TableRules
          config={config}
          turn={false}
          onChange={(next) => {
            sound.playClick();
            setConfig(next);
          }}
        />
      }
      teams={config.seats === 4 && config.teams}
      note={tableNote(config.seats, config)}
      footer={
        <>
          <button type="button" data-tone="play" className="btn-pixel lobby-start w-full" onClick={start}>
            SENTAR E JOGAR
          </button>
          {onExit && (
            <button type="button" className="text-action lobby-back" onClick={onExit}>
              VOLTAR
            </button>
          )}
        </>
      }
    />
  );
}
