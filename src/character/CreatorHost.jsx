/**
 * Versão 4.0: o provador aberto por cima de qualquer tela (editar o personagem pelo perfil).
 */
import { lazy, Suspense } from 'react';
import { sound } from '../engine/audioSynth.js';
import { getOnlineProfile } from '../pvp/onlineProfile.js';
import { closeCreator, useCreatorOpen } from './creatorStore.js';
import { saveMyChar } from './saveChar.js';

const CharacterCreator = lazy(() => import('./CharacterCreator.jsx'));

export default function CreatorHost() {
  const open = useCreatorOpen();
  if (!open) return null;
  const tap = () => {
    sound.init();
    sound.playClick();
  };
  return (
    <Suspense fallback={<div className="prov-root" />}>
      <CharacterCreator
        initial={getOnlineProfile().char}
        onTap={tap}
        onCancel={closeCreator}
        onDone={(code, front) => {
          saveMyChar(code, front);
          sound.playChime?.();
          closeCreator();
        }}
      />
    </Suspense>
  );
}
