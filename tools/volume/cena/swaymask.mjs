// node swaymask.mjs <sala> <mascara.png> — versão 4.1: a máscara do que balança na sala (as copas
// das árvores, as palmas dos coqueiros, as bandeirinhas, as lonas): o material de cada pixel, num
// render rápido (1×), vira branco onde é de balançar. `sway.py` recorta da sala pronta essas cores
// e grava a camada que o jogo balança devagar por cima da sala.
import { writeFileSync } from 'node:fs';
import { encodePNG } from '../png.mjs';
import { renderScene } from './render.mjs';
import { pixelPass } from './pixelpass.mjs';

const SWAY = {
  calcada: ['LEAF', 'FLOWER'],
  praca: ['LEAF', 'LEAF_D'],
  quintal: ['LEAF', 'LEAF_D', 'MANGO', 'MANGO_R'],
  praia: ['FROND', 'FROND_D'],
  feira: ['TARP_A', 'TARP_B', 'TARP_C', 'TARP_D'],
  arraial: ['FLAG_A', 'FLAG_B', 'FLAG_C', 'FLAG_D', 'FLAG_E', 'PENNANT'],
};
const [room, out] = process.argv.slice(2);
const R = await import(`./rooms/${room}.mjs`);
const mats = new Set((SWAY[room] ?? []).map((k) => R.S[k]).filter((v) => v != null));
const WR = R.WR ?? R.W;
const res = renderScene({ W: WR, H: R.H, ox: R.OX ?? 0, scene: R.scene, shade: R.shade, cam: R.CAM, lights: [], amb: [1, 1, 1], emissive: R.EMISSIVE, contact: 0 }, 1);
const ctx = pixelPass(res, { W: WR, H: R.H, emissive: R.EMISSIVE, ...R.PIXEL });
const img = new Uint8ClampedArray(WR * R.H * 4);
let n = 0;
for (let i = 0; i < WR * R.H; i += 1)
  if (mats.has(ctx.mat[i])) {
    img.set([255, 255, 255, 255], i * 4);
    n += 1;
  }
writeFileSync(out, encodePNG(WR, R.H, img));
console.log(room, 'balança', n, 'px');
