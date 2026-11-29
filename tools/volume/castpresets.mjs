// node tools/volume/castpresets.mjs — o elenco como ponto de partida do criador de personagem: a
// ficha de cada um (art/portraitSpecs.js) virando o código do criador, com o que o motor tira das
// tabelas dele (a idade, o sorriso, os ajustes, a barriga, as mangas, a bota, o sapato). Grava
// src/character/castPresets.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { paramsOf } from './cast.mjs';

const root = new URL('../../', import.meta.url);
const { PORTRAITS } = await import(new URL('src/components/art/portraitSpecs.js', root).href);
const { RIVALS } = await import(new URL('src/data/rivals.js', root).href);
const { encodeChar, decodeChar, sanitizeChar } = await import(new URL('src/character/charModel.js', root).href);
const seatSrc = readFileSync(new URL('tools/volume/seat.mjs', root), 'utf8');
const BELLY = Function(`return ${/const BELLY = (\{[^}]*\});/.exec(seatSrc)[1]}`)();
const ROLLED = new Set(Function(`return ${/const ROLLED = new Set\((\[[^\]]*\])\);/.exec(seatSrc)[1]}`)());
const BOOT = new Set([.../const boot = (.*);/.exec(seatSrc)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]));
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mixHex = (a, b, t) => toHex(hx(a).map((v, i) => v + (hx(b)[i] - v) * t));
const TITLES = ['Dona', 'Seu', 'Dama', 'Madama', 'Sargento', 'Doutor'];
const out = [];
for (const [key, r] of Object.entries(RIVALS)) {
  if (key === 'donoDaNoite') continue;
  const sp = PORTRAITS[key];
  if (!sp) continue;
  const P = paramsOf(key, sp);
  const o = sp.outfit ?? { type: 'shirt', color: '#5a5a5a' };
  const h = sp.hat ?? null;
  const hairC = sp.hair?.color ?? sp.facial?.color ?? '#2a1a10';
  const color = o.color ?? '#5a5a5a';
  const loose = ['#3e3a36', '#2e3e5e', '#5a4e38', '#3a3a48', '#4a3424'][(sp.seed ?? 0) % 5];
  const st = sanitizeChar({
    rosto: sp.fem ? 'fem' : 'masc', idade: P.age, ombros: sp.broad ? 'largos' : 'comuns', pele: sp.skin ?? '#d8a070',
    queixo: P.jaw, nariz: P.nose, olhos: sp.eyes ?? 'plain', iris: sp.iris ?? '#5a3420', sobrancelha: P.brow,
    grossas: Boolean(sp.thickBrows), sorriso: P.smile, labios: sp.lip ?? null, rubor: sp.blush ?? null,
    rugas: Boolean(sp.wrinkles), cicatriz: Boolean(sp.scar), denteOuro: Boolean(sp.goldTooth),
    cabelo: sp.hair?.style ?? 'short', cabeloCor: hairC, bigode: P.stache ?? 'none', barba: sp.facial?.beard ?? 'none',
    porFazer: Boolean(sp.facial?.stubble), barbaCor: sp.facial?.color ?? hairC,
    chapeu: h?.type ?? 'none', chapeuCor: h?.color ?? '#5a3a22', chapeuFaixa: h?.band ?? h?.visor ?? mixHex(h?.color ?? '#5a3a22', '#000000', 0.45),
    chapeuEmblema: h?.emblem ?? null, bilhete: Boolean(h?.ticket),
    roupa: o.type === 'shirt' && o.buttons ? 'shirtClosed' : o.type, roupaCor: color,
    roupaGola: o.collar ?? mixHex(color, '#ffffff', 0.25), roupaDetalhe: o.accent ?? o.collar ?? mixHex(color, '#ffffff', 0.25),
    roupaCamisa: o.shirt ?? '#f0f0f0',
    calca: sp.fem ? (o.skirt ?? '#3a3444') : (o.pants ?? (['uniform', 'suit', 'coat'].includes(o.type) ? color : o.type === 'jacket' ? '#2e3e5e' : loose)),
    gravata: o.tie ? 'tie' : o.bow ? 'bow' : 'none', gravataCor: o.tie ?? o.bow ?? '#a01a2a',
    estampa: o.stripes ? 'stripes' : o.plaid ? 'plaid' : o.patch ? 'patch' : 'none', estampaCor: o.stripes ?? o.plaid ?? o.patch ?? '#8a1a1a',
    distintivo: Boolean(o.badge), numero: String(o.number ?? '10'),
    pescoco: o.medal ? 'medal' : o.chain ? 'chain' : o.pearls ? 'pearls' : o.scarf ? 'scarf' : o.boa ? 'boa' : o.jabot ? 'jabot' : 'none',
    enfeiteCor: o.scarf ?? o.boa ?? '#c42a22', oculos: sp.glasses?.type ?? 'none', oculosCor: sp.glasses?.color ?? '#3a3a3a',
    brincos: sp.earrings ?? 'none', fumo: sp.smokes ?? 'none', parede: sp.bgPattern ?? 'plain',
    paredeCima: (sp.bg ?? ['#3a2a1e', '#1a120c'])[0], paredeBaixo: (sp.bg ?? ['#3a2a1e', '#1a120c'])[1],
    barriga: BELLY[key] ?? 0, mangas: ROLLED.has(key) ? 'arregacadas' : 'compridas', calcado: BOOT.has(key) ? 'bota' : 'sapato',
    sapatoCor: sp.fem ? '#4a1c24' : key === 'tioZe' ? '#683a20' : '#3a2a20',
    ajuste: { bags: P.bags, ...(P.hairLine ? { hairLine: P.hairLine } : {}), ...(P.ear ? { ear: P.ear } : {}) },
  });
  const code = encodeChar(st);
  if (!decodeChar(code)) throw new Error(`${key}: o código não volta`);
  const words = r.name.split(' ');
  const short = TITLES.includes(words[0]) ? words[1] : words[0] === 'Tio' ? `${words[0]} ${words[1]}` : words[0];
  out.push({ key, name: r.name, short, code });
}
const file = new URL('src/character/castPresets.js', root);
writeFileSync(
  file,
  `// gerado por tools/volume/castpresets.mjs (não editar à mão): o elenco como ponto de partida do\n// criador de personagem (o código de cada um, com o apelido da plaquinha).\nexport const CAST_PRESETS = Object.freeze(${JSON.stringify(out, null, 1)});\n`,
);
console.log(out.length, 'personagens', out[0].code.length, 'letras no código');
