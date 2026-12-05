// Versão 4.1: as fachadas com acabamento (as casas não ficam mais chapadas). A geometria: a cimalha
// em dois degraus saindo da parede (faz sombra embaixo), a janela recuada com o peitoril saindo, as
// folhas da janela abertas, a porta funda com a soleira e o barrado no pé da parede. A pintura: o
// reboco com manchas e emendas, a umidade subindo do chão, o escorrido debaixo dos peitoris e umas
// trincas finas.
import { add } from '../kit.mjs';
import { sdRoundBox, smax } from '../sdf.mjs';
import { hash2, nudge } from './decals.mjs';

/**
 * A fachada de uma casa (a parede da frente em z = `fz`), de `x0` a `x1`, do alto `top` ao chão
 * `floor`. `m`: { wall, trim, glass, frame, door, shutter, base, iron }. `wins`: [[x, y], ...]
 * (o meio de cada janela), `door`: x da porta (ou null), `balcony`: as janelas com sacada.
 */
export function facade(x, y, z, { x0, x1, top, floor, fz, depth = 20, m, wins = [], door = null, balcony = [], seed = 1 }) {
  const cx = (x0 + x1) / 2;
  const hw = (x1 - x0) / 2;
  // a parede, com os buracos das janelas e da porta (recuados 3)
  let wall = sdRoundBox(x, y, z, cx, (top + floor) / 2, fz - depth / 2, hw, (floor - top) / 2, depth / 2, 0.5);
  for (const [wx, wy] of wins) wall = smax(wall, -sdRoundBox(x, y, z, wx, wy, fz, 10, 12, 3, 0.4), 0.4);
  if (door != null) wall = smax(wall, -sdRoundBox(x, y, z, door, floor - 21, fz, 12, 21, 2.2, 0.4), 0.4);
  add(wall, m.wall);
  // a cimalha: dois degraus saindo da parede (o de cima mais largo)
  add(sdRoundBox(x, y, z, cx, top + 1, fz + 1.5, hw + 2, 2.6, 3.5, 0.5), m.trim);
  add(sdRoundBox(x, y, z, cx, top + 6, fz + 0.5, hw + 0.5, 1.6, 2, 0.4), m.trim);
  // o barrado no pé da parede
  add(sdRoundBox(x, y, z, cx, floor - 7, fz + 0.4, hw, 7, 1.4, 0.4), m.base);
  wins.forEach(([wx, wy], i) => {
    // o vidro lá no fundo, o caixilho e a cruz
    add(sdRoundBox(x, y, z, wx, wy, fz - 3, 10, 12, 0.6, 0.2), m.glass);
    add(smax(sdRoundBox(x, y, z, wx, wy, fz - 2.2, 10, 12, 0.6, 0.2), -sdRoundBox(x, y, z, wx, wy, fz - 2.2, 8.6, 10.6, 2, 0.2), 0.2), m.frame);
    add(sdRoundBox(x, y, z, wx, wy, fz - 2.2, 0.7, 11, 0.6, 0.2), m.frame);
    // a moldura em volta, o peitoril saindo (faz sombra na parede) e a verga
    add(smax(sdRoundBox(x, y, z, wx, wy, fz + 0.6, 13, 15, 0.9, 0.4), -sdRoundBox(x, y, z, wx, wy, fz + 0.6, 10, 12, 2, 0.3), 0.3), m.trim);
    add(sdRoundBox(x, y, z, wx, wy + 15.5, fz + 2.2, 15, 1.4, 2.6, 0.4), m.trim);
    // as folhas abertas, uma de cada lado
    if (hash2(seed, i) > 0.35) for (const s of [-1, 1]) add(sdRoundBox(x, y, z, wx + s * 19, wy, fz + 1.4, 5.2, 12, 0.8, 0.3), m.shutter);
    // a sacadinha de ferro
    if (balcony.includes(i) && m.iron) {
      add(sdRoundBox(x, y, z, wx, wy + 17, fz + 5, 17, 1.2, 5, 0.3), m.trim);
      add(sdRoundBox(x, y, z, wx, wy + 6, fz + 9.4, 17, 0.6, 0.6, 0.2), m.iron);
      for (let k = -16; k <= 16; k += 4) add(sdRoundBox(x, y, z, wx + k, wy + 11, fz + 9.4, 0.5, 5, 0.5, 0.1), m.iron);
    }
  });
  if (door != null) {
    add(sdRoundBox(x, y, z, door, floor - 21, fz - 1.6, 12, 21, 0.8, 0.3), m.door);
    // as almofadas da porta
    for (const [dx, dy] of [[-5.5, -30], [5.5, -30], [-5.5, -12], [5.5, -12]]) add(sdRoundBox(x, y, z, door + dx, floor + dy, fz - 0.9, 4, dy < -20 ? 6 : 8, 0.5, 0.4), m.door);
        add(smax(sdRoundBox(x, y, z, door, floor - 22, fz + 0.6, 15, 23, 0.9, 0.4), -sdRoundBox(x, y, z, door, floor - 21, fz + 0.6, 12, 21.5, 2, 0.3), 0.3), m.trim);
    // a soleira, um degrau saindo
    add(sdRoundBox(x, y, z, door, floor - 1.6, fz + 3, 16, 1.6, 4, 0.4), m.base);
  }
}

/**
 * A pintura do reboco nos materiais `walls`: manchas largas, a umidade subindo do pé da parede
 * (`floor`), o escorrido debaixo dos peitoris (onde o material de cima é `trim`) e umas trincas.
 */
export function plaster(ctx, walls, { floor, trim = null, seed = 3 }) {
  const { W, H, mat } = ctx;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const p = y * W + x;
      if (!walls.has(mat[p])) continue;
      // manchas largas do reboco (dois tamanhos de ruído)
      const n = hash2(Math.floor(x / 9) + seed, Math.floor(y / 7)) * 0.6 + hash2(Math.floor(x / 23), Math.floor(y / 17) + seed) * 0.4;
      if (n > 0.78) nudge(ctx, p, -0.5, true, x, y);
      else if (n < 0.16) nudge(ctx, p, 0.5, true, x, y);
      // a umidade: o pé da parede mais escuro, subindo em ondas
      const rise = 16 + Math.sin(x * 0.09 + seed) * 4 + Math.sin(x * 0.031) * 3;
      const d = floor - y;
      if (d >= 0 && d < rise) nudge(ctx, p, d < rise * 0.5 ? -1 : -0.5, d >= rise * 0.5, x, y);
    }
  // o escorrido debaixo de cada peitoril: listras finas e curtas, pontilhadas
  if (trim)
    for (let y = 1; y < H; y += 1)
      for (let x = 0; x < W; x += 1) {
        const p = y * W + x;
        if (mat[p] !== trim || !walls.has(mat[p + W] ?? -1)) continue;
        if (hash2(x, seed) < 0.78) continue;
        const len = 4 + Math.floor(hash2(x, y) * 10);
        for (let k = 1; k <= len; k += 1) {
          const q = p + k * W;
          if (q >= W * H || !walls.has(mat[q])) break;
          if (k < len * 0.6 || (k + x) % 2) nudge(ctx, q, -1);
        }
      }
  // umas trincas finas, em zigue-zague
  for (let i = 0; i < 40; i += 1) {
    let x = Math.floor(hash2(i, seed + 7) * W);
    let y = Math.floor(hash2(seed + 9, i) * H);
    const p0 = y * W + x;
    if (!walls.has(mat[p0])) continue;
    const len = 5 + Math.floor(hash2(i, i) * 9);
    for (let k = 0; k < len; k += 1) {
      const p = y * W + x;
      if (p < 0 || p >= W * H || !walls.has(mat[p])) break;
      nudge(ctx, p, -2);
      y += 1;
      x += hash2(i, k) < 0.33 ? -1 : hash2(i, k) > 0.66 ? 1 : 0;
    }
  }
}
