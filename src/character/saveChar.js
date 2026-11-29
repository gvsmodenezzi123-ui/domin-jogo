/**
 * Versão 4.0: guarda o personagem novo na conta e já põe os quadros dele para desenhar (o busto
 * fino do espelho vira o primeiro quadro; o resto vai em segundo plano: o corpo sentado e os
 * emotes, para a mesa online).
 */
import { updateOnlineProfile } from '../pvp/onlineProfile.js';
import { prepareChar, seedFront, setOwnChar } from './charRender.js';

export function saveMyChar(code, front = null) {
  if (front) seedFront(code, front);
  setOwnChar(code);
  updateOnlineProfile({ char: code });
  prepareChar(code, ['front', 'side', 'frontG', 'sideG'], 2);
}
