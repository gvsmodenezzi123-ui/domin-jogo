import { createContext } from 'react';

/**
 * Skin das pedras comuns da partida (Patch 0.6.3): 'bone' (osso amarelado, Peças Brancas),
 * 'onyx' (ébano preto com pips brancos, Peças Pretas) ou 'silver' (prata escovada com pips
 * vermelho-sangue, Peças Prateadas, Patch 0.9.0). O App decide pelo modo da run;
 * as pedras de grife (Ouro, Rubi, Cristal, Chumbo, Fantasma) nunca mudam.
 */
export const TileSkinContext = createContext('bone');

/** Versão 2.52: as pedras da vendinha do online (os materiais de art/tilePixels.js). */
export const SHOP_SKINS = new Set(['cobre', 'mogno', 'jade', 'madreperola', 'neon', 'marmore', 'terracota', 'vinho', 'lapis', 'gelo', 'brasa', 'lua', 'rio', 'criador', 'fenix', 'galaxia', 'raio', 'carnaval', 'abismo', 'rainha', 'aurora']);
/** Versão 4.0: as pedras dos desafios (as primeiras animadas: art/tileFx.js, sem halo). */
export const ANIMATED_SKINS = new Set(['brasa', 'lua', 'rio', 'criador', 'fenix', 'galaxia', 'raio', 'carnaval', 'abismo', 'rainha', 'aurora']);
