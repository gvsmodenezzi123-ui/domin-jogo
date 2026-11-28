import { TileSkinContext } from '../components/tileSkin.js';
import { useOnlineProfile } from './onlineProfile.js';

/**
 * Versão 2.52: as pedras das mesas online. A pedra comprada na vendinha (e equipada) vale por
 * cima da escolha das OPÇÕES (marfim, ébano ou prata); sem pedra comprada, fica a das opções.
 */
export default function OnlineSkin({ fallback = 'bone', children }) {
  const profile = useOnlineProfile();
  return <TileSkinContext.Provider value={profile.equippedTileSkin ?? fallback}>{children}</TileSkinContext.Provider>;
}
