// Versão 4.1: abrir e fechar as camadas dos quadros prontos do elenco (paleta + RLE em base64).
const bytes = (s) => Uint8Array.from(Buffer.from(s, 'base64'));
export function decode(f) {
  const n = f.w * f.h;
  const px = new Uint8ClampedArray(n * 4);
  const keep = new Uint8Array(n);
  if (n) {
    const pal = bytes(f.p);
    const rle = bytes(f.d);
    let o = 0;
    for (let i = 0; i < rle.length; ) {
      const run = rle[i];
      let idx = rle[i + 1];
      i += 2;
      if (f.i === 2) {
        idx = (idx << 8) | rle[i];
        i += 1;
      }
      for (let k = 0; k < run; k += 1) {
        if (idx === 1) keep[o] = 1;
        else if (idx > 1) px.set(pal.subarray(idx * 4, idx * 4 + 4), o * 4);
        o += 1;
      }
    }
  }
  return { src: f, x: f.x ?? 0, y: f.y ?? 0, w: f.w, h: f.h, px, keep, dirty: false };
}
export function encode(L) {
  const pal = new Map([
    ['t', 0],
    ['k', 1],
  ]);
  const n = L.w * L.h;
  const idx = new Uint16Array(n);
  for (let s = 0; s < n; s += 1) {
    let key = 't';
    if (L.keep[s]) key = 'k';
    else if (L.px[s * 4 + 3]) key = `${L.px[s * 4]},${L.px[s * 4 + 1]},${L.px[s * 4 + 2]},${L.px[s * 4 + 3]}`;
    if (!pal.has(key)) pal.set(key, pal.size);
    idx[s] = pal.get(key);
  }
  const wide = pal.size > 255;
  const out = [];
  for (let p = 0; p < n; ) {
    let r = 1;
    while (p + r < n && idx[p + r] === idx[p] && r < 255) r += 1;
    out.push(r);
    if (wide) out.push(idx[p] >> 8, idx[p] & 255);
    else out.push(idx[p]);
    p += r;
  }
  const palBytes = [];
  for (const k of pal.keys()) palBytes.push(...(k === 't' || k === 'k' ? [0, 0, 0, 0] : k.split(',').map(Number)));
  return { ...L.src, i: wide ? 2 : 1, p: Buffer.from(palBytes).toString('base64'), d: Buffer.from(out).toString('base64') };
}

