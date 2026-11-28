import { TileSkinContext } from '../components/tileSkin.js';
import { useOnlineProfile } from './onlineProfile.js';

/**
 * Versão 2.52: as pedras das mesas online (versão 3.0: e de todos os modos). A pedra comprada na vendinha (e equipada) vale por
 * cima da escolha das OPÇÕES (marfim, ébano ou prata); sem pedra comprada, fica a das opções.
 */
export default function OnlineSkin({ fallback = 'bone', keepSpecial = false, children }) {
  const profile = useOnlineProfile();
  // versão 3.0: na campanha a pedra comprada também vale, menos nos modos que já trocam a pedra
  // (Peças Pretas e Prateadas: a pedra é parte do modo)
  const value = keepSpecial && fallback !== 'bone' ? fallback : (profile.equippedTileSkin ?? fallback);
  return <TileSkinContext.Provider value={value}>{children}</TileSkinContext.Provider>;
}
