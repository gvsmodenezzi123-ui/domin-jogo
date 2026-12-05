import { useEffect, useRef } from 'react';

/** Versão 4.1: um quadro RGBA num <canvas> (pixel art: o CSS amplia sem borrar). */
export default function PixCanvas({ img, w, h, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !img) return;
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    cv.getContext('2d')?.putImageData(new ImageData(img, w, h), 0, 0);
  }, [img, w, h]);
  return <canvas ref={ref} width={w} height={h} className={`pix-canvas ${className}`} aria-hidden="true" />;
}
