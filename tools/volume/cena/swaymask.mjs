// node swaymask.mjs <sala> <mascara.png> — versão 4.1: a máscara do que balança na sala (as copas
// das árvores, as palmas dos coqueiros, as bandeirinhas, as lonas): o material de cada pixel, num
// render rápido (1×), vira branco onde é de balançar. `sway.py` recorta da sala pronta essas cores
// e grava a camada que o jogo balança devagar por cima da sala.
import { writeFileSync } from 'node:fs';
import { encodePNG } from '../png.mjs';
import { renderScene } from './render.mjs';
import { pixelPass } from './pixelpass.mjs';

import { swayMats } from './swayset.mjs';
const [room, out] = process.argv.slice(2);
const R = await import(room.startsWith('novo/') ? `./${room}.mjs` : `./rooms/${room}.mjs`);
const sets = swayMats(room, R.S);
const WR = R.WR ?? R.W;
const res = renderScene({ W: WR, H: R.H, ox: R.OX ?? 0, shadowStart: R.SHADOW_START ?? 0.6, normalOffset: R.NORMAL_OFFSET ?? 0.4, scene: R.scene, shade: R.shade, cam: R.CAM, lights: [], amb: [1, 1, 1], emissive: R.EMISSIVE, contact: 0 }, 1);
const ctx = pixelPass(res, { W: WR, H: R.H, emissive: R.EMISSIVE, ...R.PIXEL });
const img = new Uint8ClampedArray(WR * R.H * 4);
let n = 0;
for (let i = 0; i < WR * R.H; i += 1)
  {
    // a cor diz o jeito: vermelho preso em cima, verde preso embaixo, azul o fogo
    const m = ctx.mat[i];
    const c = sets.top.has(m) ? [255, 0, 0, 255] : sets.bottom.has(m) ? [0, 255, 0, 255] : sets.flame.has(m) ? [0, 0, 255, 255] : sets.swing.has(m) ? [255, 255, 0, 255] : sets.glow.has(m) ? [0, 255, 255, 255] : null;
    if (c) {
      img.set(c, i * 4);
      n += 1;
    }
  }
writeFileSync(out, encodePNG(WR, R.H, img));
console.log(room, 'balança', n, 'px');
