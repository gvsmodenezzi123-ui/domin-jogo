import { RARITY_LABEL } from '../engine/playerProgression.js';

/**
 * Versão 4.1: a plaquinha da raridade das pedras, das molduras e das roupas (COMUM, RARA, ÉPICA,
 * LENDÁRIA e ÚNICA), com a cor de cada uma; a lendária e a única brilham.
 */
export default function RarityTag({ rarity, className = '' }) {
  if (!rarity) return null;
  return <span className={`rtag rtag-${rarity} font-pixel ${className}`}>{RARITY_LABEL[rarity] ?? rarity}</span>;
}
