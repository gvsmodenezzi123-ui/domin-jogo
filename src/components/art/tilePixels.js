/**
 * Versão 2.15: as pedras em pixel art de verdade (o desenho de referência do jogador): cada pedra
 * é pintada pixel a pixel numa grade baixa (a metade tem de 7 a 20 pixels de lado, ~2 px de CSS
 * por pixel) e mostrada ampliada sem suavização. A quina em degraus, o contorno escuro de 1
 * pixel, o marfim em faixas chapadas com a luz em cima e à esquerda, a lateral grossa embaixo,
 * os pips redondos de pixel, o friso preto com o pino de latão.
 *
 * As comuns, as Peças Pretas e Prateadas e o verso saem inteiras daqui. As aprimoradas mantêm
 * o "shader" em CSS na face e ganham daqui só a moldura (contorno, quina e lateral) por cima.
 */

/** Os pips numa grade 3×3 [linha, coluna] da metade em pé (deitada, transpõe). */
export const PIP_GRID = Object.freeze({
  0: [],
  1: [[1, 1]],
  2: [
    [0, 2],
    [2, 0],
  ],
  3: [
    [0, 2],
    [1, 1],
    [2, 0],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
  6: [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 2],
    [1, 2],
    [2, 2],
  ],
});

/**
 * As cores de cada material. face: 5 faixas de cima para baixo; hi/lo: a quina de luz e a de
 * sombra da face; side: a lateral (do tom de cima ao de baixo); line: o contorno.
 */
export const PX_MATERIALS = Object.freeze({
  bone: { line: '#1a1108', face: ['#f8ecc4', '#f0dfa8', '#ead49a', '#e2c98a', '#d9bd7c'], hi: '#fff8dc', lo: '#c9a964', side: ['#c4a15e', '#8c6a32'], pip: '#130c05', pipLip: '#b8975a', divider: '#1c1309' },
  onyx: { line: '#000000', face: ['#5a524b', '#3c3631', '#312c28', '#27231f', '#1d1a17'], hi: '#6e655d', lo: '#141210', side: ['#3a332e', '#0e0c0b'], pip: '#f4efe4', pipLip: '#9c958c', divider: '#5c5650' },
  silver: { line: '#1c2024', face: ['#fbfcfd', '#e6eaee', '#d7dce1', '#c6ccd2', '#b1b8bf'], hi: '#ffffff', lo: '#8e959c', side: ['#b7bdc3', '#4a5056'], pip: '#b3121b', pipLip: '#ff6a5a', divider: '#4b5157' },
  // as aprimoradas, em pixel também (o brilho e as camadas animadas ficam no CSS por cima)
  ouro: { line: '#2a1804', face: ['#fff1b8', '#f4d272', '#e6b74c', '#d29c34', '#b37e20'], hi: '#fffbe0', lo: '#8a5e14', side: ['#c08e2c', '#5c3a08'], pip: '#2a1a04', divider: '#5a3a0a' },
  rubi: { line: '#2a0008', face: ['#ff7a88', '#e02a46', '#c21834', '#9c0e26', '#76081a'], hi: '#ffc8cf', lo: '#4a0410', side: ['#a10c26', '#3a020a'], pip: '#2e0410', divider: '#3a0210' },
  cristal: { line: '#08303e', face: ['rgba(214,252,255,0.86)', 'rgba(150,232,246,0.8)', 'rgba(100,206,232,0.78)', 'rgba(60,166,206,0.8)', 'rgba(32,124,170,0.84)'], hi: 'rgba(235,255,255,0.95)', lo: 'rgba(16,90,125,0.85)', side: ['#2a95b8', '#0a3c50'], pip: '#e6ffff', divider: '#e6ffff' },
  chumbo: { line: '#050607', face: ['#6e747a', '#50565c', '#43484e', '#373c41', '#2a2e32'], hi: '#8a9097', lo: '#1c1f22', side: ['#30353a', '#0c0e10'], pip: '#b4bac1', divider: '#0a0c0e' },
  fantasma: { line: '#1e0a3c', face: ['rgba(238,226,255,0.78)', 'rgba(204,176,252,0.66)', 'rgba(172,134,240,0.6)', 'rgba(136,88,222,0.6)', 'rgba(96,46,176,0.66)'], hi: 'rgba(248,242,255,0.85)', lo: 'rgba(60,20,120,0.7)', side: ['#5c33a4', '#2a0f5a'], pip: '#f6eeff', divider: 'rgba(240,228,255,0.85)' },
  ambar: { line: '#2a1004', face: ['#ffd696', '#f6ab4a', '#e68e2a', '#cc7218', '#a6560c'], hi: '#ffe8c0', lo: '#7a3406', side: ['#a84e0e', '#4a1a04'], pip: '#4a2206', divider: '#6e2c06' },
  obsidiana: { line: '#000000', face: ['#4c3e5c', '#2e2438', '#251d2e', '#1c1624', '#130e18'], hi: '#6a5a7c', lo: '#08060b', side: ['#2a2034', '#08060b'], pip: '#ff8a32', divider: '#ff8a32' },
  // versão 2.52: as pedras da vendinha do online (só a aparência)
  cobre: { line: '#2a1004', face: ['#f6b884', '#dc8a4e', '#c8723a', '#ac5c2c', '#8c4822'], hi: '#ffdcb8', lo: '#6a3414', side: ['#a85a2a', '#4a2008'], pip: '#1e0e06', pipLip: '#6a3414', divider: '#4a2008' },
  mogno: { line: '#1a0804', face: ['#b0602e', '#924822', '#7e3c1c', '#6a3016', '#58260f'], hi: '#d08452', lo: '#3a1606', side: ['#6a2e12', '#2a0e04'], pip: '#f6e8c6', pipLip: '#c8b48a', divider: '#2a0e04' },
  jade: { line: '#06281a', face: ['#a6ecbe', '#62ca8e', '#44b276', '#2e9660', '#1e784a'], hi: '#dcffe8', lo: '#0e5434', side: ['#2a8a58', '#0a3a22'], pip: '#f2c84a', pipLip: '#8a6414', divider: '#0e4a2e' },
  madreperola: { line: '#2a2034', face: ['#fff6fb', '#f4e4f4', '#e4e6fa', '#dcf2ee', '#ead8ec'], hi: '#ffffff', lo: '#a89cb8', side: ['#d8c8dc', '#7a6a8a'], pip: '#1a1838', pipLip: '#6a6488', divider: '#4a4060' },
  neon: { line: '#000000', face: ['#2e1c4a', '#22143a', '#1a0f30', '#150b28', '#10081e'], hi: '#5e3e90', lo: '#08040e', side: ['#24143a', '#08040e'], pip: '#ff4fa8', pipLip: '#5cdcff', divider: '#5cdcff' },
  // versão 3.4: mais cinco na vendinha
  // versão 4.0: as pedras dos desafios (o efeito animado vem de tileFx.js)
  brasa: { line: '#000000', face: ['#3a2a26', '#2a1e1c', '#221816', '#1a1210', '#120c0a'], hi: '#5a4038', lo: '#060302', side: ['#241816', '#060302'], pip: '#ff6a1e', pipLip: '#ffd040', divider: '#ff4a1e' },
  lua: { line: '#1a2240', face: ['#f4f8ff', '#dce6f8', '#c8d6f0', '#b4c6e8', '#a0b4dc'], hi: '#ffffff', lo: '#5a6a9a', side: ['#94a6d0', '#3a4870'], pip: '#3a4a8a', pipLip: '#9ab0f0', divider: '#7a8ac8' },
  // versão 4.1: a do criador é o NEGATIVO exato da de marfim (cada cor virada do avesso: o
  // contorno claro, a face de anil, as pintas brancas e até o pino); a luz que passa (art/tileFx.js)
  // vira a pedra de volta e revela o positivo
  criador: { line: '#e5eef7', face: ['#07133b', '#0f2057', '#152b65', '#1d3675', '#264283'], hi: '#000723', lo: '#36569b', side: ['#3b5ea1', '#7395cd'], pip: '#ecf3fa', pipLip: '#4768a5', divider: '#e3ecf6', rivet: ['#2757c5', '#000f57', '#75a1eb'] },
  // versão 4.1: as cinco LENDÁRIAS (os baús da loja): a face de cada uma e o efeito vivo em tileFx.js
  // a Fênix: o vermelho de brasa viva descendo para o vinho, as pintas de ouro derretido
  fenix: { line: '#1a0200', face: ['#ff7a2a', '#e8401c', '#c62216', '#9a0f12', '#6a060e'], hi: '#ffc86a', lo: '#3a0206', side: ['#8a0a0e', '#2a0004'], pip: '#fff0a0', pipLip: '#ffb02a', divider: '#ffd04a', rivet: ['#ffd04a', '#fffbe0', '#a85a08'] },
  // a Via Láctea: o fundo do céu, do anil ao roxo, pintas de estrela
  galaxia: { line: '#b8c8ff', face: ['#2a1a6a', '#1e1452', '#170f42', '#120b34', '#0c0726'], hi: '#5a4ab0', lo: '#05031a', side: ['#2a1e6a', '#0a0620'], pip: '#f4f8ff', pipLip: '#9ab0ff', divider: '#8a9aff', rivet: ['#c8d4ff', '#ffffff', '#5a6ab0'] },
  // a Tempestade: o chumbo de nuvem carregada, pintas de relâmpago
  raio: { line: '#06101a', face: ['#6a7a92', '#4e5c74', '#3e4a60', '#2e384c', '#20283a'], hi: '#9aaac4', lo: '#0e1420', side: ['#2a3446', '#0a0e16'], pip: '#e8f6ff', pipLip: '#5ad8ff', divider: '#5ad8ff', rivet: ['#5ad8ff', '#ffffff', '#1a5a8a'] },
  // o Carnaval: o cetim branco de baile, pintas de lantejoula
  carnaval: { line: '#3a0a4a', face: ['#fff4fc', '#ffe2f4', '#f8d0ee', '#eec0e6', '#e0aee0'], hi: '#ffffff', lo: '#b07ac0', side: ['#d090d8', '#6a2a7a'], pip: '#6a1aa8', pipLip: '#ff5ac8', divider: '#c03ad0', rivet: ['#ffd04a', '#fffbe0', '#a85a08'] },
  // o Abismo: o breu do fundo do mar, pintas de veneno aceso
  abismo: { line: '#000000', face: ['#16302a', '#0e221e', '#0a1a17', '#061210', '#030a09'], hi: '#2a5048', lo: '#000302', side: ['#0a1c18', '#000302'], pip: '#7aff9a', pipLip: '#1ac860', divider: '#2aff7a', rivet: ['#2aff7a', '#d8ffe0', '#0a6a2a'] },
  // versão 4.1: a Rainha: laca rosa escura (do rosa-chá ao bordô), pintas de ouro e o pino de ouro
  rainha: { line: '#2a0414', face: ['#ffa6c6', '#f27aa6', '#dc5a8c', '#b83a72', '#8a2456'], hi: '#ffd8e6', lo: '#4a0a2a', side: ['#9a2a5e', '#3a0620'], pip: '#ffe28a', pipLip: '#a8700a', divider: '#ffd06a', rivet: ['#ffd06a', '#fffbe0', '#a8700a'] },
  // versão 1.2: a Aurora (a exclusiva do desafio): a noite funda de azul-petróleo, pintas de ouro claro
  aurora: { line: '#8a5e14', face: ['#1d4874', '#153a62', '#0f2c50', '#0a2040', '#06152e'], hi: '#3e78b0', lo: '#030a1a', side: ['#0e2a4c', '#030916'], pip: '#fff6d2', pipLip: '#ffb43a', divider: '#ffd25a', rivet: ['#ffd25a', '#fffbe6', '#a8700a'] },
  rio: { line: '#06302a', face: ['#7ad8c8', '#5ac0b0', '#40a898', '#30907e', '#227868'], hi: '#b8f4ea', lo: '#0e4a40', side: ['#2a8070', '#0a3a32'], pip: '#f4fffa', pipLip: '#a8e8dc', divider: '#e8fff8' },
  marmore: { line: '#2a2c30', face: ['#ffffff', '#f2f2f0', '#e2e4e6', '#d4d6da', '#c4c6cc'], hi: '#ffffff', lo: '#8a8e96', side: ['#b8bcc2', '#5a5e66'], pip: '#3a3e48', pipLip: '#9aa0aa', divider: '#7a7e88' },
  terracota: { line: '#2a0e04', face: ['#f0a070', '#d8784a', '#c8663a', '#b0542e', '#924222'], hi: '#ffc8a0', lo: '#5a2008', side: ['#a04a24', '#40160a'], pip: '#fbecd2', pipLip: '#c89a70', divider: '#5a2008' },
  vinho: { line: '#1a0208', face: ['#b0304a', '#8a1a32', '#741428', '#5e0e20', '#480818'], hi: '#d8607a', lo: '#2a0410', side: ['#5a0c1e', '#1e0208'], pip: '#f4dca0', pipLip: '#a88a4a', divider: '#2a0410' },
  lapis: { line: '#040a2a', face: ['#4a6ad8', '#2c4ab8', '#22409e', '#1a3284', '#12266a'], hi: '#90a8ff', lo: '#08123e', side: ['#1a2e80', '#060c30'], pip: '#f4c84a', pipLip: '#8a6414', divider: '#f4c84a' },
  gelo: { line: '#0a2a3e', face: ['#f4ffff', '#d8f6fc', '#bceaf6', '#a0dcee', '#86cce4'], hi: '#ffffff', lo: '#4a8aa8', side: ['#7ab8d0', '#2a5a74'], pip: '#0e3a6a', pipLip: '#5a8ab8', divider: '#2a6a9a' },
  back: { line: '#0b0705', face: ['#56432f', '#4a3a29', '#3f3123', '#35291e', '#2b2119'], hi: '#6b5440', lo: '#1f1711', side: ['#3a2c1e', '#120b06'], sigil: '#9a6e3a', sigilIn: '#5a1410' },
});

/** A moldura das aprimoradas: o contorno e a lateral do material (a face é o CSS). */
export const PX_FRAMES = Object.freeze({
  ouro: { line: '#2a1804', side: ['#c08e2c', '#5c3a08'], hi: 'rgba(255,250,220,0.85)', lo: 'rgba(90,55,10,0.6)' },
  rubi: { line: '#2a0008', side: ['#a10c26', '#3a020a'], hi: 'rgba(255,200,205,0.7)', lo: 'rgba(60,0,10,0.6)' },
  cristal: { line: '#08303e', side: ['#2a95b8', '#0a3c50'], hi: 'rgba(200,255,255,0.8)', lo: 'rgba(10,70,95,0.5)' },
  chumbo: { line: '#050607', side: ['#30353a', '#0c0e10'], hi: 'rgba(255,255,255,0.22)', lo: 'rgba(0,0,0,0.5)' },
  fantasma: { line: '#1e0a3c', side: ['#5c33a4', '#2a0f5a'], hi: 'rgba(235,220,255,0.6)', lo: 'rgba(40,10,90,0.4)' },
  ambar: { line: '#2a1004', side: ['#a84e0e', '#4a1a04'], hi: 'rgba(255,224,170,0.7)', lo: 'rgba(120,40,0,0.45)' },
  obsidiana: { line: '#000000', side: ['#2a2034', '#08060b'], hi: 'rgba(235,225,255,0.45)', lo: 'rgba(0,0,0,0.6)' },
});

/**
 * A grade de uma pedra com metade de `unit` px: `hw` pixels de lado na metade e `s` px de CSS
 * por pixel (~2). As miudinhas (marcadores, pilhas) ficam 1:1.
 */
export function tileGrid(unit) {
  const u = Math.max(4, Math.round(unit));
  const hw = u <= 28 ? u : Math.min(36, Math.round(u / 1.3));
  return { hw, s: u / hw, corner: cornerOf(hw) };
}

/** A quina em degraus (o arco de pixel da referência): quantos pixels cada linha de cima entra. */
const CORNERS = [[1], [1], [2, 1], [3, 1, 1], [4, 2, 1, 1], [5, 3, 2, 1, 1], [6, 4, 2, 2, 1, 1]];
export function cornerOf(hw) {
  return CORNERS[Math.max(1, Math.min(6, Math.round(hw * 0.13)))];
}

/** O recorte da pedra com a quina em degraus (clip-path em px de CSS). */
export function pixelClip(width, height, s, corner) {
  const n = corner.length;
  const W = width;
  const H = height;
  const pts = [[0, n * s]];
  for (let i = n - 1; i >= 0; i -= 1) pts.push([corner[i] * s, (i + 1) * s], [corner[i] * s, i * s]);
  for (let i = 0; i < n; i += 1) pts.push([W - corner[i] * s, i * s], [W - corner[i] * s, (i + 1) * s]);
  pts.push([W, n * s], [W, H - n * s]);
  for (let i = n - 1; i >= 0; i -= 1) pts.push([W - corner[i] * s, H - (i + 1) * s], [W - corner[i] * s, H - i * s]);
  for (let i = 0; i < n; i += 1) pts.push([corner[i] * s, H - i * s], [corner[i] * s, H - (i + 1) * s]);
  pts.push([0, H - n * s]);
  const px = (v) => `${Math.round(v * 100) / 100}px`;
  return `polygon(${pts.map(([x, y]) => `${px(x)} ${px(y)}`).join(',')})`;
}

const hexRgba = (c) => {
  if (c.startsWith('rgba')) {
    const [r, g, b, a] = c
      .slice(5, -1)
      .split(',')
      .map((v) => Number(v));
    return [r, g, b, Math.round(a * 255)];
  }
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255];
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** O disco de pixel de `d` de diâmetro (o pip): [dx, dy] de cada pixel. */
export function pixelDisc(d) {
  const r = d / 2;
  const cut = d <= 3 ? Infinity : d === 4 ? 3.2 : r * r + 0.3;
  const out = [];
  for (let y = 0; y < d; y += 1) {
    for (let x = 0; x < d; x += 1) {
      const dx = x + 0.5 - r;
      const dy = y + 0.5 - r;
      if (dx * dx + dy * dy <= cut) out.push([x, y]);
    }
  }
  return out;
}

/** O clip-path do pip de pixel (para os pips em CSS das aprimoradas). */
export function discClip(d, size) {
  const k = size / d;
  const rows = new Map();
  for (const [x, y] of pixelDisc(d)) {
    const row = rows.get(y) ?? [x, x];
    rows.set(y, [Math.min(row[0], x), Math.max(row[1], x)]);
  }
  const left = [];
  const right = [];
  for (let y = 0; y < d; y += 1) {
    const [a, b] = rows.get(y) ?? [0, d - 1];
    left.push([a * k, y * k], [a * k, (y + 1) * k]);
    right.push([(b + 1) * k, y * k], [(b + 1) * k, (y + 1) * k]);
  }
  const pts = [...right, ...left.reverse()];
  const f = (v) => `${Math.round(v * 100) / 100}px`;
  return `polygon(${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(',')})`;
}

/** O tamanho do pip e a folga da borda numa metade de `hw` pixels. */
const pipPad = (hw) => Math.max(1, Math.round(hw * 0.12));
/** O pip cabe 3 vezes no lado da metade com folga de meio pip entre eles (nunca colados: sobra ~1/3 de pip entre eles). */
const pipFit = (span) => Math.max(1, Math.round(span / 3.6));
export const pipSize = (hw) => pipFit(hw - 3 - 2 * pipPad(hw));

/**
 * As duas metades da face (onde caem os pips), separadas pelo friso do meio: `mid` é a primeira
 * coluna (deitada) ou linha (em pé) do friso, de `thick` pixels.
 */
function tileHalves(w, h, horizontal, depth) {
  const { hw, faceTop, faceBot, faceRight } = tileShape(w, h, horizontal, depth);
  const thick = hw >= 26 ? 2 : 1;
  if (horizontal) {
    const mid = Math.floor(w / 2) - Math.floor(thick / 2);
    return {
      thick,
      mid,
      halves: [
        { x0: 1, x1: mid - 1, y0: faceTop, y1: faceBot },
        { x0: mid + thick, x1: faceRight, y0: faceTop, y1: faceBot },
      ],
    };
  }
  const mid = Math.floor((faceTop + faceBot + 1) / 2) - Math.floor(thick / 2);
  return {
    thick,
    mid,
    halves: [
      { x0: 1, x1: faceRight, y0: faceTop, y1: mid - 1 },
      { x0: 1, x1: faceRight, y0: mid + thick, y1: faceBot },
    ],
  };
}

/**
 * Versão 4.1: o diâmetro do pip de uma pedra de metade `hw` é o mesmo deitada e em pé (antes cada
 * orientação media a própria metade e, com hw 20, 22, 26, 29, 32 ou 36, a em pé saía com o pip 1
 * pixel maior que a deitada ao lado dela, na vitrine da loja e no livro). Vale o maior que cabe
 * nas duas com 1 pixel de folga da borda e 1 pixel entre um pip e outro (as três pintas da coluna
 * do 6 no comprido da metade, `along`; as duas no atravessado, `across`).
 */
function halfAxes(hw, horizontal, depth) {
  return tileHalves(horizontal ? hw * 2 : hw, horizontal ? hw : hw * 2, horizontal, depth).halves.map((hf) => {
    const dx = hf.x1 - hf.x0 + 1;
    const dy = hf.y1 - hf.y0 + 1;
    return horizontal ? { along: dx, across: dy } : { along: dy, across: dx };
  });
}
function pipDiameter(hw, depth) {
  const pad = pipPad(hw);
  const both = [halfAxes(hw, false, depth), halfAxes(hw, true, depth)];
  const fit = (axes) => Math.min(...axes.map((a) => pipFit(Math.min(a.along, a.across) - 2 * pad)));
  const fits = (pd) => both.every((axes) => axes.every((a) => a.along >= 3 * pd + 4 && a.across >= 2 * pd + 3));
  for (let pd = Math.max(fit(both[0]), fit(both[1])); pd > 1; pd -= 1) if (fits(pd)) return pd;
  return 1;
}

/** A folga da borda num eixo da metade: a de sempre, menos o que faltar para os pips não grudarem. */
const pipPadIn = (pad, size, pd, count) => Math.max(1, Math.min(pad, Math.floor((size - count * pd - (count - 1)) / 2)));

/**
 * Pinta a pedra. `w`×`h` em pixels; `depth`: linhas de lateral embaixo. `frame` pinta só a
 * moldura (contorno, lateral e quinas de luz), com a face transparente.
 */
/**
 * A forma da pedra na grade: quem está dentro (com a quina em degraus), onde a face termina
 * (a lateral embaixo e à direita). A pintura e os efeitos (tileFx.js) usam a mesma.
 */
export function tileShape(w, h, horizontal = false, depth = 1) {
  const hw = horizontal ? h : w;
  const corner = cornerOf(hw);
  const indent = (y) => {
    if (y < corner.length) return corner[y];
    if (h - 1 - y < corner.length) return corner[h - 1 - y];
    return 0;
  };
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && x >= indent(y) && x <= w - 1 - indent(y);
  const d = Math.max(1, Math.round(hw * 0.08), depth > 3 ? 2 : 1);
  const rs = hw >= 14 ? Math.max(1, Math.round(hw * 0.05)) : 0;
  const faceTop = 1;
  const faceBot = h - 2 - d;
  const faceRight = w - 2 - rs;
  const edge = (x, y) => !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
  /** Dentro da face (fora do contorno e das laterais). */
  const onFace = (x, y) => inside(x, y) && !edge(x, y) && y >= faceTop && y <= faceBot && x <= faceRight;
  return { hw, corner, indent, inside, edge, onFace, d, rs, faceTop, faceBot, faceRight };
}

export function paintTileArt({ w, h, horizontal = false, values = [0, 0], mat = 'bone', depth = 1, frame = false, back = false }) {
  const M = frame ? PX_FRAMES[mat] : PX_MATERIALS[mat];
  const data = new Uint8ClampedArray(w * h * 4);
  const { hw, inside, edge, d, faceTop, faceBot, faceRight } = tileShape(w, h, horizontal, depth);
  const put = (x, y, c) => {
    if (!c || !inside(x, y)) return;
    const i = (y * w + x) * 4;
    const a = c[3] / 255;
    if (a >= 1 || data[i + 3] === 0) {
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = c[3];
      return;
    }
    data[i] = Math.round(data[i] + (c[0] - data[i]) * a);
    data[i + 1] = Math.round(data[i + 1] + (c[1] - data[i + 1]) * a);
    data[i + 2] = Math.round(data[i + 2] + (c[2] - data[i + 2]) * a);
  };
  const line = hexRgba(M.line);
  const side = M.side.map(hexRgba);
  const hi = hexRgba(M.hi);
  const lo = hexRgba(M.lo);
  const face = frame ? null : M.face.map(hexRgba);
  const hiRows = Math.max(1, Math.round(hw * 0.06));
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!inside(x, y)) continue;
      if (edge(x, y)) {
        put(x, y, line);
        continue;
      }
      if (y > faceBot) {
        // a lateral de baixo: do tom de cima ao de baixo
        const t = d > 1 ? (y - faceBot - 1) / (d - 1) : 0;
        put(x, y, mix(side[0], side[1], t));
        continue;
      }
      if (x > faceRight) {
        put(x, y, mix(side[0], face ? face[3] : side[0], 0.35));
        continue;
      }
      if (face) {
        const t = (y - faceTop) / Math.max(1, faceBot - faceTop);
        let c = t < 0.3 ? face[1] : t < 0.62 ? face[2] : t < 0.86 ? face[3] : face[4];
        // as riscas finas do marfim (uma linha sim, outra não, quase nada)
        if (y % 2 === 1) c = mix(c, face[4], 0.18);
        put(x, y, c);
      }
      // a luz: as linhas de cima e a coluna da esquerda; a sombra no pé da face
      const top = y - faceTop < hiRows || !inside(x, y - hiRows - 1);
      if (top || !inside(x - 2, y)) put(x, y, hi);
      else if (y === faceBot) put(x, y, lo);
    }
  }
  if (frame) return { w, h, data };

  if (back) {
    // o losango gravado no meio do verso
    const cx = (w - 1) / 2;
    const cy = (faceTop + faceBot) / 2;
    const r = Math.max(2, Math.round(Math.min(w, faceBot) * 0.22));
    const sig = hexRgba(M.sigil);
    const sigIn = hexRgba(M.sigilIn);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
        const k = Math.abs(x - cx) + Math.abs(y - cy);
        if (k <= r - 0.5 && k > r - 1.6) put(x, y, sig);
        else if (k <= r - 1.6) put(x, y, sigIn);
      }
    }
    return { w, h, data };
  }

  // o friso do meio, de ponta a ponta (com folga de 1 pixel da quina de luz), e o pino
  const div = hexRgba(M.divider);
  const gold = (M.rivet ?? ['#d8a83a', '#fff0a8', '#8a5e14']).map(hexRgba);
  const rivet = hw >= 24 ? 3 : hw >= 12 ? 2 : 1;
  const { thick, mid, halves } = tileHalves(w, h, horizontal, depth);
  if (horizontal) {
    const mx = mid;
    for (let y = faceTop + 2; y <= faceBot - 2; y += 1) for (let k = 0; k < thick; k += 1) put(mx + k, y, div);
    const ry = Math.round((faceTop + faceBot) / 2 - rivet / 2 + 0.01);
    const rx = mx + Math.floor(thick / 2) - Math.floor(rivet / 2);
    for (let j = 0; j < rivet; j += 1) for (let i = 0; i < rivet; i += 1) put(rx + i, ry + j, rivet === 1 ? gold[0] : i + j === 0 ? gold[1] : i + j === 2 ? gold[2] : gold[0]);
  } else {
    const my = mid;
    for (let x = 2; x <= faceRight; x += 1) for (let k = 0; k < thick; k += 1) put(x, my + k, div);
    const ry = my + Math.floor(thick / 2) - Math.floor(rivet / 2);
    const rx = Math.floor((faceRight + 2 - rivet) / 2);
    for (let j = 0; j < rivet; j += 1) for (let i = 0; i < rivet; i += 1) put(rx + i, ry + j, rivet === 1 ? gold[0] : i + j === 0 ? gold[1] : i + j === 2 ? gold[2] : gold[0]);
  }

  // os pips: discos chapados, numa grade 3×3 dentro de cada metade
  const pad = pipPad(hw);
  const pd = pipDiameter(hw, depth);
  const disc = pixelDisc(pd);
  const pip = hexRgba(M.pip);
  halves.forEach((half, i) => {
    const value = values[i] ?? 0;
    const cells = (PIP_GRID[value] ?? []).map(([r, c]) => (horizontal ? [c, r] : [r, c]));
    // versão 4.1: nas pedras miúdas a folga da borda encolhe até sobrar 1 pixel entre um pip e
    // outro (o 6 em pé virava duas barras: as três pintas de cada coluna grudavam); o comprido da
    // metade leva 3 pips, o atravessado 2
    const padX = pipPadIn(pad, half.x1 - half.x0 + 1, pd, horizontal ? 3 : 2);
    const padY = pipPadIn(pad, half.y1 - half.y0 + 1, pd, horizontal ? 2 : 3);
    const spanX = half.x1 - half.x0 + 1 - padX * 2 - pd;
    const spanY = half.y1 - half.y0 + 1 - padY * 2 - pd;
    for (const [r, c] of cells) {
      const px = Math.round(half.x0 + padX + (c * spanX) / 2);
      const py = Math.round(half.y0 + padY + (r * spanY) / 2);
      for (const [dx, dy] of disc) put(px + dx, py + dy, pip);
    }
  });
  if (mat === 'chumbo' || mat === 'ambar') paintDetails({ put, mat, w, h, values, onFace: tileShape(w, h, horizontal, depth).onFace, data, avoid: [hexRgba(M.pip), hexRgba(M.divider)] });
  return { w, h, data };
}

/** Um gerador pseudoaleatório pequeno e fixo (a mesma pedra sai sempre igual). */
export function rng(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * O que fica gravado na pedra: no Chumbo, a trinca (a fenda escura com a quina clara); no
 * Âmbar, as bolhas de ar e o mosquito preso na resina. Por cima dos pips, só onde não tem pip.
 */
function paintDetails({ put, mat, w, h, values, onFace, data, avoid }) {
  const rand = rng(values[0] * 7 + values[1] * 13 + w * 31 + h);
  // não pinta por cima dos pips, do friso nem do pino (nem rente a eles: 1 pixel de folga)
  const taken = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = (y * w + x) * 4;
    if (data[i + 3] === 0) return false;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (avoid.some((c) => c[0] === r && c[1] === g && c[2] === b)) return true;
    return r > 200 && g > 150 && b < 120 && r - b > 120 && g < 240 && mat === 'chumbo';
  };
  const free = (x, y) => onFace(x, y) && !taken(x, y) && !taken(x - 1, y) && !taken(x + 1, y) && !taken(x, y - 1) && !taken(x, y + 1);
  if (mat === 'chumbo') {
    const dark = hexRgba('#0c0e10');
    const lite = hexRgba('rgba(190,198,206,0.55)');
    let x = Math.round(w * (0.25 + rand() * 0.5));
    for (let y = 2; y < h - 3; y += 1) {
      if (free(x, y)) {
        put(x, y, dark);
        if (free(x + 1, y)) put(x + 1, y, lite);
      }
      const r = rand();
      if (r < 0.3) x -= 1;
      else if (r > 0.7) x += 1;
      if (rand() < 0.08) {
        // um galho da trinca
        let bx = x;
        const dir = rand() < 0.5 ? -1 : 1;
        for (let k = 0; k < 4; k += 1) {
          bx += dir;
          if (free(bx, y + k)) put(bx, y + k, dark);
        }
      }
    }
    return;
  }
  // âmbar: bolhas (um anel de 1 pixel claro) e o mosquito (corpo, asas)
  const bubble = hexRgba('rgba(255,248,226,0.8)');
  for (let k = 0; k < 3; k += 1) {
    const bx = Math.round(2 + rand() * (w - 6));
    const by = Math.round(2 + rand() * (h - 8));
    if (free(bx, by)) put(bx, by, bubble);
    if (w >= 20 && free(bx + 1, by + 1)) put(bx + 1, by + 1, hexRgba('rgba(255,248,226,0.4)'));
  }
  if (w < 14) return;
  const body = hexRgba('rgba(48,18,2,0.92)');
  const wing = hexRgba('rgba(255,244,222,0.6)');
  const cx = Math.round(w * 0.55);
  const cy = Math.round(h * 0.6);
  for (const [dx, dy, c] of [
    [0, 0, body],
    [1, 0, body],
    [2, 0, body],
    [-1, 0, body],
    [0, -1, wing],
    [1, -1, wing],
    [2, -2, wing],
    [-1, -1, wing],
    [0, 1, body],
    [2, 1, body],
  ])
    if (free(cx + dx, cy + dy)) put(cx + dx, cy + dy, c);
}

const sprites = new Map();

/**
 * A pedra pintada como imagem (data URL), guardada por chave. Fora do navegador (testes) não
 * tem canvas: devolve null e a pedra fica só com o recorte.
 */
export function tileSprite(opts) {
  const key = `${opts.mat}|${opts.frame ? 'f' : ''}${opts.back ? 'b' : ''}|${opts.w}x${opts.h}|${opts.horizontal ? 'h' : 'v'}|${opts.depth}|${opts.values?.join('') ?? ''}`;
  if (sprites.has(key)) return sprites.get(key);
  let url = null;
  if (typeof document !== 'undefined') {
    try {
      const img = paintTileArt(opts);
      const canvas = document.createElement('canvas');
      canvas.width = img.w;
      canvas.height = img.h;
      const ctx = canvas.getContext('2d');
      const id = ctx.createImageData(img.w, img.h);
      id.data.set(img.data);
      ctx.putImageData(id, 0, 0);
      url = `url(${canvas.toDataURL()})`;
    } catch {
      url = null;
    }
  }
  sprites.set(key, url);
  return url;
}
