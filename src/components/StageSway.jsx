import { useLayoutEffect, useRef } from 'react';
import { novoSway } from './art/novoBacks.js';
import { mountSway } from './art/roomSway.js';

/**
 * Versão 4.1: as peças que mexem por cima de um fundo pronto das telas (os lampiões, a lâmpada,
 * o neon, a TV, a planta, o toldo), na escala do fundo: 1 pixel da imagem = 1 unidade da caixa.
 */
export default function StageSway({ image }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const host = ref.current;
    const layers = image ? novoSway(image) : null;
    if (!host || !layers) return undefined;
    const any = layers.top ?? layers.bottom ?? layers.swing ?? layers.glow ?? layers.flame;
    return mountSway(host, layers, 0, any?.width ?? 2000, 1, 1);
  }, [image]);
  return <div ref={ref} className="stage-sway" aria-hidden="true" />;
}
