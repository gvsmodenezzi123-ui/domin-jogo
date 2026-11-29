/**
 * Versão 4.0: o fundo do provador (a salinha dos fundos do boteco onde a cara nova se arruma),
 * pintado em pixel art no palco deitado (500 × 225 e a sobra de 24 × 44 de cada lado: 548 × 313,
 * cada pixel vira 2 unidades). O papel de parede vinho adamascado com a luz quente de cima, o
 * varal de lâmpadas, a cortina de veludo nas pontas, os chapéus pendurados, o lambri de madeira
 * com o friso de latão e o assoalho.
 */
import { paintKit } from '../components/art/botecoScene.js';

const { buffer, hex } = paintKit;
export const PROV_PAD = Object.freeze({ x: 24, y: 44 });
const W = 500 + PROV_PAD.x * 2;
const H = 225 + PROV_PAD.y * 2;

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const bayer4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x, y) => bayer4[y & 3][x & 3] / 16;

export function paintProvadorBack() {
  const b = buffer(W, H);
  const r = rng(40);
  const RAIL = PROV_PAD.y + 150; // o friso de latão
  const FLOOR = PROV_PAD.y + 206; // onde começa o assoalho
  const wallA = hex('#5a1626');
  const wallB = hex('#3a0c18');
  const wallDeep = hex('#1e060c');
  const damask = hex('#2c0812');
  const damaskHi = hex('#7a2236');
  // ---------------------------------------------------------------- o papel de parede
  for (let y = 0; y < RAIL; y += 1) {
    for (let x = 0; x < W; x += 1) {
      // listras largas em dois tons e a luz de cima (o varal) caindo
      const stripe = Math.floor((x + 6) / 22) % 2;
      let c = stripe ? wallA : wallB;
      const light = Math.max(0, 1 - Math.abs(x - W / 2) / (W * 0.62)) * 0.25 + Math.max(0, 1 - y / RAIL) * 0.12;
      c = mix(c, [255, 196, 130], light * 0.35);
      // o adamascado: o losango com a flor no meio, de 22 × 30
      const lx = (((x + 6) % 22) + 22) % 22 - 11;
      const ly = ((((y - 8) % 30) + 30) % 30) - 15;
      const dia = Math.abs(lx) / 10 + Math.abs(ly) / 14;
      const petal = Math.abs(Math.hypot(lx * 1.3, ly) - 5) < 1 && Math.abs(lx) + Math.abs(ly) > 3;
      if ((dia > 0.92 && dia < 1.04) || petal) c = stripe ? mix(c, damask, 0.55) : mix(c, damask, 0.4);
      if (Math.abs(lx) < 1 && Math.abs(ly) < 1) c = mix(c, damaskHi, 0.6);
      // a sombra perto do teto e o escuro das pontas
      if (y < PROV_PAD.y + 10) c = mix(c, wallDeep, (1 - y / (PROV_PAD.y + 10)) * 0.75);
      const side = Math.min(x, W - 1 - x) / 70;
      if (side < 1) c = mix(c, wallDeep, (1 - side) * 0.55);
      if (dither(x, y) < 0.08) c = mix(c, [0, 0, 0], 0.08);
      b.put(x, y, c);
    }
  }
  // as manchas de umidade descendo
  for (let i = 0; i < 26; i += 1) {
    const x = Math.floor(r() * W);
    const y0 = Math.floor(PROV_PAD.y + r() * 40);
    const len = 8 + Math.floor(r() * 30);
    for (let k = 0; k < len; k += 1) if (r() < 0.75 * (1 - k / len)) b.put(x + (k % 7 === 0 ? 1 : 0), y0 + k, [0, 0, 0], 0.12);
  }
  // ---------------------------------------------------------------- o friso e o lambri
  for (let x = 0; x < W; x += 1) {
    b.put(x, RAIL - 2, hex('#2a1406'));
    b.put(x, RAIL - 1, hex('#e8c06a'));
    b.put(x, RAIL, hex('#c9962e'));
    b.put(x, RAIL + 1, hex('#8a5a14'));
    b.put(x, RAIL + 2, hex('#2a1406'));
  }
  const woodA = hex('#5a341a');
  const woodB = hex('#4a2a14');
  const woodDk = hex('#24120a');
  for (let y = RAIL + 3; y < FLOOR; y += 1) {
    for (let x = 0; x < W; x += 1) {
      // as almofadas do lambri: retângulos de 46 de largura com o chanfro
      const px = ((x % 50) + 50) % 50;
      const py = y - (RAIL + 3);
      const inPanel = px > 4 && px < 46 && py > 6 && py < FLOOR - RAIL - 12;
      let c = Math.sin(x * 0.7 + Math.sin(y * 0.2) * 2) > 0.8 ? woodB : woodA;
      if (inPanel) {
        c = mix(c, woodB, 0.4);
        if (px === 5 || py === 7) c = hex('#7a4a24');
        if (px === 45 || py === FLOOR - RAIL - 13) c = woodDk;
      }
      const side = Math.min(x, W - 1 - x) / 70;
      if (side < 1) c = mix(c, [10, 5, 3], (1 - side) * 0.5);
      c = mix(c, [255, 190, 120], Math.max(0, 1 - Math.abs(x - W / 2) / (W * 0.6)) * 0.12);
      b.put(x, y, c);
    }
  }
  // ---------------------------------------------------------------- o assoalho
  for (let y = FLOOR; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const row = Math.floor((y - FLOOR) / 7);
      const seam = (y - FLOOR) % 7 === 0 || ((x + row * 37) % 64) === 0;
      let c = row % 2 ? hex('#3a2010') : hex('#432614');
      if (seam) c = hex('#1a0c06');
      c = mix(c, [0, 0, 0], Math.min(0.5, (y - FLOOR) / 140));
      b.put(x, y, c);
    }
  }
  for (let x = 0; x < W; x += 1) b.put(x, FLOOR - 1, hex('#1a0c06'));
  // ---------------------------------------------------------------- o varal de lâmpadas
  const sag = (x) => PROV_PAD.y + 8 + Math.sin((x / W) * Math.PI) * 10;
  for (let x = 0; x < W; x += 1) b.put(x, Math.round(sag(x)), hex('#1a120c'));
  for (let x = 14; x < W; x += 26) {
    const y = Math.round(sag(x));
    // o halo, o soquete e a lâmpada
    for (let dy = -10; dy <= 12; dy += 1)
      for (let dx = -10; dx <= 10; dx += 1) {
        const d = Math.hypot(dx, dy - 4) / 11;
        if (d < 1) b.put(x + dx, y + dy, [255, 206, 120], (1 - d) * 0.22);
      }
    b.rect(x - 1, y + 1, 3, 2, hex('#2a2a2a'));
    b.rect(x - 1, y + 3, 3, 3, hex('#ffe9a8'));
    b.put(x, y + 4, hex('#fffbe8'));
  }
  // ---------------------------------------------------------------- as cortinas de veludo nas pontas
  const velvet = hex('#6a0c18');
  const velvetHi = hex('#a82030');
  const velvetDk = hex('#2a0408');
  for (const side of [0, 1]) {
    const w0 = 34;
    for (let y = 0; y < FLOOR + 6; y += 1) {
      // a barra de cima e o franzido; embaixo, a curva do amarrado
      const tie = y > RAIL - 30 && y < RAIL - 18;
      const width = y < RAIL - 24 ? w0 : w0 - Math.round(Math.sin(((y - (RAIL - 24)) / (FLOOR - RAIL + 30)) * Math.PI) * 10);
      for (let k = 0; k < width; k += 1) {
        const x = side ? W - 1 - k : k;
        const fold = Math.sin(k * 0.55 + y * 0.01);
        let c = fold > 0.4 ? velvetHi : fold < -0.5 ? velvetDk : velvet;
        if (k === width - 1) c = velvetDk;
        if (tie) c = (y - (RAIL - 30)) % 4 < 2 ? hex('#e8c06a') : hex('#8a5a14');
        b.put(x, y, c);
      }
    }
  }
  // ---------------------------------------------------------------- os ganchos com chapéus (lá em cima)
  const hats = [
    { x: 64, c: '#3a2a1a', band: '#b8261c' },
    { x: 452, c: '#e8dcc0', band: '#2a1a10' },
    { x: 488, c: '#2a2a2e', band: '#c9962e' },
  ];
  for (const h of hats) {
    const y = PROV_PAD.y + 28;
    b.rect(h.x - 1, y - 6, 2, 6, hex('#8a8a8a'));
    b.rect(h.x - 10, y, 20, 3, hex(h.c));
    b.rect(h.x - 6, y - 7, 12, 7, hex(h.c));
    b.rect(h.x - 6, y - 2, 12, 2, hex(h.band));
    b.rect(h.x - 10, y + 2, 20, 1, [0, 0, 0], 0.4);
  }
  return b;
}
