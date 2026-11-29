/**
 * Versão 2.13: as salas das mesas online (o duelo 1×1 e a roda de 2 a 4). Quem abre a mesa
 * escolhe onde se joga e a sala vem com a trilha dela: o Boteco da Esquina (o jazz de boteco), o
 * Clube da Sinuca (o funk da sinuca), o Submundo do Bicho (o noir) e a Sala do Dono da Noite
 * (o ritual, à luz das quatro velas) — essa só para quem já sentou com ele na campanha.
 * A sala vale para todos na mesa (vai na configuração que o anfitrião manda).
 * Versão 2.30: e os três cenários de dia (data/scenes.js), com a mesa de cada um.
 * Versão 4.0: cinco mapas novos, cada um com a sua mesa e a sua trilha. A Feira Livre e o
 * Quintal da Vó são de todo mundo; os outros três são das mesas apostadas altas (`minBet`): o
 * Convés do Gaiola a partir da de $100, a Rodoviária da de $500 e o Arraial só na de $1000.
 */
import { BOSS_TRACKS, REGIONS } from './campaign.js';
import { RIVALS, SECRET_BOSS } from './rivals.js';
import { SCENES } from './scenes.js';

export const TABLE_MAPS = Object.freeze([
  Object.freeze({ id: 'boteco', label: 'BOTECO', name: 'Boteco da Esquina', song: 'Jazz de boteco', atmosphere: 'boteco', room: 'landroom', music: REGIONS[0].music, light: 'lamp', felt: null, decor: [] }),
  Object.freeze({ id: 'sinuca', label: 'SINUCA', name: 'Clube da Sinuca', song: 'Funk da sinuca', atmosphere: 'neon', room: 'landsinuca', music: REGIONS[1].music, light: 'lamp', felt: null, decor: [] }),
  Object.freeze({ id: 'bicho', label: 'BICHO', name: 'Submundo do Bicho', song: 'Noir do submundo', atmosphere: 'bicho', room: 'landbicho', music: REGIONS[2].music, light: 'lamp', felt: null, decor: [] }),
  Object.freeze({
    id: 'noite',
    label: 'NOITE',
    name: 'Sala do Dono da Noite',
    song: 'O ritual do Dono',
    atmosphere: 'bicho',
    room: RIVALS[SECRET_BOSS].room,
    music: BOSS_TRACKS[SECRET_BOSS],
    light: 'candles',
    felt: RIVALS[SECRET_BOSS].felt,
    decor: RIVALS[SECRET_BOSS].decor,
    secret: true,
  }),
  // versão 2.30: os três cenários de dia, cada um com a mesa e a trilha dele
  ...Object.values(SCENES).map((c) =>
    Object.freeze({ id: c.id, label: c.label, name: c.name, song: c.song, atmosphere: 'boteco', room: c.room, music: c.music, light: c.light, table: c.table, felt: null, decor: [] }),
  ),
  // versão 4.0: os mapas novos
  Object.freeze({ id: 'feira', label: 'FEIRA', name: 'Feira Livre', song: 'Baião da feira', atmosphere: 'boteco', room: 'landfeira', music: 'feiraBaiao', light: 'day', table: 'caixote', felt: null, decor: [] }),
  Object.freeze({ id: 'quintal', label: 'QUINTAL', name: 'Quintal da Vó', song: 'Choro de quintal', atmosphere: 'boteco', room: 'landquintal', music: 'quintalChoro', light: 'day', table: 'croche', felt: null, decor: [] }),
  Object.freeze({ id: 'conves', label: 'CONVÉS', name: 'Convés do Gaiola', song: 'Carimbó do convés', atmosphere: 'boteco', room: 'landconves', music: 'convesCarimbo', light: 'day', table: 'compensado', felt: null, decor: [], minBet: 100 }),
  Object.freeze({ id: 'rodoviaria', label: 'RODOVIÁRIA', name: 'Rodoviária', song: 'Bolero da rodoviária', atmosphere: 'boteco', room: 'landrodoviaria', music: 'rodoviariaBolero', light: 'day', table: 'formica', felt: null, decor: [], minBet: 500 }),
  Object.freeze({ id: 'arraial', label: 'ARRAIAL', name: 'Arraial', song: 'Xote da quadrilha', atmosphere: 'boteco', room: 'landarraial', music: 'arraialXote', light: 'day', table: 'chita', felt: null, decor: [], minBet: 1000 }),
]);

export const MAP_IDS = Object.freeze(TABLE_MAPS.map((m) => m.id));
export const DEFAULT_MAP = 'boteco';

/** A sala `id` (a do boteco se não existir). */
export const mapOf = (id) => TABLE_MAPS.find((m) => m.id === id) ?? TABLE_MAPS[0];

/** A sala secreta abre para quem já viu o Dono da Noite (ele está no Livro de Boteco). */
/**
 * A sala está aberta para esta mesa? A secreta só para quem já viu o Dono da Noite; versão 4.0:
 * as de aposta alta só na mesa com a aposta dela (`bet`: a aposta da mesa, 0 sem aposta).
 */
export const mapUnlocked = (map, collection, bet = 0) => (!map.secret || Boolean(collection?.rivals?.includes(SECRET_BOSS))) && (!map.minBet || (Number(bet) || 0) >= map.minBet);
/** A sala vale com essa aposta? (a de aposta alta numa mesa mais barata volta para o boteco) */
export const mapForBet = (id, bet = 0) => {
  const m = TABLE_MAPS.find((x) => x.id === id);
  return m && (!m.minBet || (Number(bet) || 0) >= m.minBet) ? id : DEFAULT_MAP;
};
/** As salas exclusivas de uma aposta (para mostrar no hub). */
export const betMaps = (bet) => TABLE_MAPS.filter((m) => m.minBet && m.minBet <= bet);

/**
 * Versão 2.30: a sala seguinte (dir = 1) ou a anterior (-1) entre as liberadas, dando a volta:
 * com os cenários de dia são sete salas e elas não cabem lado a lado, então a escolha é ◀ SALA ▶.
 */
export function stepMap(id, dir, collection, bet = 0) {
  const open = TABLE_MAPS.filter((m) => mapUnlocked(m, collection, bet));
  const i = Math.max(0, open.findIndex((m) => m.id === id));
  return open[(i + dir + open.length) % open.length].id;
}

/**
 * O que a mesa (TableBoard) e o rival sentado precisam para montar a sala: o cenário, a luz
 * (lâmpada, velas ou o sol), o clima, o feltro (`felt`: o da mesa, se a sala não tiver um próprio)
 * e o material do tampo (`material`: o plástico, a tábua ou o concreto dos cenários de dia).
 */
export function mapTable(id, felt) {
  const m = mapOf(id);
  return { room: m.room, lighting: m.light, atmosphere: m.atmosphere, felt: m.felt ?? felt, decor: m.decor, material: m.table ?? null };
}
