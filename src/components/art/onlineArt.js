import { BADGE_PX, CHIP_PX, COIN_PX, FRAME_PX } from './onlinePx.js';

/**
 * Versão 2.51: as peças do perfil online (tools/online/onlinekit.py) viram variáveis de CSS na
 * raiz: `--of-5` … `--of-50` (as molduras), `--chip-<mesa>` (as fichas da aposta), `--ol-coin` e
 * `--ol-badge`. Valem nos dois visuais (o online é um só).
 */
export function installOnlineArt() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  for (const [level, url] of Object.entries(FRAME_PX)) root.setProperty(`--of-${level}`, `url(${url})`);
  for (const [id, url] of Object.entries(CHIP_PX)) root.setProperty(`--chip-${id}`, `url(${url})`);
  root.setProperty('--ol-coin', `url(${COIN_PX})`);
  root.setProperty('--ol-badge', `url(${BADGE_PX})`);
}
