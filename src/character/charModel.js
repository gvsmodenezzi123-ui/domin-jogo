/**
 * Versão 4.0: o personagem de cada jogador. O estado do criador (as escolhas, com os nomes do
 * boteco), a ficha que o jogo desenha (art/portraitSpecs.js: a mesma língua do elenco, com o que só
 * o criador escolhe em `vol`) e o código curto que vai na rede e no armazenamento (`c1` + um
 * caractere por escolha e seis por cor, sempre na mesma ordem: fácil de conferir e de comparar).
 */

// ------------------------------------------------------------------ as escolhas
export const OPT = {
  rosto: [['masc', 'Masculino'], ['fem', 'Feminino']],
  idade: [['young', 'Jovem'], ['adult', 'Adulto'], ['old', 'Coroa']],
  ombros: [['comuns', 'Comuns'], ['largos', 'Largos']],
  queixo: [['square', 'Quadrado'], ['round', 'Redondo'], ['long', 'Comprido'], ['heavy', 'Largo'], ['thin', 'Fino']],
  nariz: [['mid', 'Médio'], ['big', 'Grande'], ['hook', 'Adunco'], ['fem', 'Arrebitado']],
  olhos: [['plain', 'Comuns'], ['tired', 'Cansados'], ['sleepy', 'Sonolentos'], ['narrow', 'Apertados'], ['lashes', 'Com cílios']],
  sobrancelha: [['plain', 'Retas'], ['arched', 'Arqueadas'], ['angry', 'Bravas'], ['soft', 'Finas'], ['sad', 'Tristes'], ['tio', 'Peludas']],
  sorriso: [['-0.6', 'Fechada'], ['0', 'Séria'], ['0.6', 'Sorriso'], ['1.1', 'Sorrisão']],
  cabelo: [['none', 'Raspado'], ['bald', 'Careca'], ['thin', 'Ralo'], ['crew', 'Escovinha'], ['short', 'Curto'], ['slick', 'Gomalina'], ['side', 'Repartido'], ['bun', 'Coque'], ['volume', 'Armado'], ['curly', 'Cacheado'], ['long', 'Comprido'], ['bob', 'Chanel']],
  bigode: [['none', 'Nenhum'], ['thin', 'Fino'], ['big', 'Grosso'], ['handlebar', 'Guidão'], ['gold', 'De ouro']],
  barba: [['none', 'Nenhuma'], ['full', 'Cheia'], ['long', 'Comprida']],
  chapeu: [['none', 'Nenhum'], ['fedora', 'Feltro'], ['panama', 'Panamá'], ['straw', 'Palha'], ['wide', 'Aba larga'], ['cap', 'Boné'], ['flatcap', 'Boina'], ['beanie', 'Gorro'], ['police', 'Quepe'], ['safari', 'Safári'], ['helmet', 'Capacete'], ['turban', 'Turbante'], ['hood', 'Capuz'], ['headband', 'Faixa'], ['goggles', 'Aviador'], ['crown', 'Coroa'], ['cowboy', 'Vaqueiro'], ['bucket', 'Pescador'], ['rainhat', 'De chuva'], ['tophat', 'Cartola'], ['pirate', 'Pirata']],
  roupa: [['shirt', 'Camisa aberta'], ['shirtClosed', 'Camisa fechada'], ['jersey', 'Camisa de time'], ['tank', 'Regata'], ['uniform', 'Uniforme'], ['cardigan', 'Cardigã'], ['jacket', 'Jaqueta'], ['suit', 'Terno'], ['coat', 'Sobretudo'], ['apron', 'Avental'], ['robe', 'Túnica'], ['leather', 'Jaqueta de couro'], ['hawaii', 'Camisa florida'], ['track', 'Agasalho'], ['cosmic', 'Camisa estrelada'], ['raincoat', 'Capa de chuva'], ['sequin', 'Blazer de lantejoula'], ['scales', 'Jaqueta de escamas']],
  gravata: [['none', 'Sem'], ['tie', 'Gravata'], ['bow', 'Borboleta']],
  estampa: [['none', 'Lisa'], ['stripes', 'Listras'], ['plaid', 'Xadrez'], ['patch', 'Remendo']],
  pescoco: [['none', 'Nada'], ['chain', 'Corrente'], ['medal', 'Medalha'], ['pearls', 'Pérolas'], ['scarf', 'Cachecol'], ['boa', 'Boá'], ['jabot', 'Jabô'], ['cordao', 'Cordão de ouro'], ['moon', 'Colar de lua'], ['tooth', 'Dente de tubarão']],
  oculos: [['none', 'Sem'], ['round', 'Redondos'], ['square', 'Quadrados'], ['gold', 'Dourados'], ['monocle', 'Monóculo'], ['shades', 'Escuros'], ['star', 'De estrela'], ['mask', 'Máscara de baile']],
  brincos: [['none', 'Sem'], ['pearl', 'Pérola'], ['hoop', 'Argola'], ['bolt', 'Raio']],
  fumo: [['none', 'Nada'], ['cigarette', 'Cigarro'], ['cigar', 'Charuto'], ['toothpick', 'Palito']],
  parede: [['plain', 'Lisa'], ['tiles', 'Azulejo'], ['wood', 'Madeira'], ['brick', 'Tijolo'], ['stripes', 'Listrada'], ['curtain', 'Cortina'], ['stars', 'Estrelas'], ['frame', 'Quadro'], ['neon', 'Neon']],
  barriga: [['0', 'Nenhuma'], ['1.2', 'Pouca'], ['2.4', 'Média'], ['3.5', 'Grande']],
  mangas: [['compridas', 'Compridas'], ['arregacadas', 'Arregaçadas']],
  calcado: [['sapato', 'Sapato'], ['bota', 'Bota']],
};
/**
 * Versão 4.1: as peças que se compram na LOJA (ou saem do baú): só aparecem liberadas no provador
 * para quem tem (engine/playerProgression.js, WEARABLES). O sorteio e o elenco nunca usam.
 */
export const PAID = Object.freeze({
  roupa: Object.freeze(['leather', 'hawaii', 'track', 'cosmic', 'raincoat', 'sequin', 'scales']),
  chapeu: Object.freeze(['cowboy', 'bucket', 'rainhat', 'tophat', 'pirate']),
  oculos: Object.freeze(['shades', 'star', 'mask']),
  pescoco: Object.freeze(['cordao', 'moon', 'tooth']),
  brincos: Object.freeze(['bolt']),
  fumo: Object.freeze(['toothpick']),
});
/** O id da peça paga na conta (`veste:<campo>:<opção>`), ou null se a opção é de graça. */
export const paidIdOf = (field, value) => (PAID[field]?.includes(value) ? `veste:${field}:${value}` : null);
/** O que fica no lugar de uma peça paga que a conta não tem. */
const FREE_OF = { roupa: 'shirt', chapeu: 'none', oculos: 'none', pescoco: 'none', brincos: 'none', fumo: 'none' };
/** O estado sem as peças pagas que `owned` (os ids da conta) não tem. */
export function withoutLocked(st, owned = []) {
  let out = st;
  for (const field of Object.keys(PAID)) {
    const id = paidIdOf(field, st[field]);
    if (id && !owned.includes(id)) out = { ...out, [field]: FREE_OF[field] };
  }
  return out;
}
export const LABEL = Object.fromEntries(Object.entries(OPT).map(([k, list]) => [k, Object.fromEntries(list)]));

// ------------------------------------------------------------------ as cores de cada coisa
export const PALETTES = {
  pele: ['#f4d0b0', '#ecc0a0', '#e8b090', '#e0a888', '#d8a070', '#c88a5a', '#c08058', '#b07048', '#a06a42', '#8a5a38', '#7a4a2a', '#5e3820'],
  cabelo: ['#141414', '#1a1008', '#2a1a10', '#3a2412', '#5a3418', '#8a5a2a', '#c08a3a', '#e0b840', '#c8c8c8', '#f0f0f0', '#b8261c', '#e86a2a', '#a83ad0', '#2a6ad0', '#2aa060', '#ff7aa8'],
  iris: ['#5a3420', '#2a1a0a', '#3a6ab0', '#2aa060', '#4a4a40', '#6a3ac8', '#4ad0e0', '#c02a2a'],
  roupa: ['#f0ecd8', '#ffffff', '#2a2a2e', '#5a5e66', '#8a1a1a', '#d82a2a', '#e8781a', '#e8b81a', '#c8981a', '#2a8a4a', '#2a7a7a', '#2f4fb0', '#1e2460', '#5a2aa8', '#8a2a6a', '#ff8ad0', '#6a4220', '#c8a868', '#5a7ab0', '#2e2a26'],
  metal: ['#2a2a2a', '#5a5a5a', '#e6c34a', '#c9962e', '#eeeef4', '#a8141c', '#a02a8a', '#2a6ad0'],
  batom: ['#c3254a', '#a02a5a', '#e02a6a', '#8a2a5a', '#c03a4a', '#7a3a4a'],
  rubor: ['#e06a6a', '#ff7aa0', '#e07a6a', '#e86a6a'],
  parede: ['#6a3a1a', '#24120a', '#4a3420', '#1e140c', '#2a3a6a', '#101830', '#3a4a22', '#141c0c', '#5a1e2a', '#200a10', '#6a4a1a', '#2a1a08', '#4a4e52', '#1a1c1e', '#4a1a3a', '#1a0a16'],
  sapato: ['#3a2a20', '#683a20', '#1a1a1a', '#4a1c24', '#8a5a2a', '#e8e0d0', '#2f4fb0', '#b8261c'],
};

/** O personagem de quem ainda não criou o seu (e o de quem chega de uma versão antiga). */
export const DEFAULT_CHAR = Object.freeze({
  rosto: 'masc', idade: 'adult', ombros: 'comuns', pele: '#b07048',
  queixo: 'round', nariz: 'big', olhos: 'plain', iris: '#3a2412', sobrancelha: 'arched', grossas: false,
  sorriso: '0.6', labios: null, rubor: null, rugas: false, cicatriz: false, denteOuro: true,
  cabelo: 'curly', cabeloCor: '#1a1008',
  bigode: 'big', barba: 'none', porFazer: false, barbaCor: '#1a1008',
  chapeu: 'panama', chapeuCor: '#f0ecd8', chapeuFaixa: '#b8261c', chapeuEmblema: null, bilhete: false,
  roupa: 'shirt', roupaCor: '#e8b81a', roupaGola: '#d82a2a', roupaDetalhe: '#d82a2a', roupaCamisa: '#f0ecd8', calca: '#2e3e5e',
  gravata: 'none', gravataCor: '#8a1a1a', estampa: 'none', estampaCor: '#8a1a1a', distintivo: false, numero: '10',
  pescoco: 'chain', enfeiteCor: '#d82a2a',
  oculos: 'none', oculosCor: '#2a2a2a', brincos: 'none', fumo: 'none',
  parede: 'tiles', paredeCima: '#6a3a1a', paredeBaixo: '#24120a',
  barriga: '0', mangas: 'compridas', calcado: 'sapato', sapatoCor: '#3a2a20',
  ajuste: null,
});

// ------------------------------------------------------------------ a ficha que o jogo desenha
/** O estado do criador → a ficha do jogo (art/portraitSpecs.js) com `vol` (o que só o criador tem). */
export function specOf(st) {
  const s = {
    seed: 7,
    fem: st.rosto === 'fem',
    broad: st.ombros === 'largos',
    skin: st.pele,
    jaw: st.queixo,
    eyes: st.olhos,
    iris: st.iris,
    browShape: st.sobrancelha,
    thickBrows: st.grossas,
    wrinkles: st.rugas,
    scar: st.cicatriz,
    goldTooth: st.denteOuro,
    hair: { style: st.cabelo, color: st.cabeloCor },
    facial: { color: st.barbaCor },
    bg: [st.paredeCima, st.paredeBaixo],
    bgPattern: st.parede,
  };
  if (st.nariz === 'big' || st.nariz === 'hook') s.nose = st.nariz;
  if (st.labios) s.lip = st.labios;
  if (st.rubor) s.blush = st.rubor;
  if (st.bigode !== 'none') s.facial.mustache = st.bigode;
  if (st.barba !== 'none') s.facial.beard = st.barba;
  if (st.porFazer) s.facial.stubble = true;
  if (st.chapeu !== 'none') {
    s.hat = { type: st.chapeu, color: st.chapeuCor, band: st.chapeuFaixa, visor: st.chapeuFaixa };
    if (st.chapeuEmblema) s.hat.emblem = st.chapeuEmblema;
    if (st.bilhete && st.chapeu === 'cap') s.hat.ticket = true;
  }
  if (st.oculos !== 'none') s.glasses = { type: st.oculos, color: st.oculosCor };
  if (st.brincos !== 'none') s.earrings = st.brincos;
  if (st.fumo !== 'none') s.smokes = st.fumo;
  // versão 4.1: as roupas da loja são feitas em cima das de sempre (a jaqueta, a camisa aberta)
  const base = { shirtClosed: 'shirt', leather: 'jacket', track: 'jacket', hawaii: 'shirt', cosmic: 'shirt', raincoat: 'coat', sequin: 'suit', scales: 'jacket' }[st.roupa] ?? st.roupa;
  const o = { type: base, color: st.roupaCor, collar: st.roupaGola, accent: st.roupaDetalhe, shirt: st.roupaCamisa };
  if (st.roupa === 'shirtClosed') o.buttons = true;
  if (st.roupa === 'leather') {
    o.leather = true;
    // (a gola alta é do próprio couro)
    o.accent = st.roupaCor;
  }
  if (st.roupa === 'track') o.track = st.roupaDetalhe;
  if (st.roupa === 'hawaii') o.flowers = st.roupaDetalhe;
  if (st.roupa === 'cosmic') o.stars = st.roupaDetalhe;
  if (st.roupa === 'raincoat') o.rain = true;
  if (st.roupa === 'sequin') o.sequins = st.roupaDetalhe;
  if (st.roupa === 'scales') o.scales = st.roupaDetalhe;
  if (s.fem) o.skirt = st.calca;
  else o.pants = st.calca;
  if (st.gravata === 'tie') o.tie = st.gravataCor;
  if (st.gravata === 'bow') o.bow = st.gravataCor;
  if (st.estampa === 'stripes') o.stripes = st.estampaCor;
  if (st.estampa === 'plaid') o.plaid = st.estampaCor;
  if (st.estampa === 'patch') o.patch = st.estampaCor;
  if (st.distintivo) o.badge = true;
  if (st.roupa === 'jersey') o.number = String(st.numero || '0');
  if (st.pescoco === 'chain' || st.pescoco === 'medal') o.chain = true;
  if (st.pescoco === 'cordao') o.cordao = true;
  if (st.pescoco === 'moon') o.moon = true;
  if (st.pescoco === 'tooth') o.tooth = true;
  if (st.pescoco === 'medal') o.medal = true;
  if (st.pescoco === 'pearls') o.pearls = true;
  if (st.pescoco === 'scarf') o.scarf = st.enfeiteCor;
  if (st.pescoco === 'boa') o.boa = st.enfeiteCor;
  if (st.pescoco === 'jabot') o.jabot = true;
  s.outfit = o;
  s.vol = {
    age: st.idade,
    smile: Number(st.sorriso),
    nose: st.nariz,
    belly: Number(st.barriga) || 0,
    rolled: st.mangas === 'arregacadas',
    boots: st.calcado === 'bota',
    shoe: st.sapatoCor,
    ...(st.ajuste ?? {}),
  };
  return s;
}

// ------------------------------------------------------------------ o código curto
const HEX = /^[0-9a-f]{6}$/;
const D36 = '0123456789abcdefghijklmnopqrstuvwxyz';
/** A ordem do código: [campo, tipo]. Só cresce no fim (e com outro prefixo). */
const SCHEMA = [
  ['rosto', 'e'], ['idade', 'e'], ['ombros', 'e'], ['pele', 'c'], ['queixo', 'e'], ['nariz', 'e'], ['olhos', 'e'], ['iris', 'c'],
  ['sobrancelha', 'e'], ['grossas', 'b'], ['sorriso', 'n', -10, 12], ['labios', 'c?'], ['rubor', 'c?'], ['rugas', 'b'], ['cicatriz', 'b'],
  ['denteOuro', 'b'], ['cabelo', 'e'], ['cabeloCor', 'c'], ['bigode', 'e'], ['barba', 'e'], ['porFazer', 'b'], ['barbaCor', 'c'],
  ['chapeu', 'e'], ['chapeuCor', 'c'], ['chapeuFaixa', 'c'], ['chapeuEmblema', 'c?'], ['bilhete', 'b'], ['roupa', 'e'], ['roupaCor', 'c'],
  ['roupaGola', 'c'], ['roupaDetalhe', 'c'], ['roupaCamisa', 'c'], ['calca', 'c'], ['gravata', 'e'], ['gravataCor', 'c'], ['estampa', 'e'],
  ['estampaCor', 'c'], ['distintivo', 'b'], ['numero', 'i', 0, 99], ['pescoco', 'e'], ['enfeiteCor', 'c'], ['oculos', 'e'], ['oculosCor', 'c'],
  ['brincos', 'e'], ['fumo', 'e'], ['parede', 'e'], ['paredeCima', 'c'], ['paredeBaixo', 'c'], ['barriga', 'n', 0, 40], ['mangas', 'e'],
  ['calcado', 'e'], ['sapatoCor', 'c'],
];
/** Os ajustes finos do elenco: [nome, mínimo, máximo] (×10 no código, "--" quando não tem). */
const TWEAKS = [
  ['bags', 0, 30],
  ['hairLine', -80, 80],
  ['ear', -30, 30],
];
export const CHAR_CODE_MAX = 200;

const enc2 = (v, min, max) => {
  const n = Math.max(min, Math.min(max, Math.round(v))) - min;
  return D36[Math.floor(n / 36)] + D36[n % 36];
};

/** O estado → o código ("c1…"). */
export function encodeChar(st) {
  const s = sanitizeChar(st);
  let out = 'c1';
  for (const [k, t, a, b] of SCHEMA) {
    const v = s[k];
    if (t === 'e') out += D36[Math.max(0, OPT[k].findIndex(([id]) => id === v))];
    else if (t === 'b') out += v ? '1' : '0';
    else if (t === 'c') out += v.slice(1);
    else if (t === 'c?') out += v ? v.slice(1) : '-';
    else if (t === 'n') out += enc2(Number(v) * 10, a, b);
    else if (t === 'i') out += enc2(Number(v), a, b);
  }
  for (const [k, a, b] of TWEAKS) out += s.ajuste && Number.isFinite(s.ajuste[k]) ? enc2(s.ajuste[k] * 10, a, b) : '--';
  return out;
}

/** O código → o estado (ou null, se não for um código que este jogo escreve). */
export function decodeChar(code) {
  if (typeof code !== 'string' || code.length > CHAR_CODE_MAX || !code.startsWith('c1')) return null;
  let at = 2;
  const take = (n) => {
    const s = code.slice(at, at + n);
    at += n;
    return s.length === n ? s : null;
  };
  const dec2 = (s, min, max) => {
    if (!s || !/^[0-9a-z]{2}$/.test(s)) return null;
    const n = D36.indexOf(s[0]) * 36 + D36.indexOf(s[1]) + min;
    return n >= min && n <= max ? n : null;
  };
  const st = {};
  for (const [k, t, a, b] of SCHEMA) {
    if (t === 'e') {
      const c = take(1);
      const i = c === null ? -1 : D36.indexOf(c);
      if (i < 0 || i >= OPT[k].length) return null;
      st[k] = OPT[k][i][0];
    } else if (t === 'b') {
      const c = take(1);
      if (c !== '0' && c !== '1') return null;
      st[k] = c === '1';
    } else if (t === 'c' || t === 'c?') {
      if (t === 'c?' && code[at] === '-') {
        at += 1;
        st[k] = null;
        continue;
      }
      const c = take(6);
      if (!c || !HEX.test(c)) return null;
      st[k] = `#${c}`;
    } else if (t === 'n') {
      const n = dec2(take(2), a, b);
      if (n === null) return null;
      st[k] = String(n / 10);
    } else if (t === 'i') {
      const n = dec2(take(2), a, b);
      if (n === null) return null;
      st[k] = String(n);
    }
  }
  const aj = {};
  for (const [k, a, b] of TWEAKS) {
    const s = take(2);
    if (s === null) return null;
    if (s === '--') continue;
    const n = dec2(s, a, b);
    if (n === null) return null;
    aj[k] = n / 10;
  }
  if (at !== code.length) return null;
  st.ajuste = Object.keys(aj).length ? aj : null;
  return st;
}

const okColor = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Qualquer coisa → um estado que vale (o que não vale volta para o padrão). */
export function sanitizeChar(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const st = { ...DEFAULT_CHAR };
  for (const [k, t, a, b] of SCHEMA) {
    const v = r[k];
    if (t === 'e') {
      if (OPT[k].some(([id]) => id === String(v))) st[k] = String(v);
    } else if (t === 'b') {
      if (typeof v === 'boolean') st[k] = v;
    } else if (t === 'c') {
      if (okColor(v)) st[k] = v.toLowerCase();
    } else if (t === 'c?') {
      if (v === null) st[k] = null;
      else if (okColor(v)) st[k] = v.toLowerCase();
    } else if (t === 'n') {
      const n = Number(v);
      if (Number.isFinite(n)) st[k] = String(Math.max(a, Math.min(b, Math.round(n * 10))) / 10);
    } else if (t === 'i') {
      const n = Number(String(v ?? '').replace(/\D/g, '').slice(0, 2));
      if (String(v ?? '').replace(/\D/g, '') !== '' && Number.isFinite(n)) st[k] = String(Math.max(a, Math.min(b, n)));
    }
  }
  if (r.ajuste && typeof r.ajuste === 'object') {
    const aj = {};
    for (const [k, a, b] of TWEAKS) if (Number.isFinite(r.ajuste[k])) aj[k] = Math.max(a, Math.min(b, Math.round(r.ajuste[k] * 10))) / 10;
    st.ajuste = Object.keys(aj).length ? aj : null;
  }
  return st;
}

/** Um código que vale? (o que chega da rede passa por aqui) */
export const isCharCode = (code) => decodeChar(code) !== null;

const HEX6 = /^#[0-9a-fA-F]{6}$/;
const noWall = (k, v) => (k === 'bg' || k === 'bgPattern' ? undefined : v);
/**
 * O que aparece no desenho de uma ficha (`specOf`), sem a parede: duas fichas com a mesma chave
 * saem iguais (a cor do chapéu de quem está sem chapéu, por exemplo, não muda nada).
 */
export const lookKeyOf = (spec) => JSON.stringify(spec, noWall);
/**
 * A forma de uma ficha: o que sobra tirando as cores (e a parede). Duas fichas com a mesma forma
 * têm os mesmos tons e materiais pixel a pixel; só a pintura muda (tools/volume/custom.mjs).
 */
export const shapeKeyOf = (spec) => JSON.stringify(spec, (k, v) => (k === 'bg' || k === 'bgPattern' ? undefined : typeof v === 'string' && HEX6.test(v) ? '#' : v));

/** A chave do personagem no jogo (o mesmo código, a mesma chave, em qualquer aparelho). */
export function charKeyOf(code) {
  let h = 0x811c9dc5;
  for (let i = 0; i < code.length; i += 1) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `cz${h.toString(36)}`;
}
export const isCharKey = (key) => typeof key === 'string' && /^cz[0-9a-z]{1,8}$/.test(key);

// ------------------------------------------------------------------ o sorteio
/** Um personagem ao acaso (que faça sentido: mulher sem bigode, coroa com mais chance de ruga...). */
export function randomChar(rand = Math.random) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  // (versão 4.1: o sorteio nunca dá uma peça da loja)
  const ids = (k) => OPT[k].map(([v]) => v).filter((v) => !PAID[k]?.includes(v));
  const fem = rand() < 0.45;
  const P = PALETTES;
  const hairC = rand() < 0.85 ? pick(P.cabelo.slice(0, 10)) : pick(P.cabelo);
  const idade = pick(ids('idade'));
  const chapeu = rand() < 0.45 ? 'none' : pick(ids('chapeu').slice(1));
  return sanitizeChar({
    rosto: fem ? 'fem' : 'masc',
    idade,
    ombros: !fem && rand() < 0.35 ? 'largos' : 'comuns',
    pele: pick(P.pele),
    queixo: pick(fem ? ['round', 'thin', 'long'] : ids('queixo')),
    nariz: fem ? pick(['fem', 'fem', 'mid']) : pick(['mid', 'big', 'hook', 'mid']),
    olhos: fem ? pick(['lashes', 'lashes', 'plain', 'sleepy']) : pick(['plain', 'tired', 'sleepy', 'narrow']),
    iris: pick(P.iris.slice(0, 5)),
    sobrancelha: fem ? pick(['soft', 'arched', 'plain']) : pick(ids('sobrancelha')),
    grossas: !fem && rand() < 0.25,
    sorriso: pick(ids('sorriso')),
    labios: fem && rand() < 0.7 ? pick(P.batom) : null,
    rubor: rand() < (fem ? 0.5 : 0.15) ? pick(P.rubor) : null,
    rugas: rand() < (idade === 'old' ? 0.6 : 0.1),
    cicatriz: rand() < 0.1,
    denteOuro: rand() < 0.15,
    cabelo: fem ? pick(['bun', 'volume', 'curly', 'long', 'bob', 'short']) : pick(ids('cabelo')),
    cabeloCor: idade === 'old' && rand() < 0.6 ? pick(['#c8c8c8', '#f0f0f0']) : hairC,
    bigode: fem ? 'none' : rand() < 0.5 ? pick(ids('bigode').slice(1)) : 'none',
    barba: fem ? 'none' : rand() < 0.2 ? pick(['full', 'long']) : 'none',
    porFazer: !fem && rand() < 0.2,
    barbaCor: hairC,
    chapeu,
    chapeuCor: pick(P.roupa),
    chapeuFaixa: pick(P.roupa),
    chapeuEmblema: rand() < 0.5 ? pick(P.roupa) : null,
    bilhete: chapeu === 'cap' && rand() < 0.4,
    roupa: pick(ids('roupa')),
    roupaCor: pick(P.roupa),
    roupaGola: pick(P.roupa),
    roupaDetalhe: pick(P.roupa),
    roupaCamisa: pick(P.roupa),
    calca: pick(P.roupa),
    gravata: rand() < 0.25 ? pick(['tie', 'bow']) : 'none',
    gravataCor: pick(P.roupa),
    estampa: rand() < 0.3 ? pick(['stripes', 'plaid', 'patch']) : 'none',
    estampaCor: pick(P.roupa),
    distintivo: false,
    numero: String(Math.floor(rand() * 99) + 1),
    pescoco: rand() < 0.5 ? 'none' : pick(ids('pescoco').slice(1)),
    enfeiteCor: pick(P.roupa),
    oculos: rand() < 0.7 ? 'none' : pick(ids('oculos').slice(1)),
    oculosCor: pick(P.metal),
    brincos: rand() < (fem ? 0.6 : 0.12) ? pick(['pearl', 'hoop']) : 'none',
    fumo: rand() < 0.15 ? pick(['cigarette', 'cigar']) : 'none',
    parede: pick(ids('parede')),
    paredeCima: pick(P.parede.filter((_, i) => i % 2 === 0)),
    paredeBaixo: pick(P.parede.filter((_, i) => i % 2 === 1)),
    barriga: fem ? pick(['0', '0', '1.2']) : pick(['0', '0', '1.2', '2.4', '3.5']),
    mangas: rand() < 0.25 ? 'arregacadas' : 'compridas',
    calcado: !fem && rand() < 0.2 ? 'bota' : 'sapato',
    sapatoCor: fem ? pick(['#4a1c24', '#1a1a1a', '#b8261c']) : pick(['#3a2a20', '#683a20', '#1a1a1a']),
    ajuste: null,
  });
}

/**
 * Muda o estado com `patch` e tira os ajustes finos do elenco que deixaram de valer (a olheira é a
 * do rosto dele; a linha do cabelo, a do corte dele).
 */
export function applyPatch(st, patch) {
  const next = { ...st, ...patch };
  if (next.ajuste && !('ajuste' in patch)) {
    const aj = { ...next.ajuste };
    if (['olhos', 'idade', 'rugas', 'rosto'].some((k) => k in patch)) delete aj.bags;
    if ('cabelo' in patch || 'chapeu' in patch) delete aj.hairLine;
    next.ajuste = Object.keys(aj).length ? aj : null;
  }
  return next;
}
