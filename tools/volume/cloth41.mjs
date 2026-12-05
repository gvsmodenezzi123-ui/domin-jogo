// Versão 4.1: os detalhes pintados das roupas da loja (de frente e de lado): as flores da camisa
// florida, as listras do agasalho, as costuras e os zíperes da jaqueta de couro e o cifrão do cordão.
import { M, hex } from './kit.mjs';

/** `d`: { at, put, W, H, R } (o material de cada pixel, o pintor, o tamanho e as rampas). */
export function clothDecals(d, P, side = false) {
  const { at, put, W, H, R } = d;
  const o = P.outfit;
  const T = R[M.TOP];
  if (o.flowers) {
    // as flores: cinco pétalas da cor de detalhe, o miolo amarelo e a folha verde, em xadrez
    const petal = hex(o.flowers);
    const core = hex('#ffd84a');
    const leaf = hex('#2a8a3a');
    for (let gy = 96; gy < H; gy += 9)
      for (let gx = (Math.floor(gy / 9) % 2) * 5; gx < W; gx += 10) {
        if (at(gx, gy) !== M.TOP) continue;
        for (const [dx, dy] of [[0, -2], [2, 0], [0, 2], [-2, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]]) if (at(gx + dx, gy + dy) === M.TOP) put(gx + dx, gy + dy, petal, Math.abs(dx) + Math.abs(dy) === 2 ? 0.95 : 0.75);
        put(gx, gy, core);
        for (const [dx, dy] of [[3, 2], [4, 3]]) if (at(gx + dx, gy + dy) === M.TOP) put(gx + dx, gy + dy, leaf, 0.85);
      }
  }
  if (o.stars) {
    // a camisa estrelada: estrelinhas de 5 pixels e pontinhos, da cor de detalhe, espalhadas
    const c = hex(o.stars);
    for (let gy = 98; gy < H; gy += 7)
      for (let gx = (Math.floor(gy / 7) % 3) * 3; gx < W; gx += 9) {
        if (at(gx, gy) !== M.TOP) continue;
        const big = (gx * 7 + gy * 3) % 5 === 0;
        put(gx, gy, c, 1);
        if (big) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(gx + dx, gy + dy) === M.TOP) put(gx + dx, gy + dy, c, 0.8);
      }
  }
  if (o.sequins) {
    // o blazer de lantejoula: o xadrez miúdo de brilho (claro e da cor de detalhe)
    const c = hex(o.sequins);
    for (let y = 96; y < H; y += 1)
      for (let x = 0; x < W; x += 1) {
        if (at(x, y) !== M.TOP || (x + y) % 2) continue;
        const k = (x * 3 + y * 5) % 7;
        if (k === 0) put(x, y, [255, 255, 255], 0.85);
        else if (k < 3) put(x, y, c, 0.55);
      }
  }
  if (o.scales) {
    // a jaqueta de escamas: as meias-luas em fileiras, a borda escura e o brilho da cor de detalhe
    const c = hex(o.scales);
    for (let y = 96; y < H; y += 1)
      for (let x = 0; x < W; x += 1) {
        if (at(x, y) !== M.TOP) continue;
        const row = Math.floor(y / 4);
        const cx = ((x + (row % 2) * 3) % 6) - 3;
        const cy = y % 4;
        const ax = Math.abs(cx);
        // a meia-lua: a borda em arco (escura) e o brilho no miolo
        if ((cy === 3 && ax <= 1) || (cy === 2 && ax === 2) || (cy === 1 && ax === 3)) put(x, y, T[0], 0.75);
        else if (cy === 1 && ax <= 1) put(x, y, c, 0.6);
        else if (cy === 2 && ax <= 1) put(x, y, c, 0.3);
      }
  }
  if (o.track && !side) {
    // as duas listras do agasalho descendo por fora de cada manga
    const c = hex(o.track);
    for (let y = 112; y < H; y += 1) {
      let x0 = -1;
      let x1 = -1;
      for (let x = 0; x < W; x += 1) if (at(x, y) === M.TOP) {
        if (x0 < 0) x0 = x;
        x1 = x;
      }
      if (x0 < 0) continue;
      for (const x of [x0 + 2, x0 + 4, x1 - 2, x1 - 4]) if (at(x, y) === M.TOP) put(x, y, c, 0.95);
    }
  }
  if (o.track && side) {
    const c = hex(o.track);
    for (let y = 110; y < 250; y += 1) for (let x = 20; x < 150; x += 1) if (at(x, y) === M.TOP && at(x - 1, y) !== M.TOP && at(x - 2, y) !== M.TOP) for (const k of [2, 4]) if (at(x + k, y) === M.TOP) put(x + k, y, c, 0.9);
  }
  if (o.leather) {
    // as costuras (um risco escuro) e os zíperes dos bolsos
    const seam = T[0];
    const zip = R[M.SILVER] ?? R[M.GOLD];
    if (!side) {
      for (let i = 0; i < 26; i += 1) {
        for (const s of [-1, 1]) {
          const x = Math.round(88 + s * (22 - i * 0.35));
          const y = 118 + i;
          if (at(x, y) === M.TOP && i % 2 === 0) put(x, y, seam, 0.7);
        }
      }
      for (const s of [-1, 1]) for (let i = 0; i < 9; i += 1) {
        const x = Math.round(88 + s * (10 + i * 0.6));
        const y = 150 + i;
        if (at(x, y) === M.TOP) put(x, y, zip[i % 2 ? 4 : 2], 0.95);
      }
    } else {
      for (let y = 120; y < 230; y += 2) for (let x = 20; x < 150; x += 1) if (at(x, y) === M.TOP && at(x - 3, y) !== M.TOP && at(x - 2, y) === M.TOP) put(x + 1, y, seam, 0.55);
    }
  }
  if (o.cordao && !side) {
    // o cifrão gravado na placa do cordão
    const G = R[M.GOLD];
    const S = ['.##', '#..', '.#.', '..#', '##.'];
    for (let r = 0; r < 5; r += 1) for (let c = 0; c < 3; c += 1) if (S[r][c] === '#' && at(87 + c, 137 + r) === M.GOLD) put(87 + c, 137 + r, G[1]);
    for (let r = -1; r <= 5; r += 1) if (at(88, 137 + r) === M.GOLD && (r === -1 || r === 5)) put(88, 137 + r, G[1]);
  }
}
