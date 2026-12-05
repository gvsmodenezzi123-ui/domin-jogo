// Versão 4.1: os furos. Pixels transparentes cercados de desenho por todos os lados mostravam o
// cenário através do personagem (o caso mais comum: entre o olho e o nariz, de perfil). Aqui eles
// são achados (o que a transparência de fora não alcança) e tapados com a cor dos vizinhos.
//
// Só entra o que é furo de verdade: qualquer buraco de até `maxAny` pixels e, dentro do rosto
// (`box` = [x0, y0, x1, y1]), buracos de até `maxFace`. Os vãos grandes (entre os dedos abertos,
// dentro de uma argola, entre o braço e o corpo) ficam como estão.

/** Os buracos fechados de `img` (RGBA W×H): listas de índices de pixel. */
export function findHoles(img, W, H) {
  const a = (i) => img[i * 4 + 3];
  const lab = new Int32Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x += 1) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y += 1) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop();
    if (lab[i] || a(i)) continue;
    lab[i] = -1;
    const x = i % W;
    const y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  const holes = [];
  for (let i = 0; i < W * H; i += 1) {
    if (lab[i] || a(i)) continue;
    const pts = [];
    const s = [i];
    lab[i] = 1;
    while (s.length) {
      const j = s.pop();
      pts.push(j);
      const x = j % W;
      const y = (j / W) | 0;
      for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) {
        if (k >= 0 && !lab[k] && !a(k)) {
          lab[k] = 1;
          s.push(k);
        }
      }
    }
    holes.push(pts);
  }
  return holes;
}

/** Os buracos que são defeito (pela regra de cima). */
export function badHoles(img, W, H, box, { maxAny = 4, maxFace = 60 } = {}) {
  return findHoles(img, W, H).filter((pts) => {
    if (pts.length <= maxAny) return true;
    if (!box || pts.length > maxFace) return false;
    return pts.every((j) => {
      const x = j % W;
      const y = (j / W) | 0;
      return x >= box[0] && x < box[2] && y >= box[1] && y < box[3];
    });
  });
}

/**
 * Tapa os buracos de defeito: de fora para dentro, cada pixel pega a cor que mais aparece entre os
 * 8 vizinhos já pintados. Mexe em `img` e devolve Map(índice → [r, g, b, a]) do que pintou.
 */
export function fillHoles(img, W, H, box, opts) {
  const filled = new Map();
  for (const pts of badHoles(img, W, H, box, opts)) {
    let left = new Set(pts);
    while (left.size) {
      const next = new Set();
      const paint = [];
      for (const j of left) {
        const x = j % W;
        const y = (j / W) | 0;
        const count = new Map();
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) {
            if (!dx && !dy) continue;
            const X = x + dx;
            const Y = y + dy;
            if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
            const k = Y * W + X;
            if (left.has(k) || !img[k * 4 + 3]) continue;
            const key = `${img[k * 4]},${img[k * 4 + 1]},${img[k * 4 + 2]},${img[k * 4 + 3]}`;
            // os vizinhos de lado contam mais que os da diagonal
            count.set(key, (count.get(key) ?? 0) + (dx && dy ? 1 : 2));
          }
        if (!count.size) {
          next.add(j);
          continue;
        }
        const best = [...count.entries()].sort((p, q) => q[1] - p[1])[0][0].split(',').map(Number);
        paint.push([j, best]);
      }
      if (!paint.length) break;
      for (const [j, c] of paint) {
        img.set(c, j * 4);
        filled.set(j, c);
      }
      left = next;
    }
  }
  return filled;
}
