import { TileSkinContext } from '../components/tileSkin.js';
import { useSyncExternalStore } from 'react';
import { isBlackTilesUnlocked, isSilverTilesUnlocked, subscribeMeta } from '../engine/meta.js';
import { useOnlineProfile } from './onlineProfile.js';

/**
 * Versão 2.52: as pedras das mesas online (versão 3.0: e de todos os modos). A pedra comprada na vendinha (e equipada) vale por
 * cima da escolha das OPÇÕES (marfim, ébano ou prata); sem pedra comprada, fica a das opções.
 */
export default function OnlineSkin({ fallback = 'bone', keepSpecial = false, children }) {
  const profile = useOnlineProfile();
  // versão 3.0: na campanha a pedra comprada também vale, menos nos modos que já trocam a pedra
  // (Peças Pretas e Prateadas: a pedra é parte do modo)
  // versão 3.4: as Pretas só depois de zerar a campanha; as Prateadas, depois de zerar no difícil
  const black = useSyncExternalStore(subscribeMeta, isBlackTilesUnlocked, () => false);
  const silver = useSyncExternalStore(subscribeMeta, isSilverTilesUnlocked, () => false);
  const eq = profile.equippedTileSkin;
  const own = (eq === 'onyx' && !black) || (eq === 'silver' && !silver) ? null : eq;
  const value = keepSpecial && fallback !== 'bone' ? fallback : (own ?? fallback);
  return <TileSkinContext.Provider value={value}>{children}</TileSkinContext.Provider>;
}
