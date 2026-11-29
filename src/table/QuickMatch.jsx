import { useEffect, useState } from 'react';
import { botProfile } from '../engine/playerProgression.js';
import { sound } from '../engine/audioSynth.js';
import { mapOf } from '../data/tableMaps.js';
import { getOnlineProfile, myFace } from '../pvp/onlineProfile.js';
import { TABLE_FACES } from './seats.js';
import { RIVALS as RIVAL_DATA } from '../data/rivals.js';
import { LocalTable } from './TablePreview.jsx';

/** Quem senta com você na partida rápida (com nível e moldura, como no online). */
const RIVALS = [
  { id: 's1', name: 'Neide', face: 'neide' },
  { id: 's2', name: 'Baiano', face: 'baiano' },
  { id: 's3', name: 'Sofia', face: 'sofia' },
  { id: 's4', name: 'Zeca', face: 'zeca' },
];

/**
 * Versão 3.0: a PARTIDA RÁPIDA (libera no NV 5). O dominó clássico, sem talismã, sem pedra
 * aprimorada, sem mapa e sem loja: você e os bots na mesa do boteco (2 a 5 cadeiras; com 2 ou
 * 3, 7 pedras e o resto no dorme; com 4, 7 pedras e sem dorme; com 5, 5 pedras e 3 no dorme).
 * A partida vale 3 corações; o pódio paga a conta (XP e moedas).
 */
export default function QuickMatch({ players = 2, onExit, muted, onToggleMute }) {
  const [game] = useState(() => {
    // versão 4.0: você senta com o seu personagem do criador
    const me = myFace();
    const free = TABLE_FACES.filter((f) => f !== me && !RIVALS.some((r) => r.face === f));
    // (o bot com o seu rosto troca de rosto e de nome: senta outro personagem do boteco)
    const swap = (b) => (b.face === me && free[0] ? { ...b, face: free[0], name: String(RIVAL_DATA[free[0]]?.name ?? free[0]).split(' ')[0] } : b);
    const bots = RIVALS.slice(0, Math.min(5, Math.max(2, players)) - 1).map((b) => {
      const s = swap(b);
      return { ...s, bot: true, ready: true, ...botProfile(s.name) };
    });
    const p = getOnlineProfile();
    return {
      seats: [{ id: 's0', name: 'Você', face: me, char: p.char ?? null, level: p.level, frame: p.equippedFrameLevel }, ...bots],
      seed: (Date.now() & 0xffffff) >>> 0,
      key: Date.now().toString(36),
    };
  });
  useEffect(() => {
    sound.init();
    sound.playTrack?.(mapOf('boteco').music);
  }, []);
  return (
    <LocalTable
      seats={game.seats}
      seed={game.seed}
      hearts={3}
      rule="todos"
      map="boteco"
      onLeave={onExit}
      onMenu={onExit}
      muted={muted}
      onToggleMute={onToggleMute}
      reward={{ kind: 'quick', key: game.key }}
    />
  );
}
