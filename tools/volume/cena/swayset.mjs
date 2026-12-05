// Versão 4.1: o que mexe em cada sala, por jeito de mexer: `bottom` balança preso embaixo (as copas
// no tronco, as palmas no coqueiro, as plantas no vaso), `top` balança pendurado em cima (as
// bandeirinhas no barbante, a roupa no varal, a lona, a rede) e `flame` tremula (o fogo).
export const SWAY = {
  quintal: { bottom: ['LEAF', 'LEAF_D', 'MANGO', 'MANGO_R', 'FERN', 'PLANT', 'PLANT_W'], top: ['SHIRT_A', 'SHIRT_B', 'TOWEL', 'SHEET', 'PEG'] },
  praca: { bottom: ['LEAF', 'LEAF_D'], top: [] },
  calcada: { bottom: ['LEAF', 'FLOWER'], top: ['FLAG_R', 'FLAG_Y', 'FLAG_G', 'FLAG_B', 'FLAG_O'] },
  feira: { bottom: [], top: ['TARP_A', 'TARP_B', 'TARP_C', 'TARP_D'] },
  arraial: { bottom: [], top: ['FLAG_A', 'FLAG_B', 'FLAG_C', 'FLAG_D', 'FLAG_E', 'PENNANT'], flame: ['FLAME', 'FLAME_C'] },
  praia: { bottom: ['FROND', 'FROND_D', 'NUT'], top: [] },
  conves: { bottom: ['BANANA'], top: ['NET_A', 'NET_B', 'NET_C', 'NET_D', 'BUOY', 'BUOY_W'], swing: ['LAMP', 'LAMP_G'] },
  // as salas de dentro: o que está pendurado balança devagar (`swing`: a lâmpada no fio, o lampião
  // na corrente, a flâmula e a lousa do fiado no prego)
  boteco: { swing: ['BULB', 'SOCKET', 'CORD', 'PENNANT', 'STICK', 'BOARD'], glow: ['SIGN_FACE'] },
  sinuca: { swing: ['SHADE', 'SHADE_RIM', 'LAMPBAR', 'LAMPBULB', 'CHAIN'], glow: ['SIGN_RED', 'BULB'] },
  noite: { swing: ['PEND_GLASS', 'CHAIN', 'TASSEL'], glow: ['HEART'] },
  bicho: { glow: ['PIC_BULB', 'BANKER_BULB', 'EMBER', 'SHADE_GLOW'] },
  rodoviaria: { glow: ['TUBE', 'TUBE_H', 'SIGN', 'POST_L'] },
  // as telas (os palcos do visual novo): os lampiões, as lâmpadas, o neon, a TV, a planta e o toldo
  'novo/titlescene': { glow: ['TV_SCREEN', 'EMBER'] },
  'novo/counterback': { swing: ['LAMP', 'BULB2'], glow: ['BULB'] },
  'novo/streetback': { glow: ['LAMP', 'SPOT_L', 'BULB'], bottom: ['PEOPLE'] },
  'novo/alleyback': { top: ['POSTER_A', 'POSTER_B', 'POSTER_C'], glow: ['LAMP_HEAD', 'LAMP', 'PUDDLE', 'WIN_GLASS', 'FIGURE'] },
  'novo/endback': { swing: ['LAMP', 'BULB', 'CHAIN'] },
  'novo/tiaoback': { glow: ['TUBE'] },
  'novo/shopback': { swing: ['SHADE', 'BULB', 'CORD'], bottom: ['LEAF', 'LEAF_D'], top: ['AWN_R', 'AWN_W'], glow: ['NEON'] },
  'novo/blackback': { swing: ['LANTERN', 'LANTERN_GLOW', 'HOOK'] },
};
/** Os materiais (números) de cada jeito numa sala (`S`: a tabela de materiais dela). */
export function swayMats(room, S) {
  const c = SWAY[room] ?? {};
  const pick = (list) => new Set((list ?? []).map((k) => S[k]).filter((v) => v != null));
  return { bottom: pick(c.bottom), top: pick(c.top), flame: pick(c.flame), swing: pick(c.swing), glow: pick(c.glow) };
}
