// src/engine/audioSynth.js
// Motor de áudio procedural do Buxaria (Patch 0.5.4: direção de áudio nova).
//
// Grafo:   vozes da música → musicBus → muffle → bossLow → bossHigh ─┐
//          vozes dos efeitos → sfxBus ──────────────────────────────┼→ warmth (passa-baixa 2800 Hz) → master → limiter → ceiling → saída
//          ambiente (ambBus), som do dano e a abertura ────────────────────────────────────→ master
//          (Versão 1.1: bossLow/bossHigh só pesam na partida de chefe; o limiter segura tudo em -6 dB)
//
// - Textura analógica quente: tudo passa por um passa-baixa em 2800 Hz (abre para 4500 Hz na tensão).
// - Ducking: pedra batendo, dano de coração e a voz do rival abaixam a música 30% por 200 ms e ela volta suave.
// - Trilha adaptativa (~128 BPM): bossa-funk com contrabaixo acústico sintetizado (decay natural) e piano
//   elétrico (senoides com tremolo). Com 1–2 corações de alguém, entra a camada de tensão: hi-hats rápidos,
//   filtro aberto e andamento um pouco mais rápido. Vitória da partida: fanfarra maior e só então a trilha
//   suave da Loja Clandestina.
// - SFX táteis: a pedra é osso/marfim (800 Hz, 15 ms) + baque oco da mesa (120 Hz, 80 ms), pitch ±5%.
//   Pedras de grife com timbre próprio (ouro tilintando, rubi sub-grave, cristal com eco de sino).
// - iOS: no máximo 6 vozes soando ao mesmo tempo, contando cada oscilador/fonte de ruído (um acorde de 3 notas
//   são 3 vozes). Estourou: a voz mais velha e menos importante (música antes de efeito) sai com fade de 15 ms.
//   Cada nota termina com .stop() + .disconnect() de todos os nós e as referências zeradas.

import { juice } from './juiceBus.js';

const MUTE_KEY = 'buxaria:muted';

function readMuted() {
  try {
    return globalThis.localStorage?.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(value) {
  try {
    globalThis.localStorage?.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // armazenamento bloqueado: o mudo vale só nesta sessão
  }
}

/** Polifonia máxima: fontes soando ao mesmo tempo (osciladores e ruído; música e efeitos somados). */
export const MAX_VOICES = 6;
/** Corte do passa-baixa da saída geral (vinil quente) e na camada de tensão. */
export const WARM_CUTOFF = 2800;
export const TENSE_CUTOFF = 4500;
const WARM_Q = 1.6;
/** Ducking: quanto a música desce (fator) e por quanto tempo fica baixa (s). */
export const DUCK_LEVEL = 0.7;
export const DUCK_HOLD = 0.2;
const DUCK_RELEASE = 0.35;
/** Prioridade na hora de cortar uma voz quando a polifonia estoura (menor sai primeiro). */
const PRIORITY = { music: 0, voice: 1, sfx: 2 };
/** Versão 2.35: o abafador da trilha aberto e fechado (Hz), o quanto ela baixa e por quanto tempo. */
const MUFFLE_OPEN = 20000;
const MUFFLE_SHUT = 420;
const HURT_DUCK = 0.3;
const HURT_HOLD = 2.6;
const HURT_RECOVER = 2.4;

/**
 * Versão 2.5: o coração de fundo quando você está encurralado (nível 1 a 3). Batimentos por
 * minuto (o CSS da silhueta vermelha usa o mesmo ritmo), força de cada batida e quanto a
 * trilha abaixa por baixo dele.
 */
export const HEARTBEAT_BPM = Object.freeze([0, 66, 92, 124]);
const HEART_PEAK = [0, 0.3, 0.42, 0.56];
const HEART_DUCK = [1, 0.85, 0.62, 0.42];

/**
 * Patch 0.9.0: dentro da música, quem cede a vaga primeiro quando a polifonia estoura (menor
 * = mais descartável): chimbal antes do sino, do arpejo e do bumbo; a harmonia e o baixo por
 * último. Tudo abaixo de PRIORITY.voice: efeito e fala sempre passam na frente da trilha.
 */
const MUSIC = { hat: 0, bell: 0.05, snare: 0.1, lead: 0.15, kick: 0.25, harmony: 0.3, toll: 0.32, bass: 0.35 };

/**
 * Instantes (s) em que a luz apaga na entrada do Dono, iguais aos degraus do CSS
 * entrada em pixel art (components/secretPixel.js, 1,5 s): 3 apagadas que voltam e a queimada final (`FLICKER_OUT`),
 * abaixo de 3 piscadas por segundo.
 */
export const FLICKER_CUTS = [0.14, 0.6, 1.1];
export const FLICKER_OUT = 1.42;
/** Andamento base e o empurrão da camada de tensão. */
export const BASE_BPM = 128;
const TENSION_TEMPO = 1.08;
/**
 * Versão 1.1: o aperto da partida (a última pedra do rival, o seu último coração ou a sequência
 * de múltiplos de 5 em 4x ou mais): a trilha anda 10% mais rápida, com o chimbal da tensão e o
 * bumbo marcando os quatro tempos. O andamento desliza até o alvo (TEMPO_GLIDE por semicolcheia,
 * ~1 compasso), sem degrau.
 */
export const RUSH_TEMPO = 1.1;
export const RUSH_STREAK = 4;
const TEMPO_GLIDE = 0.1;
/**
 * Versão 1.1: a partida de chefe pesa mais: prateleira grave (+5 dB abaixo de 120 Hz) e o agudo
 * um pouco mais escuro (-3 dB acima de 3,2 kHz), só na trilha. Fora do chefe os dois filtros
 * ficam em 0 dB (transparentes).
 */
export const BOSS_WEIGHT = Object.freeze({ lowFreq: 120, lowGain: 5, highFreq: 3200, highGain: -3 });
/**
 * Versão 1.1: o limitador da saída (transparente: só age nos picos de combo somados). O
 * compressor do Web Audio soma sozinho um ganho de compensação (~+3,4 dB com estes valores);
 * `ceiling` (-1 dB) é a folga depois dele: o ataque de 3 ms deixa escapar um fio de pico e
 * o teto garante que nem esse fio chegue a 0 dBFS.
 */
export const LIMITER = Object.freeze({ threshold: -6, knee: 3, ratio: 16, attack: 0.003, release: 0.15, ceiling: 0.89 });
/** Fanfarra da vitória: a música fica parada esse tempo e a próxima faixa entra depois (s). */
const FANFARE_HOLD = 2.2;
/** Sequenciador: agenda notas com antecedência (s) a cada tique (ms). */
const LOOKAHEAD = 0.12;
const TICK_MS = 25;

const SILENT = 0.0001;
const midi = (m) => 440 * 2 ** ((m - 69) / 12);

// --- PERFIS DE VOZ ---
// baseFreq (Hz), mod (variação por sílaba, Hz), type (onda), speed (ms por letra)
const VOICE_PROFILES = {
  tioZe: { baseFreq: 110, mod: 35, type: 'triangle', speed: 85 }, // voz rouca, grave de fumante
  donaNeide: { baseFreq: 340, mod: 70, type: 'sine', speed: 65 }, // aguda e ranzinza
  marcao: { baseFreq: 80, mod: 25, type: 'sawtooth', speed: 100 }, // caminhoneiro pesado
  seuArlindo: { baseFreq: 130, mod: 40, type: 'square', speed: 90 }, // chefe fanfarrão
  default: { baseFreq: 160, mod: 50, type: 'triangle', speed: 75 },
  tonho: { baseFreq: 190, mod: 60, type: 'square', speed: 55 }, // entregador apressado
  baiano: { baseFreq: 150, mod: 55, type: 'triangle', speed: 80 }, // malemolente
  valdir: { baseFreq: 95, mod: 30, type: 'sawtooth', speed: 95 }, // rouco de oficina
  serginho: { baseFreq: 230, mod: 80, type: 'square', speed: 50 }, // ligeiro, fala atropelando
  cida: { baseFreq: 290, mod: 60, type: 'sine', speed: 70 }, // tia da marmita
  paulinho: { baseFreq: 200, mod: 40, type: 'triangle', speed: 70 }, // vaidoso
  tiao: { baseFreq: 120, mod: 30, type: 'sawtooth', speed: 60 }, // seco e rápido
  beto: { baseFreq: 140, mod: 45, type: 'triangle', speed: 75 }, // macio de banqueiro
  carlinhos: { baseFreq: 210, mod: 70, type: 'square', speed: 55 }, // batedor de carteira
  bigode: { baseFreq: 105, mod: 30, type: 'triangle', speed: 90 }, // gordo e satisfeito
  sofia: { baseFreq: 260, mod: 90, type: 'sine', speed: 95 }, // mística, arrastada
  fausto: { baseFreq: 125, mod: 15, type: 'sine', speed: 85 }, // frio, monótono
  alemao: { baseFreq: 85, mod: 25, type: 'square', speed: 95 }, // ferro velho
  comendador: { baseFreq: 95, mod: 35, type: 'triangle', speed: 110 }, // grave, sem pressa
  donoDaNoite: { baseFreq: 70, mod: 20, type: 'sawtooth', speed: 140 }, // do fundo do poço, devagar
  valtinho: { baseFreq: 118, mod: 42, type: 'triangle', speed: 72 }, // atendente da Loja Clandestina, com o palito na boca
  corvo: { baseFreq: 72, mod: 18, type: 'sawtooth', speed: 105 }, // Corvo da Madrugada: sussurro grave no escuro do beco
  seuTiao: { baseFreq: 150, mod: 55, type: 'triangle', speed: 90 }, // Seu Tião das Moedas: velho risonho, sem pressa
  voJuca: { baseFreq: 132, mod: 38, type: 'triangle', speed: 34 }, // Vô Juca (tutorial): vozinha de vô, fala ligeiro pra aula não arrastar
  // versão 1.4
  juvenal: { baseFreq: 145, mod: 30, type: 'triangle', speed: 80 }, // cobrador de pasta, voz de cartório
  zeca: { baseFreq: 175, mod: 65, type: 'square', speed: 60 }, // charreteiro aos berros
  marquinhos: { baseFreq: 200, mod: 70, type: 'square', speed: 50 }, // cobrador de van, atropela as palavras
  nelsinho: { baseFreq: 165, mod: 35, type: 'triangle', speed: 78 }, // contador de pontos, certinho
  geraldo: { baseFreq: 78, mod: 12, type: 'sine', speed: 130 }, // coveiro, quase não fala
  genesio: { baseFreq: 185, mod: 75, type: 'square', speed: 58 }, // camelô da rifa, gritando o bilhete
  soro: { baseFreq: 310, mod: 85, type: 'sine', speed: 88 }, // madame do ponto chic, arrastada
  brandao: { baseFreq: 100, mod: 28, type: 'sawtooth', speed: 70 }, // sargento, seco e mandão
  odete: { baseFreq: 270, mod: 45, type: 'sine', speed: 100 }, // agiota velhinha, doce e gelada
  valtinhoRenegado: { baseFreq: 108, mod: 40, type: 'sawtooth', speed: 76 }, // o ex-sócio do Valtinho, rouco
};

/** ids do jogo → perfis acima. */
const VOICE_ALIASES = { neide: 'donaNeide', arlindo: 'seuArlindo' };

/** ids das pedras de grife no jogo → nomes usados no motor. */
const ENHANCEMENT_ALIASES = { ouro: 'gold', cristal: 'crystal', rubi: 'ruby', chumbo: 'lead', fantasma: 'ghost', ambar: 'amber', obsidiana: 'obsidian' };

/** Letras que não fazem som (pausa natural da fala). */
export const SILENT_CHARS = new Set([' ', '.', ',', '!', '?', '…', '-', ':', ';']);

export const voiceProfile = (character) => VOICE_PROFILES[VOICE_ALIASES[character] ?? character] ?? VOICE_PROFILES.default;

// --- TRILHAS ---
// Um compasso = 16 semicolcheias. `chords`: um acorde por compasso, com a fundamental do baixo
// (midi) e a abertura do piano elétrico (midi, sem a fundamental). `bass`: passo → intervalo em
// semitons a partir da fundamental. `comp`: passo → duração (s) do acorde do piano. `kick`, `rim`:
// passos da percussão base. `level`: volume da faixa.
// Patch 0.8.2, `style: 'electric'` (chefes): o baixo vira serra saturada com filtro varrendo, o
// piano vira power chord distorcido, entra um arpejo de onda quadrada (`lead`: passo → intervalo),
// caixa (`snare`), chimbal em semicolcheia (`hats`) e o bumbo fica mais pesado. `cutoff` abre o
// passa-baixa da saída enquanto a faixa toca.
// Patch 0.9.0: um estilo (e uma faixa) por chefe, ver KITS: 'samba' (Seu Arlindo: órgão, cuíca,
// agogô em `bells` e ganzá), 'iron' (Beto Cigano: serra esmagada, power chord grave, batidas de
// metal em `clank`), 'electric' (Comendador) e 'ritual' (Dono da Noite: pad longo, arpejo de
// vidro nas notas do acorde — `lead` com [índice da nota, oitava] — e um sino a cada `toll`
// compassos). `hats`: true/'16' (semicolcheias), '8' (colcheias), 'off' (contratempos) ou
// 'shaker' (ganzá).
// Versão 1.4: mais 5 kits, um por chefe novo: 'rifa' (Genésio: sanfona de órgão e zabumba),
// 'chic' (Dama Soró: cordas e vibrafone), 'ronda' (Sargento Brandão: tuba e metais de marcha),
// 'agiota' (Dona Odete: órgão escuro e relógio) e 'contrabando' (Valtinho: o lounge da loja elétrico).
/**
 * Versão 4.1: o boteco ao vivo, por baixo das músicas do mapa BOTECO (a do boteco e a do Seu
 * Arlindo): a conversa do bar, o murmúrio de arquibancada da TV, garrafas e copos e, baixinho, o
 * radinho do balcão. Um laço de 92 s (assets/audio/boteco-ambiente.mp3), em 7% no volume de música
 * padrão (acompanha o controle de música; no mudo, some).
 */
export const AMBIENCE_OF = Object.freeze({ botecoJazz: 'boteco', bossArlindo: 'boteco' });
export const AMBIENCE_LEVEL = 0.07;
const AMBIENCE_REF_MUSIC = 0.4;
const AMBIENCE_URL = { boteco: () => import('../assets/audio/boteco-ambiente.mp3?url').then((m) => m.default) };
const ambienceCache = new Map();
/** Traz e decodifica o laço `name` uma vez (null se não der: o jogo segue só com a música). */
function loadAmbience(ctx, name) {
  if (!ambienceCache.has(name)) {
    const job = (AMBIENCE_URL[name]?.() ?? Promise.resolve(null))
      .then((url) => (url ? fetch(url) : null))
      .then((res) => (res && res.ok ? res.arrayBuffer() : null))
      .then((data) => (data ? new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)) : null))
      .catch(() => null);
    ambienceCache.set(name, job);
  }
  return ambienceCache.get(name);
}

export const TRACKS = {
  // Boteco da Esquina: bossa-funk em ii-V-I, contrabaixo andando e piano elétrico macio
  botecoJazz: {
    bpm: BASE_BPM,
    swing: 0.12,
    level: 0.55, // versão 4.1: alinhada (-23.7 LUFS em 1 → -28.9 LUFS)
    chords: [
      { root: 45, ep: [60, 64, 67] }, // Am7
      { root: 50, ep: [60, 64, 66] }, // D9
      { root: 43, ep: [59, 62, 66] }, // Gmaj7
      { root: 48, ep: [59, 64, 67] }, // Cmaj7
      { root: 42, ep: [57, 60, 64] }, // F#m7(b5)
      { root: 47, ep: [57, 63, 66] }, // B7
      { root: 40, ep: [55, 59, 62] }, // Em7
      { root: 40, ep: [55, 62, 66] }, // Em9
    ],
    bass: { 0: 0, 6: 7, 8: 0, 11: 12, 14: 7 },
    comp: { 0: 0.42, 3: 0.24, 6: 0.3, 10: 0.42, 13: 0.24 },
    kick: [0, 8],
    rim: [3, 6, 10, 12],
  },
  // Clube da Sinuca: funk de groove fechado, baixo em semicolcheias e piano em stabs
  sinucaFunk: {
    bpm: BASE_BPM,
    swing: 0.06,
    level: 0.54, // versão 4.1: alinhada (-23.5 LUFS em 1 → -28.9 LUFS)
    chords: [
      { root: 38, ep: [53, 60, 64] }, // Dm9
      { root: 38, ep: [53, 60, 64] },
      { root: 43, ep: [53, 59, 64] }, // G13
      { root: 43, ep: [53, 59, 64] },
    ],
    bass: { 0: 0, 3: 0, 4: 12, 7: 10, 8: 0, 10: 7, 11: 10, 14: 12 },
    comp: { 2: 0.16, 6: 0.16, 10: 0.2, 13: 0.14 },
    kick: [0, 7, 10],
    rim: [4, 12],
  },
  // Submundo do Jogo do Bicho (Região 3): menor, bumbo marcado, piano escuro. Era a faixa dos
  // chefes até o 0.8.1; desde o 0.9.0 é só das mesas comuns da região.
  submundoNoir: {
    bpm: BASE_BPM,
    swing: 0,
    level: 0.52, // versão 4.1: alinhada (-23.2 LUFS em 1 → -28.9 LUFS)
    chords: [
      { root: 45, ep: [57, 60, 64] }, // Am
      { root: 41, ep: [57, 60, 65] }, // F
      { root: 38, ep: [57, 62, 65] }, // Dm
      { root: 40, ep: [56, 62, 64] }, // E7
    ],
    bass: { 0: 0, 2: 0, 4: 0, 6: 12, 8: 0, 10: 0, 12: 0, 14: 12 },
    comp: { 0: 0.5, 6: 0.22, 11: 0.3 },
    kick: [0, 4, 8, 12],
    rim: [4, 12],
  },
  // Versão 2.30: as faixas dos cenários de dia.
  // A Calçada do Bar: pagode de mesa de domingo, 108 BPM em Dó maior. O cavaco do órgão em
  // stabs curtos, o baixo de 7 cordas andando, tantã (surdo), pandeiro (o ganzá), agogô e a
  // cuíca respondendo no fim do compasso.
  calcadaPagode: {
    bpm: 108,
    swing: 0.1,
    level: 0.65, // versão 4.1: alinhada (-25.2 LUFS em 1 → -28.9 LUFS)
    style: 'samba',
    cutoff: 4600,
    chords: [
      { root: 48, ep: [60, 64, 67] }, // C
      { root: 45, ep: [60, 64, 67] }, // Am7
      { root: 50, ep: [60, 65, 69] }, // Dm7
      { root: 43, ep: [59, 62, 65] }, // G7
      { root: 52, ep: [59, 62, 68] }, // E7
      { root: 45, ep: [60, 64, 67] }, // Am7
      { root: 50, ep: [60, 65, 69] }, // Dm7
      { root: 43, ep: [59, 62, 65] }, // G7
    ],
    bass: { 0: 0, 3: 7, 6: 12, 8: 0, 10: 7, 12: 5, 14: 4 },
    comp: { 2: 0.1, 5: 0.1, 7: 0.08, 10: 0.1, 13: 0.12 },
    lead: { 13: 31, 15: 28 },
    kick: [0, 8, 14],
    snare: [4, 12],
    bells: { 0: 'h', 3: 'l', 6: 'h', 8: 'l', 10: 'h', 14: 'l' },
    hats: 'shaker',
    rim: [],
  },
  // O Quiosque da Praia: bossa nova de fim de tarde, 118 BPM em Fá. Piano elétrico em
  // acordes de sétima sincopados, o baixo da bossa (fundamental e quinta adiantada), o aro da
  // caixa na clave e o ganzá de leve.
  praiaBossa: {
    bpm: 118,
    swing: 0.06,
    level: 0.62, // versão 4.1: alinhada (-24.8 LUFS em 1 → -28.9 LUFS)
    chords: [
      { root: 41, ep: [60, 64, 69] }, // Fmaj7
      { root: 41, ep: [60, 64, 69] }, // Fmaj7
      { root: 43, ep: [59, 65, 70] }, // G7(9)
      { root: 43, ep: [59, 65, 70] }, // G7(9)
      { root: 43, ep: [58, 62, 65] }, // Gm7
      { root: 42, ep: [57, 60, 64] }, // F#°
      { root: 41, ep: [60, 64, 69] }, // Fmaj7
      { root: 48, ep: [58, 64, 67] }, // C7
    ],
    bass: { 0: 0, 6: 7, 8: 7, 14: 0 },
    comp: { 0: 0.3, 3: 0.2, 6: 0.26, 10: 0.3, 13: 0.2 },
    kick: [0, 6, 8, 14],
    rim: [0, 3, 6, 10, 12],
    hats: 'shaker',
  },
  // A Praça do Coreto: forró pé-de-serra de domingo na praça, 128 BPM em Sol. A sanfona do
  // órgão, a melodia no ponteado, o baião do baixo, a zabumba (bumbo e caixa) e o triângulo.
  pracaForro: {
    bpm: 128,
    swing: 0.04,
    level: 0.65, // versão 4.1: alinhada (-25.2 LUFS em 1 → -28.9 LUFS)
    style: 'rifa',
    cutoff: 4600,
    chords: [
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 48, ep: [60, 64, 67] }, // C
      { root: 50, ep: [60, 62, 66] }, // D7
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 40, ep: [59, 64, 67] }, // Em
      { root: 45, ep: [60, 64, 67] }, // Am7
      { root: 50, ep: [60, 62, 66] }, // D7
    ],
    bass: { 0: 0, 3: 7, 4: 7, 8: 0, 11: 7, 12: 7 },
    comp: { 2: 0.1, 6: 0.1, 10: 0.1, 14: 0.1 },
    lead: { 0: 24, 2: 28, 4: 31, 6: 28, 8: 26, 10: 24, 12: 19, 14: 21 },
    kick: [0, 3, 8, 11],
    snare: [6, 14],
    bells: { 2: 'h', 6: 'h', 10: 'h', 14: 'h' },
    hats: '8',
    rim: [],
  },
  // Versão 4.0: as faixas dos mapas novos.
  // A Feira Livre: baião de manhã de feira, 124 BPM em Ré mixolídio (a sétima abaixada do
  // sertão). A sanfona do órgão, o baixo no passo do baião (pontuada e semicolcheia), a zabumba
  // no bumbo e no bacalhau, o triângulo no agogô e a melodia de pregão.
  feiraBaiao: {
    bpm: 124,
    swing: 0.05,
    level: 0.64, // versão 4.1: alinhada (-25.0 LUFS em 1 → -28.9 LUFS)
    style: 'rifa',
    cutoff: 4800,
    chords: [
      { root: 50, ep: [60, 62, 66] }, // D7 (sem a quinta, a sanfona aberta)
      { root: 50, ep: [60, 62, 66] }, // D7
      { root: 48, ep: [60, 64, 67] }, // C
      { root: 50, ep: [60, 62, 66] }, // D7
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 48, ep: [60, 64, 67] }, // C
      { root: 45, ep: [61, 64, 67] }, // A7
      { root: 50, ep: [60, 62, 66] }, // D7
    ],
    bass: { 0: 0, 3: 7, 4: 7, 8: 0, 11: 10, 12: 7 },
    comp: { 2: 0.1, 6: 0.1, 10: 0.12, 14: 0.08 },
    lead: { 0: 24, 2: 26, 3: 28, 4: 31, 6: 34, 8: 31, 10: 28, 11: 26, 12: 24, 14: 22 },
    kick: [0, 3, 8, 11],
    snare: [4, 12],
    bells: { 1: 'h', 2: 'l', 5: 'h', 6: 'l', 9: 'h', 10: 'l', 13: 'h', 14: 'l' },
    hats: '8',
    rim: [],
  },
  // O Quintal da Vó: choro de tarde, 100 BPM em Lá menor. O cavaquinho no piano elétrico em
  // levada, a baixaria do sete cordas andando, a flauta no ponteado (a melodia correndo pelo
  // acorde) e o pandeiro no ganzá.
  quintalChoro: {
    bpm: 100,
    swing: 0.08,
    level: 0.62, // versão 4.1: alinhada (-24.8 LUFS em 1 → -28.9 LUFS)
    cutoff: 4400,
    chords: [
      { root: 45, ep: [60, 64, 69] }, // Am
      { root: 52, ep: [59, 62, 68] }, // E7
      { root: 45, ep: [60, 64, 69] }, // Am
      { root: 45, ep: [61, 64, 67] }, // A7
      { root: 50, ep: [62, 65, 69] }, // Dm
      { root: 45, ep: [60, 64, 69] }, // Am
      { root: 47, ep: [59, 62, 65] }, // B°
      { root: 52, ep: [59, 62, 68] }, // E7
    ],
    bass: { 0: 0, 4: 7, 6: 5, 8: 4, 10: 2, 12: 0, 14: -1 },
    comp: { 2: 0.12, 6: 0.12, 7: 0.08, 10: 0.12, 14: 0.12 },
    lead: { 0: [2, 12], 2: [1, 12], 4: [0, 12], 6: [2, 0], 8: [1, 12], 9: [0, 12], 10: [2, 0], 12: [0, 12], 14: [1, 12], 15: [2, 12] },
    kick: [0, 8],
    rim: [4, 12],
    hats: 'shaker',
  },
  // O Convés do Gaiola: carimbó no entardecer do rio, 132 BPM em Sol. O curimbó (o surdo) no
  // balanço, a guitarrada no órgão em stabs, a cuíca fazendo as vezes do sax e o maracá no
  // ganzá; o agogô marcando a quadratura.
  convesCarimbo: {
    bpm: 132,
    swing: 0.1,
    level: 0.61, // versão 4.1: alinhada (-24.6 LUFS em 1 → -28.9 LUFS)
    style: 'samba',
    cutoff: 4600,
    chords: [
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 50, ep: [60, 62, 66] }, // D7
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 48, ep: [60, 64, 67] }, // C
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 40, ep: [59, 64, 67] }, // Em
      { root: 50, ep: [60, 62, 66] }, // D7
      { root: 43, ep: [59, 62, 67] }, // G
    ],
    bass: { 0: 0, 3: 7, 6: 0, 8: 0, 11: 7, 14: 5 },
    comp: { 2: 0.08, 5: 0.08, 10: 0.08, 13: 0.08 },
    lead: { 12: 24, 14: 28, 15: 31 },
    kick: [0, 3, 6, 8, 11, 14],
    snare: [4, 12],
    bells: { 0: 'h', 4: 'l', 8: 'h', 12: 'l' },
    hats: 'shaker',
    rim: [],
  },
  // A Rodoviária: bolero de madrugada, 84 BPM em Mi menor. As cordas no pad, o vibrafone no
  // vidro (a melodia saudosa), o baixo no passo do bolero, as escovinhas e o aro na clave.
  rodoviariaBolero: {
    bpm: 84,
    swing: 0,
    level: 0.82, // versão 4.1: alinhada (-27.2 LUFS em 1 → -28.9 LUFS)
    style: 'chic',
    cutoff: 3600,
    chords: [
      { root: 40, ep: [59, 62, 67] }, // Em
      { root: 40, ep: [59, 62, 66] }, // Em(9)
      { root: 45, ep: [60, 64, 67] }, // Am7
      { root: 47, ep: [59, 63, 66] }, // B7
      { root: 48, ep: [59, 64, 67] }, // Cmaj7
      { root: 45, ep: [60, 64, 67] }, // Am7
      { root: 47, ep: [59, 63, 66] }, // B7
      { root: 40, ep: [59, 62, 67] }, // Em
    ],
    bass: { 0: 0, 6: 7, 8: 7, 12: 0 },
    comp: { 0: 0.9 },
    lead: { 0: [2, 12], 6: [1, 12], 8: [0, 12], 12: [1, 12], 14: [2, 12] },
    kick: [0, 8],
    rim: [4, 6, 12],
    brush: [2, 6, 10, 14],
  },
  // O Arraial: xote de quadrilha na fogueira, 112 BPM em Lá. A sanfona do órgão no
  // vai-e-vem do xote, o baixo longo-curto, a zabumba (bumbo e bacalhau), o triângulo
  // corrido e a melodia de quadrilha.
  arraialXote: {
    bpm: 112,
    swing: 0.12,
    level: 0.78, // versão 4.1: alinhada (-26.7 LUFS em 1 → -28.9 LUFS)
    style: 'rifa',
    cutoff: 4800,
    chords: [
      { root: 45, ep: [61, 64, 69] }, // A
      { root: 45, ep: [61, 64, 69] }, // A
      { root: 52, ep: [59, 62, 68] }, // E7
      { root: 52, ep: [59, 62, 68] }, // E7
      { root: 45, ep: [61, 64, 69] }, // A
      { root: 50, ep: [62, 66, 69] }, // D
      { root: 52, ep: [59, 62, 68] }, // E7
      { root: 45, ep: [61, 64, 69] }, // A
    ],
    bass: { 0: 0, 6: 7, 8: 0, 14: 7 },
    comp: { 4: 0.14, 12: 0.14 },
    lead: { 0: 28, 2: 31, 4: 33, 6: 31, 8: 28, 10: 26, 12: 24, 14: 28 },
    kick: [0, 6, 8],
    snare: [4, 12],
    bells: { 2: 'h', 6: 'h', 10: 'h', 14: 'h' },
    hats: '16',
    rim: [],
  },
  // Seu Arlindo, o Rei da Bucha (chefe da Região 1, Patch 0.9.0): "Samba da Navalha". Samba-rock
  // malandro a 136 BPM em Ré menor: baixo de serra limpo e sincopado, órgão em stabs, cuíca
  // nos contratempos, agogô alto/baixo, surdo, palma no 2 e no 4 e ganzá correndo.
  bossArlindo: {
    bpm: 136,
    swing: 0.08,
    level: 0.58, // versão 4.1: alinhada (-24.2 LUFS em 1 → -28.9 LUFS)
    style: 'samba',
    cutoff: 4400,
    chords: [
      { root: 38, ep: [53, 57, 60] }, // Dm7
      { root: 43, ep: [53, 59, 62] }, // G7
      { root: 38, ep: [53, 57, 60] }, // Dm7
      { root: 45, ep: [55, 58, 61] }, // A7(b9)
    ],
    bass: { 0: 0, 3: 12, 4: 7, 6: 0, 8: 0, 10: 12, 11: 10, 14: 7 },
    comp: { 2: 0.12, 5: 0.1, 9: 0.12, 12: 0.18 },
    lead: { 7: 36, 15: 31 },
    kick: [0, 8, 11],
    snare: [4, 12],
    bells: { 0: 'h', 2: 'l', 3: 'h', 6: 'l', 8: 'h', 10: 'h', 11: 'l', 14: 'l' },
    hats: 'shaker',
    rim: [],
  },
  // Beto Cigano, o Banqueiro (chefe da Região 2, Patch 0.9.0): "Ferro-Velho". Industrial lento
  // e pesado a 104 BPM em Dó: serra esmagada em palhetada abafada, power chord grave, caixa só
  // no 3 (meio-tempo), batidas de ferro e chimbal em colcheias.
  bossBeto: {
    bpm: 104,
    swing: 0,
    level: 0.45, // versão 4.1: alinhada (-22.0 LUFS em 1 → -28.9 LUFS)
    style: 'iron',
    cutoff: 4000,
    chords: [
      { root: 36, ep: [48, 55] }, // C5
      { root: 36, ep: [48, 55] }, // C5
      { root: 37, ep: [49, 56] }, // Db5
      { root: 34, ep: [46, 53] }, // Bb5
    ],
    bass: { 0: 0, 1: 0, 2: 0, 4: 0, 5: 0, 6: 12, 8: 0, 9: 0, 10: 0, 11: 0, 12: 1, 14: 0 },
    comp: { 0: 0.5, 8: 0.36, 14: 0.12 },
    kick: [0, 3, 6, 10],
    snare: [8],
    clank: [4, 12, 15],
    hats: '8',
    rim: [],
  },
  // O Dono da Noite (nó 19 secreto, Patch 0.9.0): "Noite Eterna". Ritual de sintetizador a
  // 116 BPM: Dó menor, Láb, Fá# diminuto (o trítono) e Sol; pad que respira o compasso inteiro,
  // arpejo de vidro nas notas do acorde, baixo pulsando, bumbo de coração (tum-tum), palma
  // seca no 4 e um sino grave a cada 2 compassos.
  bossNoite: {
    bpm: 116,
    swing: 0,
    level: 0.67, // versão 4.1: alinhada (-25.4 LUFS em 1 → -28.9 LUFS)
    style: 'ritual',
    cutoff: 3600,
    chords: [
      { root: 36, ep: [55, 60, 63] }, // Cm
      { root: 32, ep: [56, 60, 63] }, // Ab
      { root: 42, ep: [54, 57, 60] }, // F#°
      { root: 43, ep: [55, 59, 62] }, // G
    ],
    bass: { 0: 0, 2: 0, 4: 0, 6: 12, 8: 0, 10: 0, 12: 0, 14: 12 },
    comp: { 0: 1.9 },
    lead: { 0: [0, 12], 2: [1, 12], 4: [2, 12], 6: [1, 24], 8: [0, 24], 10: [2, 12], 12: [1, 12], 14: [2, 24] },
    kick: [0, 2, 8, 10],
    snare: [12],
    toll: 2,
    hats: 'off',
    rim: [],
  },
  // Versão 1.0.2: "Inferno", a forma verdadeira do Dono da Noite (Peças Pretas e Modo Inferno, da
  // metade dos corações em diante). A elétrica do Comendador empurrada ao limite: 176 BPM em Dó
  // menor harmônico, baixo de serra galopando sem parar, bumbo duplo quase contínuo, caixa no 2 e no
  // 4, arpejo agudo correndo e o sino do ritual da Noite batendo no começo de cada compasso.
  bossInferno: {
    bpm: 176,
    swing: 0,
    level: 0.31,
    style: 'electric',
    cutoff: 6400,
    chords: [
      { root: 36, ep: [48, 55] }, // C5
      { root: 32, ep: [44, 51] }, // Ab5
      { root: 35, ep: [47, 53] }, // B° (a sensível do harmônico)
      { root: 31, ep: [43, 50] }, // G5
    ],
    bass: { 0: 0, 1: 0, 2: 12, 3: 0, 4: 0, 5: 12, 6: 0, 7: 0, 8: 0, 9: 0, 10: 12, 11: 0, 12: 0, 13: 1, 14: 3, 15: 7 },
    comp: { 0: 0.24, 3: 0.12, 4: 0.12, 6: 0.18, 8: 0.24, 11: 0.12, 12: 0.12, 14: 0.18 },
    lead: { 0: 24, 1: 31, 2: 27, 3: 31, 4: 36, 5: 31, 6: 27, 7: 31, 8: 24, 9: 31, 10: 27, 11: 35, 12: 36, 13: 35, 14: 31, 15: 27 },
    kick: [0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 14, 15],
    snare: [4, 12],
    toll: 1,
    hats: true,
    rim: [],
  },
  // Comendador Moreira, o Dono do Boteco (chefe final; Patch 0.8.2, a faixa de todos os chefes
  // até o 0.9.0): elétrica e agressiva, 152 BPM em Mi frígio. Baixo de serra saturado em galope,
  // power chords distorcidos em contratempo, arpejo de onda quadrada por cima, bumbo duplo,
  // caixa no 2 e no 4 e chimbal correndo em semicolcheias.
  bossFight: {
    bpm: 152,
    swing: 0,
    level: 0.34, // versão 4.1: alinhada (-19.5 LUFS em 1 → -28.9 LUFS)
    style: 'electric',
    cutoff: 5200,
    chords: [
      { root: 40, ep: [52, 59] }, // E5
      { root: 40, ep: [52, 59] }, // E5
      { root: 41, ep: [53, 60] }, // F5 (o meio-tom frígio)
      { root: 38, ep: [50, 57] }, // D5
    ],
    bass: { 0: 0, 1: 0, 2: 12, 3: 0, 4: 0, 5: 0, 6: 12, 7: 0, 8: 0, 9: 0, 10: 12, 11: 0, 12: 0, 13: 3, 14: 5, 15: 7 },
    comp: { 0: 0.24, 3: 0.12, 6: 0.18, 10: 0.24, 14: 0.12 },
    lead: { 0: 24, 2: 31, 4: 27, 6: 31, 8: 36, 10: 31, 12: 27, 14: 34 },
    kick: [0, 3, 6, 8, 11, 14],
    snare: [4, 12],
    hats: true,
    rim: [],
  },
  // Versão 1.4: os 5 chefes novos, cada um com o estilo (o kit) dele.
  // Genésio da Rifa (Região 1): "Forró da Rifa". Xote ligeiro a 124 BPM em Sol: sanfona de órgão
  // em stabs, zabumba (surdo), triângulo correndo (ganzá), o "plim" do bingo no lead e o agogô.
  bossGenesio: {
    bpm: 124,
    swing: 0.1,
    level: 0.68, // versão 4.1: alinhada (-25.5 LUFS em 1 → -28.9 LUFS)
    style: 'rifa',
    cutoff: 4200,
    chords: [
      { root: 43, ep: [59, 62, 67] }, // G
      { root: 48, ep: [60, 64, 67] }, // C
      { root: 50, ep: [60, 62, 66] }, // D7
      { root: 43, ep: [59, 62, 65] }, // G7
    ],
    bass: { 0: 0, 3: 7, 6: 0, 8: 0, 11: 7, 14: 12 },
    comp: { 2: 0.12, 6: 0.12, 10: 0.12, 14: 0.12 },
    lead: { 0: 24, 4: 28, 8: 31, 12: 28 },
    kick: [0, 6, 8],
    snare: [4, 12],
    bells: { 2: 'h', 10: 'l' },
    hats: 'shaker',
    rim: [],
  },
  // Dama Soró (Região 2): "Bolero do Ponto Chic". Cabaré lento a 100 BPM em Lá menor frígio:
  // cordas em pad, vibrafone de vidro nas notas do acorde, baixo acústico e castanholas (palmas).
  bossSoro: {
    bpm: 100,
    swing: 0.08,
    level: 0.69, // versão 4.1: alinhada (-25.7 LUFS em 1 → -28.9 LUFS)
    style: 'chic',
    cutoff: 3800,
    chords: [
      { root: 45, ep: [57, 60, 64] }, // Am
      { root: 38, ep: [57, 62, 65] }, // Dm
      { root: 41, ep: [57, 60, 65] }, // F
      { root: 40, ep: [56, 59, 62] }, // E7
    ],
    bass: { 0: 0, 3: 7, 6: 7, 8: 0, 11: 12, 12: 7 },
    comp: { 0: 1.5 },
    lead: { 0: [0, 12], 2: [1, 12], 3: [1, 12], 6: [2, 12], 8: [0, 24], 10: [1, 12], 12: [2, 24], 14: [0, 24] },
    kick: [0, 8],
    snare: [6, 7, 14],
    hats: '8',
    rim: [],
  },
  // Sargento Brandão (Região 2): "Ronda Noturna". Marcha a 116 BPM em Sol menor: tuba de serra,
  // metais em stabs, caixa rufando, bumbo de desfile e o apito no lead.
  bossBrandao: {
    bpm: 116,
    swing: 0,
    level: 0.66, // versão 4.1: alinhada (-25.3 LUFS em 1 → -28.9 LUFS)
    style: 'ronda',
    cutoff: 4400,
    chords: [
      { root: 43, ep: [55, 58, 62] }, // Gm
      { root: 38, ep: [54, 57, 62] }, // D
      { root: 43, ep: [55, 58, 62] }, // Gm
      { root: 39, ep: [55, 58, 63] }, // Eb
    ],
    bass: { 0: 0, 4: 7, 8: 0, 12: 7 },
    comp: { 0: 0.14, 4: 0.14, 8: 0.14, 10: 0.1, 12: 0.2 },
    lead: { 14: 31, 15: 34 },
    kick: [0, 8],
    snare: [4, 10, 11, 12, 13],
    hats: '8',
    rim: [],
  },
  // Dona Odete (chefe final): "Juros com Sangue". 132 BPM em Si bemol menor: órgão de igreja
  // escuro, o tic-tac do relógio no vidro, bumbo de coração, caixa de ferro e o sino da cobrança
  // a cada 4 compassos.
  bossOdete: {
    bpm: 132,
    swing: 0,
    level: 0.5, // versão 4.1: alinhada (-22.9 LUFS em 1 → -28.9 LUFS)
    style: 'agiota',
    cutoff: 4000,
    chords: [
      { root: 46, ep: [58, 61, 65] }, // Bbm
      { root: 42, ep: [58, 61, 66] }, // Gb
      { root: 39, ep: [58, 63, 66] }, // Ebm
      { root: 41, ep: [57, 60, 65] }, // F
    ],
    bass: { 0: 0, 2: 0, 6: 12, 8: 0, 10: 0, 14: 12 },
    comp: { 0: 0.9, 8: 0.6 },
    lead: { 0: [0, 24], 4: [2, 24], 8: [0, 24], 12: [2, 24] },
    kick: [0, 2, 8, 10],
    snare: [4, 12],
    toll: 4,
    hats: 'off',
    rim: [],
  },
  // Valtinho Renegado (chefe final): "Contrabando". O lounge da Loja do Valtinho virado do avesso
  // a 144 BPM: os mesmos acordes, com baixo de serra saturado, piano elétrico batido, arpejo
  // quadrado e chimbal correndo.
  bossValtinho: {
    bpm: 144,
    swing: 0,
    level: 0.47, // versão 4.1: alinhada (-22.3 LUFS em 1 → -28.9 LUFS)
    style: 'contrabando',
    cutoff: 5000,
    chords: [
      { root: 41, ep: [57, 60, 64] }, // Fmaj7
      { root: 40, ep: [56, 59, 62] }, // E7
      { root: 38, ep: [53, 57, 60] }, // Dm7
      { root: 36, ep: [55, 59, 64] }, // Cmaj7
    ],
    bass: { 0: 0, 2: 12, 3: 0, 6: 7, 8: 0, 10: 12, 11: 0, 14: 7 },
    comp: { 0: 0.2, 3: 0.12, 8: 0.2, 11: 0.12 },
    lead: { 0: 24, 2: 28, 4: 31, 6: 28, 8: 36, 10: 31, 12: 28, 14: 31 },
    kick: [0, 4, 8, 11, 12],
    snare: [4, 12],
    hats: true,
    rim: [],
  },
  // Loja Clandestina: lounge suave, sem bumbo, piano longo e baixo em mínimas
  lojaLounge: {
    bpm: 96,
    swing: 0.15,
    level: 0.64, // versão 4.1: alinhada (-25.0 LUFS em 1 → -28.9 LUFS)
    chords: [
      { root: 41, ep: [57, 60, 64] }, // Fmaj7
      { root: 40, ep: [55, 59, 62] }, // Em7
      { root: 38, ep: [53, 57, 60] }, // Dm7
      { root: 48, ep: [55, 59, 64] }, // Cmaj7
    ],
    bass: { 0: 0, 8: 7, 14: 12 },
    comp: { 0: 1.1, 8: 0.9 },
    kick: [],
    rim: [],
    brush: [4, 12],
  },
  // Mercado Negro (Patch 0.6.1): beco noturno, menor e lento, só escovinha e um bumbo abafado
  becoNoir: {
    bpm: 78,
    swing: 0.1,
    level: 0.65, // versão 4.1: alinhada (-25.1 LUFS em 1 → -28.9 LUFS)
    chords: [
      { root: 36, ep: [51, 55, 62] }, // Cm9
      { root: 44, ep: [51, 55, 60] }, // Abmaj7
      { root: 41, ep: [51, 56, 60] }, // Fm7
      { root: 43, ep: [53, 59, 62] }, // G7
    ],
    bass: { 0: 0, 10: 7 },
    comp: { 0: 1.4 },
    kick: [0],
    rim: [],
    brush: [6, 14],
  },
};

/** Faixa da Loja Clandestina (entra depois da fanfarra da vitória). */
export const SHOP_MUSIC = 'lojaLounge';
/** Faixa do beco do Corvo da Madrugada. */
export const MARKET_MUSIC = 'becoNoir';

/** Curva de saturação (overdrive suave) do baixo e dos power chords elétricos. */
function driveCurve(amount = 28, size = 1024) {
  const curve = new Float32Array(size);
  for (let i = 0; i < size; i += 1) {
    const x = (i * 2) / size - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

/**
 * Instrumentos de cada estilo de faixa (Patch 0.9.0). `bass`/`comp`/`lead`: quem toca cada
 * linha, com os ajustes do baixo de serra (`bassOpts`) e do power chord (`compOpts`);
 * `kick`/`snare`: o tipo de bumbo e de caixa.
 */
const KITS = {
  classic: { bass: 'acoustic', comp: 'ep', lead: 'square', kick: 'soft', snare: 'crack' },
  electric: {
    bass: 'saw',
    bassOpts: { drive: 28, from: 2400, to: 320, q: 7, dur: 0.17, peak: 0.42 },
    comp: 'power',
    compOpts: { drive: 28, lp: 3200, peak: 0.13 },
    lead: 'square',
    kick: 'hard',
    snare: 'crack',
  },
  samba: {
    bass: 'saw',
    bassOpts: { drive: 5, from: 1500, to: 420, q: 4, dur: 0.15, peak: 0.4 },
    comp: 'organ',
    lead: 'cuica',
    kick: 'surdo',
    snare: 'clap',
  },
  iron: {
    bass: 'saw',
    bassOpts: { drive: 60, from: 1100, to: 150, q: 9, dur: 0.2, peak: 0.44 },
    comp: 'power',
    compOpts: { drive: 60, lp: 2400, peak: 0.12 },
    lead: 'square',
    kick: 'iron',
    snare: 'iron',
  },
  ritual: {
    bass: 'saw',
    bassOpts: { drive: 3, from: 700, to: 120, q: 2, dur: 0.24, peak: 0.42 },
    comp: 'pad',
    lead: 'glass',
    kick: 'heart',
    snare: 'clap',
  },
  // versão 1.4
  rifa: {
    bass: 'saw',
    bassOpts: { drive: 4, from: 1300, to: 380, q: 3, dur: 0.14, peak: 0.38 },
    comp: 'organ',
    lead: 'square',
    kick: 'surdo',
    snare: 'clap',
  },
  chic: { bass: 'acoustic', comp: 'pad', lead: 'glass', kick: 'soft', snare: 'clap' },
  ronda: {
    bass: 'saw',
    bassOpts: { drive: 12, from: 900, to: 260, q: 3, dur: 0.22, peak: 0.42 },
    comp: 'power',
    compOpts: { drive: 10, lp: 2600, peak: 0.12 },
    lead: 'square',
    kick: 'hard',
    snare: 'crack',
  },
  agiota: {
    bass: 'saw',
    bassOpts: { drive: 14, from: 900, to: 180, q: 5, dur: 0.2, peak: 0.42 },
    comp: 'organ',
    lead: 'glass',
    kick: 'heart',
    snare: 'iron',
  },
  contrabando: {
    bass: 'saw',
    bassOpts: { drive: 34, from: 2200, to: 300, q: 6, dur: 0.16, peak: 0.42 },
    comp: 'ep',
    lead: 'square',
    kick: 'hard',
    snare: 'crack',
  },
};

/** Bumbos: [frequência inicial, final, tempo da queda, pico, duração]. */
const KICKS = {
  soft: [115, 48, 0.1, 0.5, 0.13],
  hard: [170, 44, 0.07, 0.62, 0.12],
  surdo: [96, 54, 0.14, 0.55, 0.22],
  iron: [150, 36, 0.09, 0.7, 0.16],
  heart: [82, 38, 0.1, 0.56, 0.15],
};

/** Caixas (ruído filtrado): [frequência, Q, pico, duração]. */
const SNARES = {
  crack: [1900, 0.8, 0.26, 0.11],
  clap: [1200, 1.1, 0.22, 0.07],
  iron: [1400, 0.6, 0.34, 0.24],
};

/** Duração da semicolcheia `step` (com swing nas do contratempo). */
export function stepDuration(track, step, tempo = 1) {
  const base = 60 / (track.bpm * tempo) / 4;
  return base * (step % 2 === 0 ? 1 + track.swing : 1 - track.swing);
}

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.isMuted = readMuted();
    this.musicVolume = 0.4;
    this.ambienceAllowed = true;
    this.ambBus = null;
    this.ambSource = null;
    this.ambName = null;
    this.sfxVolume = 0.7;
    this.currentTrack = null;
    this.isPlayingMusic = false;
    this.tension = false;
    // Versão 1.1: quem está apertando a trilha agora ('danger', 'streak') e se a mesa é de chefe
    this.rush = new Set();
    this.boss = false;
    this.limiter = null;
    this.ceiling = null;
    this.bossLow = null;
    this.bossHigh = null;
    // versão 2.5: o coração de fundo (nível 0 a 3) e quanto a trilha abaixa por causa dele
    this.heartLevel = 0;
    this.heartTimer = null;
    this.dangerDuck = 1;
    this.noiseBuffer = null;
    this.stopSpeech = null;
    // grafo
    this.master = null;
    this.warmth = null;
    this.muffle = null;
    // versão 2.37: o som do dano (respiração + zumbido), decodificado uma vez
    this.hurtBuf = null;
    // versão 2.35: tomou dano: a trilha fica abafada e baixa por um tempo (1: normal)
    this.hurtDuck = 1;
    this.hurtTimer = null;
    this.musicBus = null;
    this.sfxBus = null;
    // vozes vivas (máx. MAX_VOICES) e timers de notas atrasadas
    this.voices = [];
    this.timers = new Set();
    // sequenciador
    this.seq = null;
    this.seqTimer = null;
    this.musicHoldUntil = 0;
    // versão 2.30: o tampo da mesa em jogo ('plastico', 'tabua'...): muda o corpo da batida
    this.surface = null;
  }

  /** Versão 2.30: o tampo da mesa em jogo (null: o tampo de madeira de sempre). */
  setSurface(kind = null) {
    this.surface = kind;
  }

  init() {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.buildGraph();
      this.warmHurtSound();
      // versão 4.1: no iPhone, o jogo toca mesmo com a chave do silencioso (como os jogos de
      // celular), e volta sozinho depois de uma ligação ou de trocar de app
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch {
        /* sem a API (Safari antigo, Chrome) */
      }
      this.ctx.onstatechange = () => {
        const st = this.ctx.state;
        if (st === 'running' && this.wasInterrupted) {
          this.wasInterrupted = false;
          if (!this.isMuted && this.currentTrack && !this.isPlayingMusic) this.playTrack(this.currentTrack);
          this.syncAmbience(0.4);
        } else if (st === 'interrupted' || st === 'suspended') this.wasInterrupted = true;
      };
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  /** Só toca com o contexto rodando (senão as notas acumulam e saem todas juntas ao destravar). */
  ready() {
    return this.init() && this.ctx.state === 'running';
  }

  buildGraph() {
    const { ctx } = this;
    this.master = ctx.createGain();
    this.master.gain.value = 1;
    this.warmth = ctx.createBiquadFilter();
    this.warmth.type = 'lowpass';
    this.warmth.frequency.value = this.tension ? TENSE_CUTOFF : WARM_CUTOFF;
    this.warmth.Q.value = WARM_Q;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = Math.max(SILENT, this.musicLevel());
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 1;
    // versão 2.35: o abafador só da trilha (aberto: transparente; fecha quando você toma dano)
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = MUFFLE_OPEN;
    this.muffle.Q.value = 0.7;
    this.musicBus.connect(this.muffle);
    // Versão 1.1: o peso do chefe (prateleiras em 0 dB fora do chefe: passam direto)
    this.bossLow = ctx.createBiquadFilter();
    this.bossLow.type = 'lowshelf';
    this.bossLow.frequency.value = BOSS_WEIGHT.lowFreq;
    if (this.bossLow.gain) this.bossLow.gain.value = this.boss ? BOSS_WEIGHT.lowGain : 0;
    this.bossHigh = ctx.createBiquadFilter();
    this.bossHigh.type = 'highshelf';
    this.bossHigh.frequency.value = BOSS_WEIGHT.highFreq;
    if (this.bossHigh.gain) this.bossHigh.gain.value = this.boss ? BOSS_WEIGHT.highGain : 0;
    this.muffle.connect(this.bossLow);
    this.bossLow.connect(this.bossHigh);
    this.bossHigh.connect(this.warmth);
    this.sfxBus.connect(this.warmth);
    this.warmth.connect(this.master);
    // versão 4.1: o limitador na saída. As batidas somavam picos acima de 2 e estouravam (a
    // distorção digital do alto-falante do celular); agora o que passa de -6 dB é segurado.
    // Versão 1.1: tudo (trilha, efeitos, ambiente, dano, abertura) chega aqui pelo master
    if (typeof ctx.createDynamicsCompressor === 'function') {
      this.limiter = ctx.createDynamicsCompressor();
      for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release']) this.limiter[key].value = LIMITER[key];
      this.ceiling = ctx.createGain();
      this.ceiling.gain.value = LIMITER.ceiling;
      this.master.connect(this.limiter);
      this.limiter.connect(this.ceiling);
      this.ceiling.connect(ctx.destination);
    } else this.master.connect(ctx.destination);
  }

  /** Versão 4.1: um tiquinho de variação de tom (±`cents`), para o som repetido não soar de máquina. */
  jitter(cents = 40) {
    return 2 ** (((Math.random() * 2 - 1) * cents) / 1200);
  }

  /** Volume da música agora (0 no mudo e enquanto a fanfarra segura a trilha). */
  musicLevel() {
    if (this.isMuted) return 0;
    if (this.ctx && this.ctx.currentTime < this.musicHoldUntil) return 0;
    return this.musicVolume * (TRACKS[this.seq?.name]?.level ?? 1) * this.dangerDuck * this.hurtDuck;
  }

  /**
   * Versão 2.5: encurralado. Liga (ou acelera, ou desliga com 0) o coração batendo de fundo:
   * "tum-tum" grave a cada batida, mais rápido e mais forte a cada nível, e a trilha abaixa
   * um pouco por baixo. Fica abaixo dos efeitos na polifonia (as pedras e os golpes passam
   * na frente) e acima das notas da música.
   */
  setHeartbeat(level = 0) {
    const next = Math.max(0, Math.min(3, Math.floor(Number(level) || 0)));
    if (next === this.heartLevel) return;
    this.heartLevel = next;
    if (this.heartTimer) clearInterval(this.heartTimer);
    this.heartTimer = null;
    this.dangerDuck = HEART_DUCK[next];
    if (this.musicBus && this.ctx) this.rampMusic(this.musicLevel(), 0.6);
    if (!next || typeof window === 'undefined') return;
    const beat = () => this.heartThump(this.heartLevel);
    beat();
    this.heartTimer = setInterval(beat, Math.round(60000 / HEARTBEAT_BPM[next]));
  }

  /** Uma batida do coração de fundo: o "tum" e o "tum" mais fraco logo depois, com peso embaixo. */
  heartThump(level) {
    if (!level || this.isMuted || !this.ready()) return;
    const peak = HEART_PEAK[level];
    const gap = level >= 3 ? 0.15 : 0.18;
    this.tone({ type: 'triangle', freq: 76, freqEnd: 40, peak, dur: 0.15, attack: 0.006, priority: PRIORITY.voice });
    this.tone({ type: 'sine', freq: 52, freqEnd: 34, peak: peak * 0.7, dur: 0.12, attack: 0.008, delay: 0.005, priority: PRIORITY.voice });
    this.tone({ type: 'triangle', freq: 66, freqEnd: 36, peak: peak * 0.72, dur: 0.14, attack: 0.006, delay: gap, priority: PRIORITY.voice });
  }

  /** Volume das OPÇÕES (0–1). */
  setVolumes({ sfx = this.sfxVolume, music = this.musicVolume } = {}) {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    if (this.musicBus) this.rampMusic(this.musicLevel(), 0.08);
    this.syncAmbience(0.08);
  }

  // --- versão 4.1: o ambiente ao vivo (o boteco por baixo da música do mapa) ---

  /** Onde o ambiente pode tocar (a tela inicial não: lá o cenário é sorteado). */
  setAmbienceAllowed(on) {
    this.ambienceAllowed = Boolean(on);
    this.syncAmbience();
  }

  /** Volume do ambiente agora: 7% no volume de música padrão, e 0 no mudo ou fora do mapa dele. */
  ambienceLevel() {
    if (this.isMuted || !this.ambienceAllowed || !this.isPlayingMusic) return 0;
    if (!AMBIENCE_OF[this.seq?.name]) return 0;
    return AMBIENCE_LEVEL * (this.musicVolume / AMBIENCE_REF_MUSIC);
  }

  /** Liga, desliga ou ajusta o laço do ambiente conforme a faixa tocando. */
  syncAmbience(seconds = 1.2) {
    const ctx = this.ctx;
    if (!ctx || !this.master || typeof ctx.createBufferSource !== 'function') return;
    const level = this.ambienceLevel();
    const want = level > 0 ? AMBIENCE_OF[this.seq?.name] : null;
    if (!this.ambBus) {
      this.ambBus = ctx.createGain();
      this.ambBus.gain.value = SILENT;
      this.ambBus.connect(this.master);
    }
    const g = this.ambBus.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(SILENT, g.value), t);
    g.exponentialRampToValueAtTime(Math.max(SILENT, level), t + seconds);
    if (!want) {
      // versão 4.1: calado, o laço para de vez depois da rampa (não fica tocando em volume zero)
      const src = this.ambSource;
      if (src) {
        this.ambSource = null;
        this.ambName = null;
        try {
          src.stop(t + seconds + 0.05);
        } catch {
          /* já parou */
        }
      }
      return;
    }
    if (this.ambSource && this.ambName === want) return;
    this.ambName = want;
    void loadAmbience(ctx, want).then((buffer) => {
      if (!buffer || this.ambName !== want || this.ambSource) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      // o mp3 pode trazer um respiro mudo nas pontas: o laço pula esses 30 ms
      src.loopStart = 0.03;
      src.loopEnd = Math.max(0.1, buffer.duration - 0.03);
      src.connect(this.ambBus);
      src.start(ctx.currentTime, 0.03 + Math.random() * Math.max(0, buffer.duration - 1));
      this.ambSource = src;
    });
  }

  rampMusic(level, seconds) {
    const g = this.musicBus.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(SILENT, g.value), t);
    g.exponentialRampToValueAtTime(Math.max(SILENT, level), t + seconds);
  }

  /**
   * Silencia a trilha por `seconds` (a entrada do Dono, Patch 0.8.2): a música some em meio
   * segundo e volta sozinha no fim; `hushMusic(0)` traz de volta na hora (pular a entrada).
   * O sequenciador segue no relógio, mudo, para a faixa voltar no tempo certo.
   */
  hushMusic(seconds) {
    if (!this.musicBus || !this.ctx) return;
    const wait = Math.max(0, seconds);
    this.musicHoldUntil = this.ctx.currentTime + wait;
    if (wait > 0) this.rampMusic(SILENT, 0.5);
    this.later(wait, () => {
      if (this.isPlayingMusic && this.ctx.currentTime >= this.musicHoldUntil - 0.05) this.rampMusic(this.musicLevel(), 0.8);
    });
  }

  /**
   * Ducking dinâmico: a música desce 30% (exponencial), fica baixa 200 ms e volta suave.
   * Chamado a cada pedra na mesa, dano de coração e sílaba do rival.
   */
  duck() {
    if (!this.musicBus || !this.isPlayingMusic) return;
    const level = this.musicLevel();
    if (level <= 0) return;
    const g = this.musicBus.gain;
    const t = this.ctx.currentTime;
    const low = Math.max(SILENT, level * DUCK_LEVEL);
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(SILENT, g.value), t);
    g.exponentialRampToValueAtTime(low, t + 0.03);
    g.setValueAtTime(low, t + DUCK_HOLD);
    g.exponentialRampToValueAtTime(Math.max(SILENT, level), t + DUCK_HOLD + DUCK_RELEASE);
  }

  /**
   * Camada de tensão: com 1–2 corações de alguém, entram hi-hats rápidos, o passa-baixa
   * abre para 4500 Hz e a música acelera um pouco. Sai do mesmo jeito, suave.
   */
  setTension(on) {
    const next = Boolean(on);
    if (next === this.tension) return;
    this.tension = next;
    if (this.warmth) {
      const t = this.ctx.currentTime;
      const f = this.warmth.frequency;
      f.cancelScheduledValues(t);
      f.setValueAtTime(f.value, t);
      f.setTargetAtTime(this.cutoffNow(), t, 0.25);
    }
  }

  /**
   * Versão 1.1: liga/desliga um motivo de aperto da trilha (`source`: 'danger' = última pedra do
   * rival ou o seu último coração; 'streak' = sequência de múltiplos de 5 em 4x+). Com qualquer
   * um ligado ela acelera (RUSH_TEMPO) e reforça bumbo e chimbal; o andamento desliza no tick.
   */
  setRush(source, on) {
    if (on) this.rush.add(source);
    else this.rush.delete(source);
  }

  /** Versão 1.1: a trilha está apertada agora? */
  rushing() {
    return this.rush.size > 0;
  }

  /** Versão 1.1: o andamento que a trilha procura (1, a tensão dos corações ou o aperto). */
  tempoTarget() {
    if (this.rushing()) return RUSH_TEMPO;
    return this.tension ? TENSION_TEMPO : 1;
  }

  /** Versão 1.1: a camada de chimbal rápido entra na tensão dos corações e no aperto. */
  layered() {
    return this.tension || this.rushing();
  }

  /** Versão 1.1: partida contra chefe: a trilha ganha peso no grave e escurece um pouco (suave). */
  setBoss(on) {
    const next = Boolean(on);
    if (next === this.boss) return;
    this.boss = next;
    if (!this.bossLow?.gain || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [node, gain] of [
      [this.bossLow, next ? BOSS_WEIGHT.lowGain : 0],
      [this.bossHigh, next ? BOSS_WEIGHT.highGain : 0],
    ]) {
      const g = node.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(gain, t, 0.4);
    }
  }

  /** Corte do passa-baixa da saída agora: quente, aberto na tensão, ou o da faixa elétrica tocando. */
  cutoffNow() {
    const base = this.tension ? TENSE_CUTOFF : WARM_CUTOFF;
    const track = this.isPlayingMusic ? TRACKS[this.seq?.name] : null;
    return Math.max(base, track?.cutoff ?? 0);
  }

  /** Leva o passa-baixa para o corte da faixa (a elétrica dos chefes abre o som). */
  applyCutoff() {
    if (!this.warmth) return;
    const t = this.ctx.currentTime;
    const f = this.warmth.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.setTargetAtTime(this.cutoffNow(), t, 0.3);
  }

  // --- VOZES (polifonia limitada e limpeza de nós) ---

  /** Vozes que ainda soam (as que já acabaram são desmontadas aqui, caso o `onended` não chegue). */
  liveVoices() {
    const now = this.ctx.currentTime;
    for (const v of [...this.voices]) if (v.end < now - 0.25) this.cleanup(v);
    return this.voices.filter((v) => v.end > now);
  }

  /**
   * Vozes que ocupam vaga agora. Uma voz cortada só sai da conta no fade final de 15 ms;
   * a nota do baixo/piano que vai ser cortada lá na frente (quando a próxima entrar) continua
   * contando até lá, porque ainda está soando.
   */
  soundingVoices() {
    const now = this.ctx.currentTime;
    return this.liveVoices().filter((v) => !(v.released && v.end <= now + 0.03));
  }

  /**
   * Trecho em que a voz ocupa vaga: do início até o corte (`cutAt`, quando cortada; depois
   * dele só sobra o fade de 15 ms do gate) ou até o `stop` menos 20 ms (a cauda já muda do
   * envelope, igual ao fade de quem é cortado).
   */
  span(v) {
    return [v.born, v.released ? v.cutAt : v.end - 0.02];
  }

  /** Vozes que soam em algum ponto de [from, to) (com 1 µs de folga contra arredondamento). */
  overlapping(from, to) {
    return this.liveVoices().filter((v) => {
      const [a, b] = this.span(v);
      return a < to - 1e-6 && b > from + 1e-6;
    });
  }

  /**
   * Pico de fontes (osciladores e ruído) soando juntas, de agora em diante: é isso que pesa no
   * áudio do iOS. Conta também as notas já agendadas pelo sequenciador (o "lookahead"), cada
   * uma no seu trecho; uma nota que acaba antes da próxima começar não soma com ela.
   */
  liveCost() {
    const now = this.ctx.currentTime;
    const events = [];
    for (const v of this.liveVoices()) {
      const [a, b] = this.span(v);
      const start = Math.max(a, now);
      if (b <= start + 1e-6) continue; // já acabou, ou foi cortada antes de começar
      // versão 2.30: em microssegundos, com a mesma folga do spawn (uma voz que acaba em
      // 0.12100000000000001 não soma com a que entra em 0.121)
      events.push([Math.round(start * 1e6), v.cost], [Math.round(b * 1e6), -v.cost]);
    }
    events.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let current = 0;
    let peak = 0;
    for (const [, delta] of events) {
      current += delta;
      peak = Math.max(peak, current);
    }
    return peak;
  }

  /**
   * Cria uma voz: fontes → nós de `build(env)` → env (envelope da nota) → gate → barramento.
   * O gate é um ganho só para cortar a voz sem mexer no envelope (cancelar uma rampa no meio
   * faz o Safari pular de volume). Estourou a polifonia: corta a menos importante e mais velha.
   * Patch 0.8.2: a conta é feita no trecho em que a nova voz vai soar (não no "agora"), e a
   * cortada sai no instante em que a nova entra. Antes, a nota agendada lá na frente cortava
   * na hora as que estavam tocando e a faixa rápida dos chefes ficava com buracos de silêncio.
   * `mono`: só uma por grupo (baixo, piano): a nova corta a anterior no instante em que entra.
   * `offset`: ponto de partida das fontes de buffer (ruído).
   */
  spawn({ at, end, bus, priority, mono = null, offset = 0, build }) {
    if (mono) this.release(this.voices.find((v) => v.mono === mono && !v.released), at);
    const gate = this.ctx.createGain();
    gate.gain.value = 1;
    gate.connect(bus);
    const env = this.ctx.createGain();
    env.gain.value = 0;
    env.connect(gate);
    const { sources, nodes = [] } = build(env);
    // cada fonte conta como uma voz: abre espaço cortando as menos importantes e mais velhas
    const cost = Math.min(sources.length, MAX_VOICES);
    const from = Math.max(at, this.ctx.currentTime);
    const to = end - 0.02;
    for (;;) {
      const live = this.overlapping(from, to);
      if (live.reduce((sum, v) => sum + v.cost, 0) + cost <= MAX_VOICES) break;
      // cortável: ainda não cortada, ou cortada para mais tarde do que a entrada da nova
      const candidates = live.filter((v) => !v.released || v.cutAt > from + 1e-6);
      if (!candidates.length) break;
      const victim = candidates.reduce((a, b) => (b.priority < a.priority || (b.priority === a.priority && b.born < a.born) ? b : a));
      // nota da trilha não derruba outra mais importante (Patch 0.9.0): o chimbal fica de
      // fora em vez de cortar o pad ou o baixo
      if (priority < PRIORITY.voice && victim.priority > priority) {
        for (const src of sources) src.disconnect();
        for (const node of nodes) node.disconnect();
        env.disconnect();
        gate.disconnect();
        return null;
      }
      this.release(victim, from);
    }
    const voice = { env, gate, sources, nodes, end, priority, mono, cost, born: at, done: false, released: false, cutAt: null };
    let pending = sources.length;
    for (const src of sources) {
      src.onended = () => {
        pending -= 1;
        if (pending <= 0) this.cleanup(voice);
      };
      if (offset && src.buffer) src.start(at, offset);
      else src.start(at);
      src.stop(end);
    }
    this.voices.push(voice);
    return voice;
  }

  /** Corta uma voz em `when` (agora, por padrão) com fade de 15 ms e libera a vaga na polifonia. */
  release(voice, when = null) {
    if (!voice || voice.done) return;
    const t = Math.max(this.ctx.currentTime, when ?? 0);
    // já cortada: só adianta o corte (a polifonia pode precisar da vaga antes)
    if (voice.released && voice.cutAt <= t) return;
    const g = voice.gate.gain;
    if (voice.released) g.cancelScheduledValues(t);
    voice.released = true;
    voice.cutAt = t;
    g.setValueAtTime(1, t);
    g.linearRampToValueAtTime(0, t + 0.015);
    const stopAt = Math.min(voice.end, t + 0.02);
    for (const src of voice.sources) {
      try {
        src.stop(stopAt);
      } catch {
        // navegadores antigos não aceitam um 2º stop: o stop original continua valendo
      }
    }
    voice.end = stopAt;
  }

  /** Fim da nota: .stop(), .disconnect() de todos os nós e referências zeradas. */
  cleanup(voice) {
    if (voice.done) return;
    voice.done = true;
    for (const src of voice.sources) {
      src.onended = null;
      try {
        src.stop();
      } catch {
        // já parada
      }
      src.disconnect();
    }
    for (const node of voice.nodes) node.disconnect();
    voice.env.disconnect();
    voice.gate.disconnect();
    voice.sources = [];
    voice.nodes = [];
    voice.env = null;
    voice.gate = null;
    this.voices = this.voices.filter((v) => v !== voice);
  }

  /** Corta todas as vozes (mudo, troca de faixa). `onlyMusic`: deixa os efeitos terminarem. */
  releaseAll(onlyMusic = false) {
    for (const v of [...this.voices]) if (!onlyMusic || v.priority < PRIORITY.voice) this.release(v);
  }

  /** Notas com atraso maior que um tique saem por timer: não ocupam vaga na polifonia antes de soar. */
  later(delay, fn) {
    if (delay <= 0.03) {
      fn(Math.max(0, delay));
      return;
    }
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.isMuted && this.ready()) fn(0);
    }, delay * 1000);
    this.timers.add(id);
  }

  clearTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
  }

  /** Nota curta com envelope percussivo. `delay` em segundos. */
  tone({ type = 'sine', freq, freqEnd, peak = 0.3, dur = 0.15, attack = 0.004, delay = 0, priority = PRIORITY.sfx, partials = null }) {
    if (this.isMuted || !this.ready()) return;
    this.later(delay, (d) => {
      const at = this.ctx.currentTime + 0.005 + d;
      const end = at + attack + dur + 0.03;
      this.spawn({
        at,
        end,
        bus: this.sfxBus,
        priority,
        build: (env) => {
          const g = env.gain;
          g.setValueAtTime(SILENT, at);
          g.exponentialRampToValueAtTime(Math.max(2 * SILENT, this.sfxVolume * peak), at + attack);
          g.exponentialRampToValueAtTime(SILENT, at + attack + dur);
          // parciais (ex.: sino) somam no mesmo envelope: uma voz só
          const sources = (partials ?? [[1, 1]]).map(([ratio, amp]) => {
            const osc = this.ctx.createOscillator();
            osc.type = type;
            osc.frequency.setValueAtTime(freq * ratio, at);
            if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd * ratio, at + attack + dur);
            if (amp === 1) {
              osc.connect(env);
              return { osc, gain: null };
            }
            const pg = this.ctx.createGain();
            pg.gain.value = amp;
            osc.connect(pg);
            pg.connect(env);
            return { osc, gain: pg };
          });
          return { sources: sources.map((s) => s.osc), nodes: sources.map((s) => s.gain).filter(Boolean) };
        },
      });
    });
  }

  noiseSource() {
    if (!this.noiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 0.6);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    return src;
  }

  /** Estalo de ruído filtrado (osso, papel, metal, prato). */
  noise({ freq = 2000, filter = 'bandpass', q = 1.2, peak = 0.3, dur = 0.05, attack = 0.001, delay = 0, priority = PRIORITY.sfx, bus = null, level = null }) {
    if (this.isMuted || !this.ready()) return;
    this.later(delay, (d) => {
      const at = this.ctx.currentTime + 0.005 + d;
      this.noiseAt({ at, freq, filter, q, peak: (level ?? this.sfxVolume) * peak, dur, attack, priority, bus: bus ?? this.sfxBus });
    });
  }

  noiseAt({ at, freq, filter, q, peak, dur, attack, priority, bus }) {
    const end = at + attack + dur + 0.03;
    this.spawn({
      at,
      end,
      bus,
      priority,
      offset: Math.random() * 0.4, // começa num ponto aleatório do buffer: cada estalo soa diferente
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(Math.max(2 * SILENT, peak), at + attack);
        g.exponentialRampToValueAtTime(SILENT, at + attack + dur);
        const src = this.noiseSource();
        const f = this.ctx.createBiquadFilter();
        f.type = filter;
        f.frequency.value = freq;
        f.Q.value = q;
        src.connect(f);
        f.connect(env);
        return { sources: [src], nodes: [f] };
      },
    });
  }

  // --- 1. VOZES DOS RIVAIS (ANIMALESE) ---

  playVoiceBlip(character = 'tioZe') {
    if (this.isMuted || !this.ready()) return;
    const profile = voiceProfile(character);
    const jitter = (Math.random() - 0.5) * profile.mod;
    const freq = profile.baseFreq + jitter;
    this.duck();
    this.tone({
      type: profile.type,
      freq,
      freqEnd: Math.max(40, profile.baseFreq - 20 + jitter),
      peak: 0.32,
      dur: 0.075,
      attack: 0.004,
      priority: PRIORITY.voice,
    });
  }

  /**
   * Fala com cadência humana. `onCharCallback(textoAtéAqui)` a cada letra (máquina de escrever);
   * devolve uma função que corta a fala. Uma fala nova corta a anterior e, com o som desligado,
   * o texto continua aparecendo (sem os blips).
   */
  speakPhrase(phrase, character = 'tioZe', onCharCallback = null) {
    this.stopSpeech?.();
    const { speed } = voiceProfile(character);
    let i = 0;
    const interval = setInterval(() => {
      if (i >= phrase.length) {
        clearInterval(interval);
        return;
      }
      const char = phrase[i];
      if (!SILENT_CHARS.has(char)) this.playVoiceBlip(character);
      if (onCharCallback) onCharCallback(phrase.substring(0, i + 1));
      i++;
    }, speed);
    const stop = () => {
      clearInterval(interval);
      if (this.stopSpeech === stop) this.stopSpeech = null;
    };
    this.stopSpeech = stop;
    return stop;
  }

  // --- 2. PEDRAS NA MESA ---

  /**
   * Batida de pedra em dois estágios simultâneos: o clique seco de osso/marfim (800 Hz, 15 ms)
   * e o baque oco da madeira da mesa (120 Hz, 80 ms), com pitch ±5% a cada jogada.
   * Bucha bate mais grave e mais forte. Pedra de grife soma o timbre dela.
   */
  playTileSlam(isDouble = false, enhancement = null) {
    if (this.isMuted || !this.ready()) return;
    this.duck();
    const j = 1 + (Math.random() - 0.5) * 0.1;
    const weight = isDouble ? 1.25 : 1;
    // osso/marfim: tom curtíssimo + estalo filtrado no mesmo ponto
    this.tone({ type: 'triangle', freq: 800 * j, peak: 0.34 * weight, dur: 0.015, attack: 0.001 });
    this.noise({ freq: 800 * j * 2.2, q: 2.2, peak: 0.42 * weight, dur: 0.015 });
    if (this.surface === 'plastico') this.plasticBody(isDouble, j, weight);
    else if (this.surface === 'tabua') this.plankBody(isDouble, j, weight);
    else {
      // madeira oca: 120 Hz descendo, com o corpo do tampo
      this.tone({ type: 'triangle', freq: 120 * j * (isDouble ? 0.85 : 1), freqEnd: 72 * j, peak: 0.95 * weight, dur: 0.08, attack: 0.002 });
      // Versão 1.5: o tapa seco na fórmica (bucha: 95 Hz caindo até 30, mais pesado); curto para
      // caber no orçamento de vozes (a batida inteira solta os nós em ~120 ms)
      if (isDouble) this.tone({ type: 'triangle', freq: 95 * j, freqEnd: 30, peak: 0.9, dur: 0.08, attack: 0.001 });
      else this.tone({ freq: 160 * j, freqEnd: 30, peak: 0.45, dur: 0.08, attack: 0.001 });
    }

    const enh = ENHANCEMENT_ALIASES[enhancement] ?? enhancement;
    if (enh === 'gold') this.playGoldTinkle();
    if (enh === 'crystal') this.playCrystalBell();
    if (enh === 'ruby') this.playRubySub();
    if (enh === 'lead') this.playAnvil();
    if (enh === 'ghost') this.playGhostSigh();
    // versão 1.4: o Âmbar estala como resina endurecendo; a Obsidiana chia como lava esfriando
    if (enh === 'amber') this.playCrystalBell();
    if (enh === 'obsidian') this.noise({ freq: 1800, filter: 'highpass', q: 0.6, peak: 0.16, dur: 0.3, attack: 0.02, delay: 0.05 });
  }

  /**
   * Versão 2.30: a mesa de plástico branco do bar: o tampo fino e oco dá um "toc" mais leve e
   * mais alto que a madeira, e os pés de plástico dão um estalinho logo depois.
   */
  plasticBody(isDouble, j, weight) {
    this.tone({ type: 'triangle', freq: 150 * j * (isDouble ? 0.85 : 1), freqEnd: 95 * j, peak: 0.85 * weight, dur: 0.06, attack: 0.002 });
    this.tone({ type: 'triangle', freq: 470 * j, freqEnd: 410 * j, peak: 0.26 * weight, dur: 0.05, attack: 0.001 });
    this.noise({ freq: 2600 * j, q: 3, peak: 0.09 * weight, dur: 0.03, delay: 0.026 });
  }

  /**
   * Versão 2.30: a mesa de tábuas do quiosque: a batida seca na madeira, com a tábua
   * ressoando grave e um "toc" curto de nó de madeira.
   */
  plankBody(isDouble, j, weight) {
    this.tone({ type: 'triangle', freq: 135 * j * (isDouble ? 0.85 : 1), freqEnd: 80 * j, peak: 1 * weight, dur: 0.08, attack: 0.002 });
    this.tone({ type: 'triangle', freq: 250 * j, freqEnd: 215 * j, peak: 0.26 * weight, dur: 0.07, attack: 0.001 });
    this.noise({ freq: 950 * j, q: 2.5, peak: 0.13 * weight, dur: 0.04 });
  }

  /**
   * Versão 4.1: a pancada da batida de bucha ou de carretão: a pedra batida com força no tampo,
   * um baque grave de madeira (bem mais alto que a pedra comum), o estalo do osso e as outras
   * pedras chacoalhando no pano logo depois.
   */
  playFinalSlam() {
    if (this.isMuted || !this.ready()) return;
    this.duck();
    // versão 4.1: cabe nas 6 vozes (eram 8+: o próprio ataque era cortado) e sem picos acima de 1
    this.playTileSlam(true);
    this.tone({ type: 'triangle', freq: 82, freqEnd: 26, peak: 0.8, dur: 0.26, attack: 0.001 });
    this.noise({ freq: 420, filter: 'lowpass', q: 0.8, peak: 0.55, dur: 0.12, attack: 0.001 });
    // as pedras pulando no pano
    [0.08, 0.17].forEach((delay, i) => this.noise({ freq: (1700 + i * 400) * this.jitter(60), q: 3, peak: 0.11 - i * 0.03, dur: 0.018, delay }));
  }

  /** Pedra assentando na mesa (sua ou do rival). */
  playBoneSlam(isDouble = false, enhancement = null) {
    this.playTileSlam(isDouble, enhancement);
  }

  /** Nome antigo (Patch 0.4): o pouso da pedra do rival. */
  playAiSlam(isDouble = false, enhancement = null) {
    this.playBoneSlam(isDouble, enhancement);
  }

  /** Ouro: tilintar cristalino suave (moedinhas de vidro). */
  playGoldTinkle() {
    this.tone({ freq: 2637, peak: 0.07, dur: 0.45, attack: 0.006, delay: 0.03 });
    this.tone({ freq: 3520, peak: 0.05, dur: 0.38, attack: 0.006, delay: 0.1 });
    this.tone({ freq: 3951, peak: 0.035, dur: 0.3, attack: 0.006, delay: 0.17 });
  }

  /** Rubi: sub-grave quente que incha e some (com um harmônico para o alto-falante do iPhone). */
  playRubySub() {
    this.tone({ type: 'triangle', freq: 55, freqEnd: 46, peak: 0.65, dur: 0.6, attack: 0.05 });
  }

  /** Cristal: sino com eco (parciais inarmônicos e um delay com realimentação, desmontado no fim). */
  playCrystalBell() {
    if (this.isMuted || !this.ready()) return;
    const at = this.ctx.currentTime + 0.01;
    const ring = 0.9;
    const tail = 0.75; // os ecos
    this.spawn({
      at,
      end: at + ring + tail,
      bus: this.sfxBus,
      priority: PRIORITY.sfx,
      build: (env) => {
        // Patch 0.9.3: com os efeitos em 0% a rampa exponencial não aceita zero
        const peak = Math.max(2 * SILENT, this.sfxVolume * 0.13);
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(peak, at + 0.004);
        g.exponentialRampToValueAtTime(SILENT, at + ring);
        const sources = [];
        const nodes = [];
        for (const [ratio, amp] of [
          [1, 1],
          [2.76, 0.45],
          [5.4, 0.2],
        ]) {
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = 1568 * ratio;
          const pg = this.ctx.createGain();
          pg.gain.value = amp;
          osc.connect(pg);
          pg.connect(env);
          sources.push(osc);
          nodes.push(pg);
        }
        // eco do sino: a nota já com envelope entra num delay realimentado (cada volta 38% mais baixa)
        // e sai por um ganho próprio, que fecha no fim da cauda para não sobrar nada circulando
        const delay = this.ctx.createDelay(1);
        delay.delayTime.value = 0.19;
        const feedback = this.ctx.createGain();
        feedback.gain.value = 0.38;
        const echoOut = this.ctx.createGain();
        echoOut.gain.setValueAtTime(0.55, at);
        echoOut.gain.setValueAtTime(0.55, at + ring);
        echoOut.gain.exponentialRampToValueAtTime(SILENT, at + ring + tail);
        env.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(echoOut);
        echoOut.connect(this.sfxBus);
        nodes.push(delay, feedback, echoOut);
        return { sources, nodes };
      },
    });
  }

  /** Chumbo: ferro de bigorna (parciais metálicos). */
  playAnvil() {
    [
      [523, 0.3, 0.9],
      [1444, 0.18, 0.6],
      [2825, 0.1, 0.4],
    ].forEach(([freq, peak, dur]) => this.tone({ type: 'triangle', freq, peak, dur }));
    this.noise({ freq: 3500, filter: 'highpass', peak: 0.35, dur: 0.03 });
  }

  /** Fantasma: sopro espectral subindo. */
  playGhostSigh() {
    this.tone({ type: 'sine', freq: 660, freqEnd: 990, peak: 0.12, dur: 0.45, attack: 0.1 });
    this.noise({ freq: 1200, peak: 0.12, dur: 0.4, attack: 0.08, q: 4 });
  }

  // --- 3. TRILHA ADAPTATIVA (sequenciador com antecedência) ---

  playTrack(trackName = 'botecoJazz') {
    // guarda a faixa mesmo com o som desligado (desmutar volta nela)
    this.currentTrack = trackName;
    if (this.isMuted || !this.init()) return;
    const name = TRACKS[trackName] ? trackName : 'botecoJazz';
    if (this.isPlayingMusic && this.seq?.name === name) return;
    this.stopMusic();
    this.isPlayingMusic = true;
    const t = this.ctx.currentTime;
    const start = Math.max(t + 0.08, this.musicHoldUntil);
    // Versão 1.1: a faixa nova já entra no andamento do momento (sem deslizar do zero)
    this.seq = { name, step: 0, next: start, tempo: this.tempoTarget() };
    this.applyCutoff();
    // entrada limpa: a trilha nova sobe do silêncio
    const g = this.musicBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(SILENT, t);
    g.setValueAtTime(SILENT, start);
    g.exponentialRampToValueAtTime(Math.max(SILENT, this.musicVolume * TRACKS[name].level), start + 0.6);
    this.seqTimer = setInterval(() => this.tick(), TICK_MS);
    this.syncAmbience();
  }

  tick() {
    const { ctx, seq } = this;
    if (!seq || !this.isPlayingMusic || this.isMuted) return;
    const now = ctx.currentTime;
    // áudio travado (iOS em segundo plano): nada acumula, retoma do agora
    if (ctx.state !== 'running') {
      seq.next = Math.max(seq.next, now + 0.05);
      return;
    }
    if (seq.next < now - 0.05) seq.next = now + 0.02;
    const track = TRACKS[seq.name];
    while (seq.next < now + LOOKAHEAD) {
      // Versão 1.1: o andamento desliza até o alvo a cada semicolcheia (sem degrau no ritmo)
      const target = this.tempoTarget();
      const from = seq.tempo ?? target;
      seq.tempo = Math.abs(target - from) < 0.002 ? target : from + (target - from) * TEMPO_GLIDE;
      const tempo = seq.tempo;
      this.scheduleStep(track, seq.step, seq.next, tempo);
      seq.next += stepDuration(track, seq.step, tempo);
      seq.step += 1;
    }
  }

  scheduleStep(track, step, at, tempo) {
    const beat = step % 16;
    const bar = Math.floor(step / 16);
    const chord = track.chords[bar % track.chords.length];
    const kit = KITS[track.style] ?? KITS.classic;
    const bass = track.bass[beat];
    if (bass !== undefined) {
      if (kit.bass === 'saw') this.sawBass(chord.root + bass, at, beat % 4 === 0 ? 1 : 0.78, kit.bassOpts);
      else this.bassNote(chord.root + bass, at, beat === 0 ? 1 : 0.8);
    }
    const comp = track.comp[beat];
    if (comp) {
      const vel = beat === 0 ? 1 : 0.8;
      if (kit.comp === 'power') this.powerChord(chord.ep, at, comp / tempo, vel, kit.compOpts);
      else if (kit.comp === 'organ') this.organChord(chord.ep, at, comp / tempo, vel);
      else if (kit.comp === 'pad') this.padChord(chord.ep, at, comp / tempo, vel);
      else this.epChord(chord.ep, at, comp / tempo, beat === 0 ? 1 : 0.78);
    }
    const lead = track.lead?.[beat];
    if (lead !== undefined) {
      // número: intervalo a partir da fundamental; [i, oitava]: a i-ésima nota do acorde
      const note = Array.isArray(lead) ? chord.ep[lead[0] % chord.ep.length] + lead[1] : chord.root + lead;
      const vel = beat % 8 === 0 ? 1 : 0.8;
      if (kit.lead === 'cuica') this.cuica(note, at, vel);
      else if (kit.lead === 'glass') this.glassNote(note, at, vel);
      else this.leadNote(note, at, vel);
    }
    if (track.kick.includes(beat)) this.kick(at, kit.kick);
    // Versão 1.1: no aperto, o bumbo marca os quatro tempos (onde a faixa não marca)
    else if (this.rushing() && beat % 4 === 0) this.kick(at, kit.kick);
    if (track.snare?.includes(beat)) this.snare(at, kit.snare);
    if (track.rim.includes(beat)) this.rim(at);
    const bell = track.bells?.[beat];
    if (bell) this.agogo(at, bell === 'h');
    if (track.clank?.includes(beat)) this.clank(at);
    if (track.toll && beat === 0 && bar % track.toll === 0) this.toll(chord.root + 24, at);
    if (track.brush?.includes(beat)) this.drum({ at, freq: 4200, filter: 'bandpass', q: 0.7, peak: 0.08, dur: 0.16, attack: 0.03 });
    if (track.hats) {
      this.hat(track.hats, beat, at);
      return;
    }
    // camada de tensão: hi-hats em semicolcheias, acento no contratempo e um aberto no fim do compasso
    // (Versão 1.1: também no aperto)
    if (this.layered()) {
      const open = beat === 14;
      const accent = beat % 4 === 2;
      this.drum({ at, freq: 8200, filter: 'highpass', q: 0.8, peak: open ? 0.16 : accent ? 0.13 : 0.07, dur: open ? 0.12 : 0.028 });
    }
  }

  /**
   * Chimbal das faixas dos chefes: `mode` diz em que passos ele toca (ver TRACKS). Acento no
   * contratempo, aberto no fim do compasso; na tensão (alguém com 1 ou 2 corações) ele sobe.
   */
  hat(mode, beat, at) {
    const on = mode === '8' ? beat % 2 === 0 : mode === 'off' ? beat % 4 === 2 : true;
    if (!on) return;
    const boost = this.layered() ? 1.25 : 1;
    if (mode === 'shaker') {
      // ganzá: ruído agudo mais macio, acento no 2º de cada grupo de 4
      this.drum({ at, freq: 6200, filter: 'bandpass', q: 1.4, peak: (beat % 4 === 2 ? 0.1 : 0.05) * boost, dur: 0.03, attack: 0.008, priority: MUSIC.hat });
      return;
    }
    const open = beat === 14;
    const accent = beat % 4 === 2;
    this.drum({ at, freq: 9000, filter: 'highpass', q: 0.9, peak: (open ? 0.15 : accent ? 0.12 : 0.065) * boost, dur: open ? 0.14 : 0.024, priority: MUSIC.hat });
  }

  /** Contrabaixo acústico: corpo triangular + oitava, ataque de dedo e decay natural (mono). */
  bassNote(note, at, vel) {
    const freq = midi(note);
    const dur = 0.55;
    this.spawn({
      at,
      end: at + dur + 0.05,
      bus: this.musicBus,
      priority: MUSIC.bass,
      mono: 'bass',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(0.55 * vel, at + 0.006);
        g.exponentialRampToValueAtTime(0.28 * vel, at + 0.09);
        g.exponentialRampToValueAtTime(SILENT, at + dur);
        // triangular: os harmônicos ímpares fazem o baixo aparecer até no alto-falante do celular
        const body = this.ctx.createOscillator();
        body.type = 'triangle';
        body.frequency.setValueAtTime(freq * 1.012, at);
        body.frequency.exponentialRampToValueAtTime(freq, at + 0.04); // a corda assenta
        const tone = this.ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.Q.value = 2.2; // o "tum" de madeira da caixa do contrabaixo
        tone.frequency.setValueAtTime(1600, at);
        tone.frequency.exponentialRampToValueAtTime(380, at + 0.18);
        body.connect(tone);
        tone.connect(env);
        return { sources: [body], nodes: [tone] };
      },
    });
  }

  /**
   * Piano elétrico: uma senoide por nota (até 3) com tremolo suave. O tremolo é automação
   * no ganho (rampas a 5,2 Hz), não um oscilador LFO: sobra polifonia para os efeitos.
   */
  epChord(notes, at, dur, vel) {
    const tail = dur + 0.22;
    this.spawn({
      at,
      end: at + tail + 0.03,
      bus: this.musicBus,
      priority: MUSIC.harmony,
      mono: 'ep',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(0.16 * vel, at + 0.012);
        g.exponentialRampToValueAtTime(0.09 * vel, at + dur * 0.5);
        g.exponentialRampToValueAtTime(SILENT, at + tail);
        const trem = this.ctx.createGain();
        const half = 1 / 5.2 / 2;
        trem.gain.setValueAtTime(1, at);
        for (let t = half, up = false; t < tail; t += half, up = !up) trem.gain.linearRampToValueAtTime(up ? 1 : 0.68, at + t);
        trem.connect(env);
        const sources = notes.slice(0, 3).map((n) => {
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = midi(n);
          osc.connect(trem);
          return osc;
        });
        return { sources, nodes: [trem] };
      },
    });
  }

  /** Bumbo (ver KICKS): 'soft' do boteco, 'hard' do pedal duplo, 'surdo', 'iron' e 'heart'. */
  kick(at, kind = 'soft') {
    const [from, to, fall, peak, dur] = KICKS[kind] ?? KICKS.soft;
    this.spawn({
      at,
      end: at + dur + 0.03,
      bus: this.musicBus,
      priority: MUSIC.kick,
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(peak, at + 0.003);
        g.exponentialRampToValueAtTime(SILENT, at + dur);
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(from, at);
        osc.frequency.exponentialRampToValueAtTime(to, at + fall);
        osc.connect(env);
        return { sources: [osc] };
      },
    });
  }

  /** Saturação compartilhada (criada uma vez); sem WaveShaper (navegador antigo), passa direto. */
  driveNode(amount = 28) {
    if (typeof this.ctx.createWaveShaper !== 'function') return null;
    this.driveShapes = this.driveShapes ?? {};
    this.driveShapes[amount] = this.driveShapes[amount] ?? driveCurve(amount);
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.driveShapes[amount];
    shaper.oversample = 'none';
    return shaper;
  }

  /**
   * Baixo de serra dos chefes: filtro ressonante abrindo e fechando a cada nota e saturação
   * (mono). `opts` (KITS): `drive` (quanto satura), `from`/`to` (varredura do filtro), `q`,
   * `dur` e `peak`.
   */
  sawBass(note, at, vel, opts = KITS.electric.bassOpts) {
    const { drive: amount = 28, from = 2400, to = 320, q = 7, dur = 0.17, peak = 0.42 } = opts;
    const freq = midi(note);
    this.spawn({
      at,
      end: at + dur + 0.04,
      bus: this.musicBus,
      priority: MUSIC.bass,
      mono: 'bass',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(peak * vel, at + 0.004);
        g.exponentialRampToValueAtTime(peak * 0.48 * vel, at + 0.07);
        g.exponentialRampToValueAtTime(SILENT, at + dur);
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        const tone = this.ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.Q.value = q;
        tone.frequency.setValueAtTime(from, at);
        tone.frequency.exponentialRampToValueAtTime(to, at + dur * 0.7);
        osc.connect(tone);
        const drive = this.driveNode(amount);
        if (drive) {
          tone.connect(drive);
          drive.connect(env);
        } else tone.connect(env);
        return { sources: [osc], nodes: drive ? [tone, drive] : [tone] };
      },
    });
  }

  /** Power chord distorcido (fundamental + quinta, 2 vozes), curto e seco (mono). `opts`: KITS. */
  powerChord(notes, at, dur, vel, opts = KITS.electric.compOpts) {
    const { drive: amount = 28, lp = 3200, peak = 0.13 } = opts;
    const tail = dur + 0.06;
    this.spawn({
      at,
      end: at + tail + 0.03,
      bus: this.musicBus,
      priority: MUSIC.harmony,
      mono: 'ep',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(peak * vel, at + 0.006);
        g.exponentialRampToValueAtTime(peak * 0.54 * vel, at + dur * 0.6);
        g.exponentialRampToValueAtTime(SILENT, at + tail);
        const tone = this.ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.Q.value = 1.2;
        tone.frequency.value = lp;
        const drive = this.driveNode(amount);
        if (drive) {
          drive.connect(tone);
        }
        tone.connect(env);
        const sources = notes.slice(0, 2).map((n, i) => {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = midi(n);
          osc.detune.value = i ? 7 : -7;
          osc.connect(drive ?? tone);
          return osc;
        });
        return { sources, nodes: drive ? [drive, tone] : [tone] };
      },
    });
  }

  /** Arpejo elétrico: onda quadrada com um "bend" curto para baixo, filtrada e seca (mono). */
  leadNote(note, at, vel) {
    const freq = midi(note);
    const dur = 0.11;
    this.spawn({
      at,
      end: at + dur + 0.03,
      bus: this.musicBus,
      priority: MUSIC.lead,
      mono: 'lead',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(0.075 * vel, at + 0.004);
        g.exponentialRampToValueAtTime(SILENT, at + dur);
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq * 1.03, at);
        osc.frequency.exponentialRampToValueAtTime(freq, at + 0.02);
        const tone = this.ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.Q.value = 3;
        tone.frequency.setValueAtTime(3600, at);
        tone.frequency.exponentialRampToValueAtTime(1400, at + dur);
        osc.connect(tone);
        tone.connect(env);
        return { sources: [osc], nodes: [tone] };
      },
    });
  }

  /** Caixa (ver SNARES): o estalo da elétrica, a palma do samba e do ritual, a pancada do ferro. */
  snare(at, kind = 'crack') {
    const [freq, q, peak, dur] = SNARES[kind] ?? SNARES.crack;
    this.drum({ at, freq, filter: 'bandpass', q, peak, dur, attack: 0.001, priority: MUSIC.snare });
  }

  /** Aro da caixa (bossa): estalo de madeira curto. */
  rim(at) {
    this.drum({ at, freq: 1900, filter: 'bandpass', q: 3, peak: 0.16, dur: 0.025, priority: MUSIC.bell });
  }

  drum({ at, freq, filter, q, peak, dur, attack = 0.001, priority = PRIORITY.music }) {
    this.noiseAt({ at, freq, filter, q, peak, dur, attack, priority, bus: this.musicBus });
  }

  /** Uma voz curta de música com um oscilador, filtro opcional e envelope percussivo. */
  musicTone({ at, type, freq, glide = null, peak, dur, attack = 0.004, filter = null, priority, mono = null }) {
    this.spawn({
      at,
      end: at + attack + dur + 0.03,
      bus: this.musicBus,
      priority,
      mono,
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(peak, at + attack);
        g.exponentialRampToValueAtTime(SILENT, at + attack + dur);
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(glide ? freq * glide[0][0] : freq, at);
        for (const [ratio, t] of glide ?? []) osc.frequency.exponentialRampToValueAtTime(freq * ratio, at + t);
        if (!filter) {
          osc.connect(env);
          return { sources: [osc] };
        }
        const f = this.ctx.createBiquadFilter();
        f.type = filter.type;
        f.frequency.value = filter.freq;
        f.Q.value = filter.q ?? 1;
        osc.connect(f);
        f.connect(env);
        return { sources: [osc], nodes: [f] };
      },
    });
  }

  /** Órgão do samba-rock: duas quadradas (a 1ª e a última nota do acorde) filtradas, em stab (mono). */
  organChord(notes, at, dur, vel) {
    const tail = dur + 0.05;
    const pick = [notes[0], notes[notes.length - 1]];
    this.spawn({
      at,
      end: at + tail + 0.03,
      bus: this.musicBus,
      priority: MUSIC.harmony,
      mono: 'ep',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(0.075 * vel, at + 0.008);
        g.setValueAtTime(0.06 * vel, at + Math.max(0.02, dur));
        g.exponentialRampToValueAtTime(SILENT, at + tail);
        const tone = this.ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.frequency.value = 1900;
        tone.Q.value = 1.4;
        tone.connect(env);
        const sources = pick.map((n, i) => {
          const osc = this.ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.value = midi(n);
          osc.detune.value = i ? 4 : -4;
          osc.connect(tone);
          return osc;
        });
        return { sources, nodes: [tone] };
      },
    });
  }

  /** Pad do ritual: duas serras desafinadas que respiram o compasso (filtro abre e fecha) (mono). */
  padChord(notes, at, dur, vel) {
    const tail = dur + 0.35;
    const pick = [notes[0], notes[notes.length - 1]];
    this.spawn({
      at,
      end: at + tail + 0.03,
      bus: this.musicBus,
      priority: MUSIC.harmony,
      mono: 'ep',
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(0.07 * vel, at + 0.35);
        g.setValueAtTime(0.07 * vel, at + dur * 0.7);
        g.exponentialRampToValueAtTime(SILENT, at + tail);
        const tone = this.ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.Q.value = 3;
        tone.frequency.setValueAtTime(320, at);
        tone.frequency.exponentialRampToValueAtTime(1500, at + dur * 0.55);
        tone.frequency.exponentialRampToValueAtTime(420, at + tail);
        tone.connect(env);
        const sources = pick.map((n, i) => {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = midi(n);
          osc.detune.value = i ? 11 : -11;
          osc.connect(tone);
          return osc;
        });
        return { sources, nodes: [tone] };
      },
    });
  }

  /** Cuíca: o "uí" do samba, uma senoide que sobe e cai rápido (mono). */
  cuica(note, at, vel) {
    this.musicTone({ at, type: 'triangle', freq: midi(note), glide: [[0.72, 0], [1.22, 0.06], [0.9, 0.17]], peak: 0.085 * vel, dur: 0.17, attack: 0.012, priority: MUSIC.lead, mono: 'lead' });
  }

  /** Arpejo de vidro do ritual: triangular limpa com cauda (mono). */
  glassNote(note, at, vel) {
    this.musicTone({ at, type: 'triangle', freq: midi(note), peak: 0.06 * vel, dur: 0.3, filter: { type: 'lowpass', freq: 3800, q: 0.7 }, priority: MUSIC.lead, mono: 'lead' });
  }

  /** Agogô: sino de metal alto ou baixo (quadrada num passa-banda estreito). */
  agogo(at, high) {
    this.musicTone({ at, type: 'square', freq: high ? 1046.5 : 784, peak: 0.055, dur: 0.09, attack: 0.002, filter: { type: 'bandpass', freq: high ? 2100 : 1600, q: 5 }, priority: MUSIC.bell });
  }

  /** Batida de ferro (Ferro-Velho): duas parciais inarmônicas num passa-banda, como chapa velha. */
  clank(at) {
    this.spawn({
      at,
      end: at + 0.3,
      bus: this.musicBus,
      priority: MUSIC.bell,
      build: (env) => {
        const g = env.gain;
        g.setValueAtTime(SILENT, at);
        g.exponentialRampToValueAtTime(0.09, at + 0.002);
        g.exponentialRampToValueAtTime(SILENT, at + 0.26);
        const band = this.ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 1500;
        band.Q.value = 1.6;
        band.connect(env);
        const sources = [392, 1082].map((freq) => {
          const osc = this.ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq * 1.02, at);
          osc.frequency.exponentialRampToValueAtTime(freq, at + 0.04);
          osc.connect(band);
          return osc;
        });
        return { sources, nodes: [band] };
      },
    });
  }

  /** Sino grave do ritual: uma triangular que cai devagar, com um leve desafinar no começo. */
  toll(note, at) {
    this.musicTone({ at, type: 'triangle', freq: midi(note), glide: [[1.01, 0], [1, 0.25]], peak: 0.12, dur: 1.3, attack: 0.004, filter: { type: 'lowpass', freq: 2200, q: 0.8 }, priority: MUSIC.toll });
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.seqTimer) {
      clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    this.seq = null;
    if (this.ctx) this.releaseAll(true);
    this.syncAmbience(0.8);
  }

  /**
   * Versão 4.1: o app foi para o fundo: o áudio para de vez (não gasta bateria nem processa nada);
   * voltando, ele religa (o iOS às vezes deixa o contexto "interrompido" e mudo se ninguém pede).
   */
  pause() {
    if (this.ctx && this.ctx.state === 'running') {
      this.wasInterrupted = true;
      this.ctx.suspend().catch(() => {});
    }
  }

  wake() {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    writeMuted(this.isMuted);
    if (this.isMuted) {
      this.stopMusic();
      this.stopSpeech?.();
      this.clearTimers();
      if (this.ctx) this.releaseAll();
      // versão 4.1: o coração de fundo para de agendar (antes seguia rodando calado)
      if (this.heartTimer) clearInterval(this.heartTimer);
      this.heartTimer = null;
      this.syncAmbience(0.1);
    } else {
      this.playTrack(this.currentTrack ?? 'botecoJazz');
      const lvl = this.heartLevel;
      this.heartLevel = 0;
      if (lvl) this.setHeartbeat(lvl);
    }
    return this.isMuted;
  }

  // --- 4. OS OUTROS SONS DO JOGO ---

  playCoinJingle() {
    this.tone({ freq: 987.77, peak: 0.28, dur: 0.08 }); // B5
    this.tone({ freq: 1318.51, peak: 0.3, dur: 0.24, delay: 0.08 }); // E6
  }

  /**
   * Seu Tião das Moedas (Patch 0.6.1): cada moeda que cai no contador dá um "tim" metálico,
   * um semitom acima da anterior (o som cresce com a pilha). Duas parciais inarmônicas
   * (o timbre de metal) e nada mais: com as moedas espaçadas, cabe no orçamento de vozes.
   */
  playCoinTing(step = 0) {
    const freq = 880 * 2 ** (Math.min(step, 18) / 12) * this.jitter(18);
    this.tone({ type: 'triangle', freq, peak: 0.16 + Math.min(step, 12) * 0.006, dur: 0.09, attack: 0.002 });
    this.tone({ freq: freq * 2.76, peak: 0.05, dur: 0.06, attack: 0.001 });
  }

  /**
   * Versão 2.2: o pacote lacrado tremendo na mão (400 ms). Papel (maço, saco): estalinhos de
   * celofane/papel que sobem de tom; engradado: a madeira rangendo, um gemido grave que sobe.
   */
  playPackShake(kind = 'paper') {
    const wood = kind === 'wood';
    for (let i = 0; i < 7; i += 1) {
      const t = i / 6;
      this.noise({ freq: (wood ? 380 : 2600) * (1 + t * 0.9), filter: 'bandpass', q: wood ? 7 : 2.2, peak: 0.08 + t * 0.07, dur: wood ? 0.05 : 0.025, delay: i * 0.055 });
    }
    if (wood) this.tone({ type: 'sawtooth', freq: 120, freqEnd: 210, peak: 0.05, dur: 0.38, attack: 0.04 });
    else this.tone({ type: 'triangle', freq: 520, freqEnd: 980, peak: 0.04, dur: 0.36, attack: 0.05 });
  }

  /** Versão 2.2: o rasgo do papel (ou o estalo da madeira rachando) e o clarão. */
  playPackBurst(kind = 'paper') {
    if (kind === 'wood') {
      this.noise({ freq: 900, filter: 'bandpass', q: 1.4, peak: 0.36, dur: 0.12 });
      this.tone({ type: 'triangle', freq: 150, freqEnd: 60, peak: 0.3, dur: 0.16, attack: 0.002 });
      this.noise({ freq: 2400, filter: 'highpass', q: 0.7, peak: 0.16, dur: 0.08, delay: 0.05 });
    } else {
      this.noise({ freq: 3200, filter: 'highpass', q: 0.8, peak: 0.3, dur: 0.16, attack: 0.01 });
      this.noise({ freq: 1500, filter: 'bandpass', q: 1.2, peak: 0.16, dur: 0.1, delay: 0.04 });
    }
    this.tone({ freq: 1567.98, peak: 0.12, dur: 0.3, delay: 0.08 }); // o brilho do que saiu
  }

  /** Versão 2.2: as três opções aparecendo (um arpejo que sobe, mais brilhante se tiver mítico). */
  playPackReveal(best = 'comum') {
    const top = { comum: 0, raro: 1, lendario: 2, mitico: 3 }[best] ?? 0;
    [523.25, 659.25, 783.99, 1046.5].slice(0, 2 + Math.min(2, top)).forEach((f, i) => this.tone({ type: 'triangle', freq: f, peak: 0.12, dur: 0.18, delay: i * 0.07 }));
    if (top >= 3) this.tone({ freq: 2093, peak: 0.08, dur: 0.5, delay: 0.3, partials: [[1, 1], [2.76, 0.3]] });
  }

  /** Versão 2.2: a tranca de latão fechando (o item escolhido indo para a bolsa). */
  playLatch() {
    this.noise({ freq: 2400, filter: 'bandpass', q: 3, peak: 0.22, dur: 0.03 });
    this.tone({ type: 'triangle', freq: 1760, peak: 0.12, dur: 0.06, attack: 0.001, delay: 0.01 });
    this.noise({ freq: 1200, filter: 'bandpass', q: 4, peak: 0.2, dur: 0.04, delay: 0.07 });
    this.tone({ freq: 2637, peak: 0.07, dur: 0.12, delay: 0.075 });
  }

  /** Versão 2.2: entrando na loja: o sininho da porta (dois toques de latão). */
  playShopBell() {
    const bell = [[1, 1], [2.76, 0.35], [5.4, 0.12]];
    this.tone({ freq: 1318.51, peak: 0.16, dur: 0.5, attack: 0.002, partials: bell });
    this.tone({ freq: 1046.5, peak: 0.13, dur: 0.6, attack: 0.002, delay: 0.16, partials: bell });
  }

  /** Versão 2.2: entrando no beco: o neon acendendo, zumbido e os estalos da falha. */
  playNeonBuzz() {
    this.tone({ type: 'sawtooth', freq: 100, peak: 0.05, dur: 0.7, attack: 0.02 });
    [0, 0.18, 0.27, 0.5].forEach((d) => this.noise({ freq: 3600, filter: 'highpass', q: 0.8, peak: 0.12, dur: 0.02, delay: d }));
  }

  /** Versão 2.2: entrando no porão: o interruptor e a lâmpada esquentando. */
  playLightOn() {
    this.noise({ freq: 1800, filter: 'bandpass', q: 3, peak: 0.24, dur: 0.025 });
    this.tone({ type: 'triangle', freq: 120, peak: 0.04, dur: 0.6, attack: 0.08, delay: 0.05 });
    this.noise({ freq: 4200, filter: 'highpass', q: 0.8, peak: 0.08, dur: 0.02, delay: 0.32 });
  }

  /** Versão 2.2: a mercadoria assentando na prateleira (um toque de madeira por peça). */
  playShelfTap(index = 0) {
    this.tone({ type: 'triangle', freq: 220 * (1 + index * 0.06), freqEnd: 120, peak: 0.12, dur: 0.05, attack: 0.002 });
  }

  /** Versão 2.2: o que você não escolheu desmanchando em cinza (sopro grave e curto). */
  playAsh() {
    this.noise({ freq: 700, filter: 'lowpass', q: 0.7, peak: 0.12, dur: 0.4, attack: 0.05 });
  }

  /**
   * Versão 1.5: múltiplo de 5 em sequência. Cada fechamento seguido do mesmo jogador sobe o tom
   * (×1,12 por degrau, até 10 degraus), a partir do Dó: o combo vai ficando mais agudo e mais brilhante.
   */
  playComboStep(step = 0) {
    const k = Math.min(Math.max(0, step), 10);
    const base = 261.63 * 2 * 1.12 ** k;
    this.tone({ type: 'triangle', freq: base, peak: 0.26, dur: 0.18, attack: 0.002 });
    this.tone({ freq: base * 1.5, peak: 0.2, dur: 0.16, delay: 0.06 });
    if (k >= 2) this.tone({ freq: base * 2, peak: 0.12 + k * 0.01, dur: 0.14, delay: 0.11 });
  }

  /** Versão 1.5: a pedrinha batendo no feltro, uma por pedra da mão que chega (cascata). */
  playDealTick(index = 0) {
    const j = 1 + index * 0.035;
    this.tone({ type: 'triangle', freq: 640 * j, peak: 0.12, dur: 0.012, attack: 0.001 });
    this.tone({ type: 'triangle', freq: 130 * j, freqEnd: 70, peak: 0.28, dur: 0.05, attack: 0.002 });
  }

  /**
   * Versão 1.5: o estalo seco de um coração trincando (um por coração, em sequência).
   * Versão 2.0: agora é vidro: o "tec" agudo do estalo, duas parciais inarmônicas curtas
   * (o vidro rachando) e o caquinho tilintando logo depois, por cima do baque grave.
   */
  /**
   * Versão 2.34: a tela partindo ao perder: o estalo do vidro rachando (agudo e seco), o baque
   * grave do corpo e uns cacos tilintando depois.
   */
  /**
   * Versão 2.43: a morte (ScreenBreak.jsx), no tempo da cena: o golpe surdo, o coração batendo
   * duas vezes cada vez mais devagar, o vidro estilhaçando e os cacos tilintando ao cair, o
   * silêncio e a pedra balançando e tombando na mesa. (Poucas vozes de cada vez: o motor toca no
   * máximo seis, e as mais velhas seriam cortadas.)
   */
  playDeath(short = false) {
    if (this.isMuted || !this.ready()) return;
    // os três golpes: um baque grave e o vidro trincando (o terceiro mais forte)
    for (const [t, k] of [
      [0, 1],
      [1.1, 0.75],
      [2.1, 1],
    ]) {
      this.tone({ type: 'sine', freq: 78, freqEnd: 32, peak: 0.55 * k, dur: 0.6, attack: 0.004, delay: t });
      this.noise({ freq: 420, q: 0.8, peak: 0.3 * k, attack: 0.002, dur: 0.16, delay: t });
      this.noise({ freq: 5200, filter: 'highpass', q: 0.7, peak: 0.14 * k, attack: 0.001, dur: 0.06, delay: t + 0.03 });
      // o estalar das trincas correndo
      for (let i = 0; i < 3; i += 1) this.tone({ freq: 2400 + ((i * 1733 + t * 997) % 2600), peak: 0.04 * k, dur: 0.045, attack: 0.001, delay: t + 0.12 + i * 0.13 });
    }
    // o coração, duas vezes, cada vez mais devagar e mais longe
    for (const [t, k] of [
      [0.5, 1],
      [1.65, 0.6],
    ]) {
      // (grave mas com corpo em 90–120 Hz: senão some no alto-falante do celular)
      this.tone({ type: 'triangle', freq: 120, freqEnd: 52, peak: 0.55 * k, dur: 0.17, attack: 0.004, delay: t });
      this.tone({ type: 'triangle', freq: 100, freqEnd: 46, peak: 0.4 * k, dur: 0.19, attack: 0.004, delay: t + 0.24 });
    }
    // o vidro se partindo e os cacos caindo (um tilintar para cada um, espalhado)
    this.noise({ freq: 3600, filter: 'highpass', q: 0.6, peak: 0.32, attack: 0.002, dur: 0.4, delay: 3.0 });
    this.noise({ freq: 1400, q: 0.9, peak: 0.18, attack: 0.002, dur: 0.24, delay: 3.02 });
    for (let i = 0; i < 14; i += 1) {
      const t = 3.15 + i * 0.15 + ((i * 0.618) % 1) * 0.08;
      const f = 3000 + ((i * 2971) % 3800);
      this.tone({ freq: f, peak: 0.065 - i * 0.003, dur: 0.08 + ((i * 37) % 5) * 0.015, attack: 0.001, delay: t });
    }
    // (a versão curta, da roda online, acaba nos cacos)
    if (short) return;
    // a lâmpada: acende três vezes (o estalo e o zumbido elétrico), apaga de uma vez
    for (const [on, off] of [
      [5.2, 6.3],
      [6.75, 7.85],
      [8.3, 9.65],
    ]) {
      this.noise({ freq: 2600, q: 1.4, peak: 0.12, attack: 0.001, dur: 0.03, delay: on });
      this.noise({ freq: 2600, q: 1.4, peak: 0.08, attack: 0.001, dur: 0.025, delay: on + 0.13 });
      this.tone({ type: 'sawtooth', freq: 100, peak: 0.018, dur: off - on - 0.05, attack: 0.05, delay: on + 0.02 });
      this.noise({ freq: 1800, q: 1.2, peak: 0.1, attack: 0.001, dur: 0.03, delay: off });
    }
    // a pedra: dois toques de madeira no balanço e o tombo
    this.tone({ type: 'triangle', freq: 420, freqEnd: 300, peak: 0.08, dur: 0.05, attack: 0.002, delay: 8.81 });
    this.tone({ type: 'triangle', freq: 400, freqEnd: 280, peak: 0.07, dur: 0.05, attack: 0.002, delay: 8.91 });
    this.tone({ type: 'triangle', freq: 210, freqEnd: 90, peak: 0.42, dur: 0.22, attack: 0.002, delay: 9.35 });
    this.noise({ freq: 700, q: 0.8, peak: 0.25, attack: 0.002, dur: 0.12, delay: 9.35 });
    this.tone({ type: 'triangle', freq: 260, freqEnd: 140, peak: 0.12, dur: 0.1, attack: 0.002, delay: 9.44 });
    // o letreiro "O BAR FECHOU" acendendo: os estalos do LED falhando e o zumbido elétrico
    for (const t of [10.05, 10.19, 10.35]) this.noise({ freq: 3200, q: 1.5, peak: 0.1, attack: 0.001, dur: 0.025, delay: t });
    this.tone({ type: 'sawtooth', freq: 120, peak: 0.022, dur: 1.1, attack: 0.08, delay: 10.35 });
  }

  playScreenBreak() {
    if (this.isMuted || !this.ready()) return;
    this.noise({ freq: 4200, filter: 'highpass', q: 0.7, peak: 0.42, dur: 0.05 });
    this.tone({ type: 'sawtooth', freq: 180, freqEnd: 40, peak: 0.5, dur: 0.22, attack: 0.002 });
    this.tone({ freq: 3100, peak: 0.08, dur: 0.12, attack: 0.001, delay: 0.09 });
    this.tone({ freq: 4700, peak: 0.06, dur: 0.1, attack: 0.001, delay: 0.17 });
    this.tone({ freq: 3900, peak: 0.05, dur: 0.12, attack: 0.001, delay: 0.26 });
  }

  /**
   * Versão 2.35: tomou dano: a trilha some para o fundo (abafada e baixa) enquanto o olho fecha e
   * abre, e volta devagar depois. Os efeitos não passam por aqui (só a música).
   */
  muffleMusic() {
    if (!this.musicBus || !this.muffle || !this.ctx) return;
    const t = this.ctx.currentTime;
    const f = this.muffle.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(MUFFLE_SHUT, f.value), t);
    f.exponentialRampToValueAtTime(MUFFLE_SHUT, t + 0.35);
    this.hurtDuck = HURT_DUCK;
    this.rampMusic(this.musicLevel(), 0.35);
    if (this.hurtTimer) clearTimeout(this.hurtTimer);
    // (timer próprio, não `later`: mesmo no mudo a trilha tem que destravar depois)
    this.hurtTimer = setTimeout(() => {
      this.hurtTimer = null;
      this.hurtDuck = 1;
      if (!this.ctx || !this.muffle) return;
      const now = this.ctx.currentTime;
      const ff = this.muffle.frequency;
      ff.cancelScheduledValues(now);
      ff.setValueAtTime(Math.max(MUFFLE_SHUT, ff.value), now);
      // (exponencial: o ouvido sente a abertura por igual, de 420 Hz até tudo)
      ff.exponentialRampToValueAtTime(MUFFLE_OPEN, now + HURT_RECOVER);
      this.rampMusic(this.musicLevel(), HURT_RECOVER);
    }, HURT_HOLD * 1000);
  }

  /**
   * Versão 2.37: o som do dano num AudioBuffer, montado uma vez. Versão 2.37.1: direto das
   * amostras (sem decodificar MP3: no celular a decodificação não chegava a tocar). Devolve a
   * promessa do buffer (já resolvida: a montagem é síncrona e leva poucos ms).
   */
  loadHurtSound() {
    if (this.hurtBuf || !this.ctx || typeof globalThis.atob !== 'function') return Promise.resolve(this.hurtBuf ?? null);
    // versão 2.45.1: as amostras (~150 KB) vêm à parte, quando o jogo já abriu (não pesam na
    // abertura do app)
    this.hurtLoading ??= import('./hurtSoundData.js')
      .then(({ HURT_SOUND_GAIN, HURT_SOUND_RATE, hurtSoundSamples }) => {
        const data = hurtSoundSamples();
        const buf = this.ctx.createBuffer(1, data.length, HURT_SOUND_RATE);
        buf.getChannelData(0).set(data);
        this.hurtGain = HURT_SOUND_GAIN;
        this.hurtBuf = buf;
        return buf;
      })
      .catch(() => {
        this.hurtLoading = null;
        return null;
      });
    return this.hurtLoading;
  }

  /** Deixa o som do dano pronto num momento ocioso (o golpe não espera a decodificação). */
  warmHurtSound() {
    if (typeof window === 'undefined') return;
    const go = () => this.loadHurtSound();
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 5000 });
    else setTimeout(go, 1500);
  }

  /**
   * Versão 2.37: tomou dano: a respiração gravada e o "tuin" do ouvido, no volume combinado com a
   * trilha (acompanha o volume da música, ou o dos efeitos se estiver mais alto). Vai direto ao
   * mestre: o passa-baixa quente dos efeitos comeria o zumbido agudo.
   */
  playHurtSound() {
    if (this.isMuted || !this.ready()) return;
    if (!this.hurtBuf) this.loadHurtSound();
    const buffer = this.hurtBuf;
    if (!buffer) return;
    const at = this.ctx.currentTime + 0.005;
    // 15% da trilha: acompanha o volume da música (e o dos efeitos, se ele estiver mais alto)
    const level = (this.hurtGain ?? 0) * Math.max(this.musicVolume / 0.4, this.sfxVolume / 0.7);
    this.spawn({
      at,
      end: at + buffer.duration + 0.05,
      bus: this.master,
      priority: PRIORITY.sfx,
      build: (env) => {
        env.gain.setValueAtTime(Math.max(SILENT, level), at);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(env);
        return { sources: [src] };
      },
    });
  }


  playHeartBreak() {
    if (this.isMuted || !this.ready()) return;
    const j = 1 + (Math.random() - 0.5) * 0.08;
    this.noise({ freq: 3600 * j, filter: 'highpass', q: 0.8, peak: 0.36, dur: 0.025 });
    this.tone({ freq: 2930 * j, peak: 0.1, dur: 0.07, attack: 0.001 });
    this.tone({ freq: 4170 * j, peak: 0.07, dur: 0.05, attack: 0.001, delay: 0.008 });
    this.tone({ type: 'sawtooth', freq: 300, freqEnd: 80, peak: 0.22, dur: 0.07, attack: 0.001 });
    this.tone({ freq: 5270 * j, peak: 0.05, dur: 0.04, attack: 0.001, delay: 0.06 });
  }

  /**
   * Versão 2.0: bucha na mesa: a mão espalmada pesada na fórmica do boteco. O estalo da palma
   * (ruído médio, largo), o baque surdo do tampo e o chocalhar das pedras na mesa.
   */
  playPalmSlap() {
    if (this.isMuted || !this.ready()) return;
    this.noise({ freq: 1100, q: 0.7, peak: 0.5, dur: 0.05 });
    this.tone({ type: 'triangle', freq: 82, freqEnd: 34, peak: 0.85, dur: 0.14, attack: 0.001 });
    this.noise({ freq: 320, q: 2.5, peak: 0.2, dur: 0.07, delay: 0.03 });
  }

  /** Versão 2.0: as faíscas da tranca (chiado agudo picotado) por cima de uma batida de bigorna. */
  playSparks() {
    if (this.isMuted || !this.ready()) return;
    this.tone({ type: 'triangle', freq: 62, freqEnd: 26, peak: 0.9, dur: 0.24, attack: 0.001 });
    this.noise({ freq: 2200, q: 1.5, peak: 0.34, dur: 0.04 });
    [0.03, 0.08, 0.12, 0.19, 0.27].forEach((delay, i) => {
      this.noise({ freq: 5200 + i * 600, filter: 'highpass', q: 0.7, peak: 0.16 - i * 0.02, dur: 0.02, delay });
    });
  }

  /** Versão 2.0: a ficha de dificuldade presa na tampa da maleta: o estalo de metal ("tlinc"). */
  playTokenClick() {
    if (this.isMuted || !this.ready()) return;
    this.noise({ freq: 3200, filter: 'highpass', q: 0.8, peak: 0.3, dur: 0.02 });
    this.tone({ type: 'triangle', freq: 1860, peak: 0.16, dur: 0.06, attack: 0.001 });
    this.tone({ freq: 2790, peak: 0.08, dur: 0.04, attack: 0.001, delay: 0.012 });
  }

  /** Versão 2.0: a explosão de moedas (vitória na rodada): seis "tins" caindo um atrás do outro. */
  playCoinBurst() {
    if (this.isMuted || !this.ready()) return;
    for (let i = 0; i < 6; i += 1) {
      const freq = 1320 * 2 ** ((i * 2 + (i % 2)) / 12) * this.jitter(25);
      this.tone({ type: 'triangle', freq, peak: 0.12, dur: 0.08, attack: 0.002, delay: i * 0.045 + Math.random() * 0.012 });
    }
  }

  /** Nome antigo do cristal (Patch 0.4). */
  playGlassPing() {
    this.playCrystalBell();
  }

  /** Nome antigo do rubi (Patch 0.4). */
  playDeepBassDrop() {
    this.playRubySub();
  }

  /**
   * Clique mecânico de gatilho (Patch 0.5.5): o estalo metálico da placa afundando e o
   * "toc" da trava. Toques repetidos em menos de 60 ms viram um só (o App toca o clique em
   * todo botão e alguns botões também chamam playClick no próprio handler).
   */
  /**
   * Versão 2.8: o tique seco de osso ao pegar uma pedra da mão (marfim batendo em marfim):
   * estalo curto e agudo e um corpo grave bem curtinho; sobe meio tom quando ela sobe do leque.
   */
  playBoneTick(lift = true) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastTickAt ?? -1e9) < 50) return;
    this.lastTickAt = now;
    const j = this.jitter(70);
    this.noise({ freq: (lift ? 2900 : 2500) * j, filter: 'bandpass', q: 7, peak: 0.24, dur: 0.018 });
    this.tone({ type: 'triangle', freq: (lift ? 1250 : 1050) * j, freqEnd: (lift ? 980 : 820) * j, peak: 0.07, dur: 0.02, attack: 0.001 });
    this.tone({ type: 'sine', freq: 180, freqEnd: 120, peak: 0.12, dur: 0.03, attack: 0.001, delay: 0.004 });
  }

  playClick() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastClickAt ?? -1e9) < 60) return;
    this.lastClickAt = now;
    const j = this.jitter(50);
    this.noise({ freq: 3400 * j, filter: 'highpass', q: 0.8, peak: 0.22, dur: 0.012 });
    this.tone({ type: 'square', freq: 1900 * j, freqEnd: 900 * j, peak: 0.05, dur: 0.008, attack: 0.001 });
    this.tone({ type: 'triangle', freq: 210 * j, freqEnd: 120 * j, peak: 0.22, dur: 0.035, attack: 0.001, delay: 0.012 });
  }

  /**
   * Virar a página (Patch 0.9.3: livro, caderno, lousa): o papel arrastando (ruído que sobe de
   * grave para agudo), a borda estalando e a folha assentando de leve.
   */
  playPageTurn() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastPageAt ?? -1e9) < 90) return;
    this.lastPageAt = now;
    this.noise({ freq: 1800, filter: 'bandpass', q: 0.7, peak: 0.16, dur: 0.1, attack: 0.025 });
    this.noise({ freq: 5200, filter: 'highpass', q: 0.6, peak: 0.08, dur: 0.045, delay: 0.06 });
    this.tone({ type: 'triangle', freq: 170, freqEnd: 110, peak: 0.07, dur: 0.03, attack: 0.002, delay: 0.12 });
  }

  /** Carrossel do Balcão (Patch 0.9.3): a maleta arrastada na madeira e o toque ao assentar. */
  playCaseSlide() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastSlideAt ?? -1e9) < 70) return;
    this.lastSlideAt = now;
    this.noise({ freq: 700, filter: 'lowpass', q: 0.8, peak: 0.22, dur: 0.11, attack: 0.03 });
    this.tone({ type: 'triangle', freq: 190, freqEnd: 120, peak: 0.12, dur: 0.04, attack: 0.002, delay: 0.1 });
  }

  /**
   * A dificuldade escolhida no Balcão (Patch 0.9.3): o pesadelo chegando.
   * 1 (Peças Pretas): um zumbido grave que incha e bate contra ele mesmo, e o ronco por baixo.
   * 2 (Peças Prateadas, Inferno): mais grave e mais áspero, e o coração batendo no escuro.
   */
  playDread(level = 1) {
    this.duck();
    if (level >= 2) {
      this.tone({ type: 'sine', freq: 62, freqEnd: 41, peak: 0.62, dur: 1.1, attack: 0.08 });
      this.tone({ type: 'sawtooth', freq: 124, freqEnd: 83, peak: 0.07, dur: 0.9, attack: 0.1 });
      this.noise({ freq: 220, filter: 'lowpass', q: 0.9, peak: 0.3, dur: 0.9, attack: 0.12 });
      this.playHeartbeat();
      return;
    }
    this.tone({ type: 'sine', freq: 87, freqEnd: 73, peak: 0.42, dur: 0.95, attack: 0.12 });
    this.tone({ type: 'sine', freq: 92, freqEnd: 77, peak: 0.26, dur: 0.85, attack: 0.16 });
    this.noise({ freq: 320, filter: 'lowpass', q: 0.8, peak: 0.16, dur: 0.7, attack: 0.15 });
  }

  /** REEMBARALHAR: dados chacoalhando dentro do copo de couro e o copo batendo no balcão. */
  playDiceShake() {
    this.duck();
    [0, 0.07, 0.13, 0.21, 0.26, 0.34, 0.4].forEach((delay, i) => {
      this.noise({ freq: 2200 + (i % 3) * 600, q: 3, peak: 0.28, dur: 0.02, delay });
    });
    this.tone({ type: 'triangle', freq: 150, freqEnd: 70, peak: 0.6, dur: 0.09, delay: 0.5 });
    this.noise({ freq: 900, q: 1.2, peak: 0.25, dur: 0.05, delay: 0.5 });
  }

  /** Selecionou uma bucha: estalo + brilho curto. */
  playPowerSelect() {
    this.tone({ type: 'triangle', freq: 260, freqEnd: 190, peak: 0.2, dur: 0.06 });
    this.tone({ freq: 1318.5, peak: 0.1, dur: 0.18, delay: 0.03 });
  }

  /** Pedra puxada do dorme: arrasto + toque leve. */
  playDraw() {
    this.noise({ freq: 900, q: 1.8, peak: 0.2, dur: 0.16, attack: 0.03 });
    this.tone({ type: 'triangle', freq: 300, freqEnd: 180, peak: 0.18, dur: 0.05, delay: 0.2 });
  }

  /** Passar a vez: duas batidas de nó dos dedos na mesa. */
  playPass() {
    this.tone({ freq: 135, freqEnd: 70, peak: 0.6, dur: 0.12 });
    this.tone({ freq: 120, freqEnd: 70, peak: 0.6, dur: 0.12, delay: 0.17 });
  }

  /**
   * Sem jogadas, turno passado: o "uó-uó-uóóó" descendente de erro (quadrada filtrada pela
   * saída quente) fechando com as duas batidas do passe.
   */
  playNoMoves() {
    this.duck();
    [
      [392, 370, 0],
      [330, 311, 0.2],
      [262, 196, 0.4],
    ].forEach(([freq, freqEnd, delay], i) =>
      this.tone({ type: 'square', freq, freqEnd, peak: 0.1, dur: i === 2 ? 0.5 : 0.16, attack: 0.01, delay }),
    );
    this.tone({ freq: 120, freqEnd: 62, peak: 0.55, dur: 0.12, delay: 0.98 });
    this.tone({ freq: 110, freqEnd: 58, peak: 0.5, dur: 0.14, delay: 1.14 });
  }

  /** Compra na loja: gaveta do caixa + moedas. */
  playPurchase() {
    this.noise({ freq: 1800, peak: 0.25, dur: 0.05 });
    this.tone({ type: 'triangle', freq: 180, freqEnd: 120, peak: 0.3, dur: 0.08 });
    this.tone({ freq: 2093, peak: 0.15, dur: 0.3, delay: 0.07 });
    this.tone({ freq: 2637, peak: 0.14, dur: 0.42, delay: 0.13 });
  }

  /** Talismã ou pedra disparou: brilho curto (descendo quando é contra você). */
  playChime(tone = 'player') {
    const notes = tone === 'enemy' ? [659, 523, 392] : tone === 'info' ? [988, 1319] : [1319, 1760, 2637];
    notes.forEach((freq, i) => this.tone({ type: 'triangle', freq, peak: 0.1, dur: 0.28, delay: i * 0.06 }));
  }

  /** Relógio Quebrado: varredura de trás pra frente. */
  playRewind() {
    this.tone({ type: 'triangle', freq: 220, freqEnd: 1320, peak: 0.14, dur: 0.12, attack: 0.25 });
    this.playTileSlam(false);
  }

  /** Tranca: pedras travando — clac-clac-clac. */
  playLock() {
    [0, 0.11, 0.22].forEach((delay) => {
      this.noise({ freq: 1900, q: 2, peak: 0.35, dur: 0.03, delay });
      this.tone({ type: 'square', freq: 210, freqEnd: 150, peak: 0.08, dur: 0.05, delay });
    });
  }

  /**
   * Maleta destrancando no Balcão (Patch 0.6.3): o estalo seco do cadeado, a mola da argola e a
   * corrente escorregando e caindo no feltro.
   */
  playChainUnlock() {
    this.noise({ freq: 2600, filter: 'highpass', q: 0.9, peak: 0.34, dur: 0.03 });
    this.tone({ type: 'triangle', freq: 170, freqEnd: 85, peak: 0.3, dur: 0.07, attack: 0.001 });
    this.tone({ type: 'square', freq: 1250, freqEnd: 620, peak: 0.05, dur: 0.05, delay: 0.07 });
    [0.16, 0.22, 0.27, 0.33, 0.42].forEach((delay, i) => this.noise({ freq: 3200 - i * 260, q: 3, peak: 0.16 - i * 0.02, dur: 0.025, delay }));
    this.tone({ type: 'triangle', freq: 120, freqEnd: 70, peak: 0.18, dur: 0.09, delay: 0.5 });
  }

  /** Tocar numa maleta trancada: a corrente sacode contra o cadeado. */
  playChainRattle() {
    [0, 0.06, 0.13].forEach((delay, i) => this.noise({ freq: 3000 - i * 300, q: 3, peak: 0.18, dur: 0.025, delay }));
    this.tone({ type: 'square', freq: 240, freqEnd: 180, peak: 0.05, dur: 0.04, delay: 0.02 });
  }

  /**
   * Conquista desbloqueada (Patch 0.7.0): fanfarra metálica curta. Dois "tins" de metal
   * subindo (parciais inarmônicas), o acorde de metais aberto e o brilho do prato por cima.
   * Não segura a trilha: o aviso pode chegar no meio da partida.
   */
  playAchievement() {
    this.duck();
    [
      [784, 0],
      [1047, 0.09],
    ].forEach(([freq, delay]) => {
      this.tone({ type: 'triangle', freq, peak: 0.14, dur: 0.1, attack: 0.002, delay });
      this.tone({ freq: freq * 2.76, peak: 0.04, dur: 0.07, attack: 0.001, delay });
    });
    this.brassChord([67, 72, 76, 79], { delay: 0.2, dur: 0.7, peak: 0.1 });
    [1568, 2093, 2637].forEach((freq, i) => this.tone({ type: 'triangle', freq, peak: 0.06, dur: 0.5, delay: 0.24 + i * 0.05 }));
    this.noise({ freq: 7000, filter: 'highpass', q: 0.6, peak: 0.1, dur: 0.6, attack: 0.01, delay: 0.2 });
  }

  /**
   * Trovão do Dono da Noite (Patch 0.8.0): o estalo do raio, o ronco grave que rola por
   * mais de um segundo e o tremor por baixo. A trilha abaixa enquanto ele passa.
   */
  playThunder() {
    this.duck();
    this.noise({ freq: 3800, filter: 'highpass', q: 0.7, peak: 0.42, dur: 0.09, attack: 0.002 });
    this.noise({ freq: 1400, filter: 'bandpass', q: 0.6, peak: 0.3, dur: 0.22, attack: 0.004, delay: 0.04 });
    [0.12, 0.42, 0.85].forEach((delay, i) => this.noise({ freq: 160 - i * 30, filter: 'lowpass', q: 0.8, peak: 0.55 - i * 0.12, dur: 0.9 + i * 0.3, attack: 0.05, delay }));
    this.tone({ type: 'sine', freq: 52, freqEnd: 30, peak: 0.6, dur: 1.6, attack: 0.08, delay: 0.1 });
  }

  /**
   * Entrada do Dono (Patch 0.8.2), 1: a luz do boteco falhando. O zumbido da fiação por baixo e
   * um estalo elétrico em cada apagada (no mesmo tempo das piscadas da entrada, secretPixel.js).
   */
  playLightsFlicker() {
    this.duck();
    this.tone({ type: 'sawtooth', freq: 60, freqEnd: 58, peak: 0.07, dur: FLICKER_OUT, attack: 0.05 });
    FLICKER_CUTS.forEach((delay, i) => {
      this.noise({ freq: 5200, filter: 'highpass', q: 0.8, peak: 0.26, dur: 0.035, delay });
      this.tone({ type: 'square', freq: 118 - i * 8, freqEnd: 70, peak: 0.07, dur: 0.07, delay: delay + 0.01 });
    });
    // o último estalo, mais forte: a lâmpada queima
    this.noise({ freq: 2600, filter: 'bandpass', q: 0.9, peak: 0.34, dur: 0.06, delay: FLICKER_OUT });
    this.tone({ type: 'triangle', freq: 1900, freqEnd: 240, peak: 0.06, dur: 0.16, delay: FLICKER_OUT + 0.01 });
  }

  /** Versão 2.44, o ritual: um talismã arrancado do nicho e arrastado pelo ar (sopro subindo). */
  playRitualPull() {
    this.noise({ freq: 700, filter: 'lowpass', q: 0.7, peak: 0.2, dur: 0.32, attack: 0.22 });
    this.tone({ type: 'sine', freq: 196, freqEnd: 392, peak: 0.05, dur: 0.38, attack: 0.18 });
  }

  /** O ritual girando: um zumbido grave que sobe junto com o giro, e um coro fino por cima. */
  playRitualSpin(seconds = 2) {
    this.tone({ type: 'sawtooth', freq: 55, freqEnd: 110, peak: 0.08, dur: seconds * 0.25, attack: seconds * 0.75 });
    this.tone({ type: 'sine', freq: 311, freqEnd: 622, peak: 0.045, dur: seconds * 0.2, attack: seconds * 0.8, partials: [[1, 1], [1.5, 0.4]] });
    this.noise({ freq: 520, filter: 'bandpass', q: 0.7, peak: 0.12, dur: seconds * 0.2, attack: seconds * 0.8 });
  }

  /** O talismã voltando ao nicho: um toque seco de madeira. */
  playRitualLand() {
    this.tone({ type: 'triangle', freq: 170, freqEnd: 84, peak: 0.3, dur: 0.1 });
    this.noise({ freq: 2400, filter: 'bandpass', q: 3, peak: 0.1, dur: 0.03 });
  }

  /** 2: no escuro total, dois pares de batidas de coração graves. */
  playHeartbeat() {
    [0, 0.2, 0.78, 0.98].forEach((delay, i) => this.tone({ type: 'triangle', freq: i % 2 ? 64 : 74, freqEnd: 38, peak: i % 2 ? 0.5 : 0.62, dur: 0.16, delay }));
  }

  /**
   * Versão 4.0, a queda do Dono (DonoOutro.jsx). O vidro do frasco rangendo (um estalo fino e um
   * gemido agudo de vidro esticado).
   */
  playGlassCreak(step = 0) {
    this.noise({ freq: 6200 - step * 400, filter: 'highpass', q: 1.4, peak: 0.12, dur: 0.03 });
    this.tone({ type: 'sine', freq: 2350 + step * 180, freqEnd: 2200 + step * 160, peak: 0.025, dur: 0.22, attack: 0.02 });
  }

  /** O frasco estourando: o estilhaço (ruído agudo), o corpo do vidro e os cacos tilintando no chão. */
  playGlassShatter(i = 0) {
    const pitch = 1 + (i % 3) * 0.08;
    this.noise({ freq: 5200 * pitch, filter: 'highpass', q: 0.8, peak: 0.34, dur: 0.07, attack: 0.001 });
    this.noise({ freq: 2600 * pitch, filter: 'bandpass', q: 1.6, peak: 0.22, dur: 0.16, attack: 0.002, delay: 0.01 });
    this.tone({ type: 'triangle', freq: 1760 * pitch, freqEnd: 1320 * pitch, peak: 0.07, dur: 0.12, delay: 0.005 });
    [0.09, 0.15, 0.24, 0.33].forEach((delay, k) => this.tone({ type: 'sine', freq: (3100 + k * 410) * pitch, peak: 0.03, dur: 0.07, delay }));
  }

  /** A alma saindo do frasco: o sopro subindo, mais suave que o do Fantasma, com um coro fino. */
  playSoulRelease(i = 0) {
    const f = [523, 587, 659, 698, 784, 880][i % 6];
    this.tone({ type: 'sine', freq: f, freqEnd: f * 1.5, peak: 0.05, dur: 0.6, attack: 0.12 });
    this.noise({ freq: 1400, filter: 'bandpass', q: 3, peak: 0.07, dur: 0.5, attack: 0.15 });
  }

  /** O chão abrindo debaixo dele: o ronco de pedra rachando e o fogo de baixo respirando. */
  playAbyssOpen() {
    this.duck();
    this.noise({ freq: 220, filter: 'lowpass', q: 0.9, peak: 0.5, dur: 1.4, attack: 0.25 });
    this.noise({ freq: 900, filter: 'bandpass', q: 0.7, peak: 0.16, dur: 0.9, attack: 0.05, delay: 0.1 });
    this.tone({ type: 'sawtooth', freq: 41, freqEnd: 33, peak: 0.22, dur: 2, attack: 0.3 });
  }

  /** O Dono arrastado para baixo: o grito dele descendo (serra com vibrato) e a fumaça. */
  playDonoFall() {
    this.duck();
    [0, 0.07, 0.14].forEach((delay, k) => this.tone({ type: 'sawtooth', freq: 330 - k * 6, freqEnd: 55, peak: 0.09, dur: 2.1, attack: 0.05, delay }));
    this.tone({ type: 'square', freq: 165, freqEnd: 30, peak: 0.05, dur: 2.2, attack: 0.1 });
    this.noise({ freq: 500, filter: 'lowpass', q: 0.8, peak: 0.3, dur: 2.2, attack: 0.5 });
  }

  /** O buraco fechando: o baque surdo. */
  playAbyssShut() {
    this.tone({ type: 'sine', freq: 70, freqEnd: 28, peak: 0.7, dur: 0.9, attack: 0.005 });
    this.noise({ freq: 160, filter: 'lowpass', q: 0.8, peak: 0.55, dur: 0.6, attack: 0.004 });
    this.noise({ freq: 3000, filter: 'highpass', q: 0.7, peak: 0.12, dur: 0.05, delay: 0.01 });
  }

  /** O relógio parado na meia-noite voltando a andar: o tique de madeira e mola. */
  playClockTick(k = 0) {
    this.noise({ freq: k % 2 ? 3400 : 2900, filter: 'bandpass', q: 6, peak: 0.22, dur: 0.025 });
    this.tone({ type: 'square', freq: k % 2 ? 1180 : 980, peak: 0.03, dur: 0.03 });
  }

  /** As almas livres saindo pela janela: um arpejo de sino em maior, devagar. */
  playDawnChime() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((freq, i) => {
      this.tone({ type: 'sine', freq, peak: 0.06, dur: 1.4, attack: 0.01, delay: i * 0.22 });
      this.tone({ type: 'sine', freq: freq * 2.76, peak: 0.012, dur: 0.6, attack: 0.01, delay: i * 0.22 });
    });
    this.tone({ type: 'triangle', freq: 130.8, peak: 0.08, dur: 2.6, attack: 0.6 });
  }

  /** 3: as runas do círculo acendendo uma a uma: um "tim" frio descendo, meio-tom contra meio-tom. */
  playRuneIgnite(count = 8, gap = 0.13) {
    const notes = [659, 622, 698, 587, 554, 523, 494, 466];
    for (let i = 0; i < count; i += 1) {
      this.tone({ type: 'triangle', freq: notes[i % notes.length], freqEnd: notes[i % notes.length] * 0.985, peak: 0.07, dur: 0.2, attack: 0.008, delay: i * gap });
    }
  }

  /** 4: os olhos dourados abrindo no breu: um ronco grave e um brilho dissonante por cima. */
  playDonoEyes() {
    this.duck();
    this.tone({ type: 'sawtooth', freq: 55, freqEnd: 49, peak: 0.16, dur: 1.5, attack: 0.35 });
    this.tone({ type: 'sine', freq: 1244.5, peak: 0.035, dur: 1.2, attack: 0.45, delay: 0.1 });
    this.tone({ type: 'sine', freq: 1318.5, peak: 0.03, dur: 1.1, attack: 0.5, delay: 0.16 });
  }

  /**
   * Entrada do Seu Arlindo (Patch 0.9.0): a navalha cortando o ar ("fsshh" subindo), o fio
   * cantando no metal e o zumbido do neon acendendo logo depois.
   */
  playRazorSlash() {
    this.duck();
    this.noise({ freq: 2400, filter: 'highpass', q: 0.7, peak: 0.3, dur: 0.16, attack: 0.05 });
    this.noise({ freq: 6800, filter: 'bandpass', q: 2, peak: 0.22, dur: 0.06, delay: 0.17 });
    this.tone({ type: 'triangle', freq: 2637, peak: 0.08, dur: 0.5, delay: 0.18, partials: [[1, 1], [1.5, 0.35]] });
    this.tone({ type: 'sawtooth', freq: 120, freqEnd: 118, peak: 0.05, dur: 0.5, attack: 0.02, delay: 0.32 });
    [0.34, 0.5].forEach((delay) => this.noise({ freq: 5200, filter: 'highpass', q: 0.8, peak: 0.16, dur: 0.03, delay }));
  }

  /**
   * Entrada do Beto Cigano: a chapa de ferro despencando (assobio do ar) e batendo no chão:
   * baque grave, a bigorna e as faíscas chiando.
   */
  playIronSlam() {
    this.tone({ type: 'sine', freq: 900, freqEnd: 300, peak: 0.05, dur: 0.3, attack: 0.05 });
    this.later(0.34, () => {
      this.duck();
      this.tone({ type: 'sine', freq: 70, freqEnd: 34, peak: 0.85, dur: 0.38 });
      this.noise({ freq: 600, filter: 'lowpass', q: 0.8, peak: 0.5, dur: 0.22 });
      this.playAnvil();
      [0.05, 0.11, 0.16, 0.24].forEach((delay, i) => this.noise({ freq: 4200 + i * 500, filter: 'bandpass', q: 3, peak: 0.12, dur: 0.02, delay }));
    });
  }

  /**
   * Entrada do Comendador: a cortina de veludo abrindo (sopro de pano), a fanfarra grave de
   * metais e as moedas tilintando ao cair.
   */
  playGrandEntrance() {
    this.duck();
    this.noise({ freq: 900, filter: 'lowpass', q: 0.6, peak: 0.18, dur: 0.6, attack: 0.15 });
    this.brassChord([43, 50, 55, 59], { delay: 0.3, dur: 0.18, peak: 0.12 });
    this.brassChord([48, 55, 60, 64], { delay: 0.52, dur: 0.9, peak: 0.14 });
    [0.75, 0.86, 0.94, 1.08, 1.17, 1.3, 1.42].forEach((delay, i) => this.tone({ type: 'triangle', freq: [2093, 2637, 2349, 3136, 2794, 2637, 3520][i], peak: 0.05, dur: 0.18, delay }));
  }

  /**
   * Versão 1.4, entrada do Genésio da Rifa: as bolinhas chacoalhando no globo (cada vez mais
   * devagar) e o "plim-plim" do número sorteado.
   */
  playRaffleSpin() {
    this.duck();
    const clicks = [0, 0.06, 0.12, 0.19, 0.27, 0.36, 0.46, 0.58, 0.72, 0.88];
    clicks.forEach((delay, i) => this.noise({ freq: 2600 + (i % 3) * 500, filter: 'bandpass', q: 4, peak: 0.16, dur: 0.025, delay }));
    this.tone({ type: 'triangle', freq: 1568, peak: 0.08, dur: 0.22, delay: 1.0 });
    this.tone({ type: 'triangle', freq: 2093, peak: 0.08, dur: 0.4, delay: 1.12, partials: [[1, 1], [2, 0.25]] });
  }

  /** Entrada da Dama Soró: o sopro dos leques de plumas e um glissando de harpa subindo. */
  playSilkFan() {
    this.duck();
    this.noise({ freq: 1400, filter: 'lowpass', q: 0.5, peak: 0.16, dur: 0.5, attack: 0.12 });
    [523, 659, 784, 988, 1175, 1319, 1568].forEach((freq, i) => this.tone({ type: 'triangle', freq, peak: 0.06, dur: 0.5, attack: 0.006, delay: 0.3 + i * 0.06 }));
  }

  /** Entrada do Sargento Brandão: dois apitos secos e a sirene de duas notas. */
  playPatrolWhistle() {
    this.duck();
    [0, 0.22].forEach((delay, i) => this.tone({ type: 'square', freq: 2700 - i * 120, freqEnd: 2650 - i * 120, peak: 0.05, dur: i ? 0.32 : 0.14, delay }));
    [0.7, 0.98, 1.26].forEach((delay, i) => this.tone({ type: 'sawtooth', freq: i % 2 ? 740 : 988, peak: 0.05, dur: 0.26, attack: 0.02, delay }));
  }

  /** Entrada da Dona Odete: tic-tac do relógio da dívida, o baque do carimbo e a caixa registradora. */
  playDebtStamp(stampAt = 1.15) {
    this.duck();
    [0, 0.25, 0.5, 0.75].forEach((delay, i) => this.noise({ freq: i % 2 ? 2200 : 3000, filter: 'bandpass', q: 6, peak: 0.18, dur: 0.02, delay }));
    this.later(stampAt, () => {
      this.tone({ type: 'sine', freq: 90, freqEnd: 40, peak: 0.6, dur: 0.22 });
      this.noise({ freq: 700, filter: 'lowpass', q: 0.8, peak: 0.32, dur: 0.12 });
    });
    this.tone({ type: 'triangle', freq: 2637, peak: 0.06, dur: 0.5, delay: stampAt + 0.3, partials: [[1, 1], [2.4, 0.3]] });
  }

  /**
   * Versão 2.44: o chefe acendendo na entrada (BossIntro): o ar subindo por 0,26 s, o estrondo
   * grave com o estalo do clarão e um rastro metálico por cima.
   */
  playBossReveal() {
    this.noise({ freq: 900, filter: 'bandpass', q: 0.8, peak: 0.2, dur: 0.02, attack: 0.24 });
    this.later(0.26, () => {
      this.duck();
      this.tone({ type: 'sine', freq: 62, freqEnd: 30, peak: 0.75, dur: 0.9, attack: 0.005 });
      this.noise({ freq: 380, filter: 'lowpass', q: 0.7, peak: 0.42, dur: 0.45 });
      this.noise({ freq: 4200, filter: 'highpass', q: 0.7, peak: 0.22, dur: 0.07 });
      this.tone({ type: 'triangle', freq: 1046, freqEnd: 988, peak: 0.05, dur: 0.9, attack: 0.01, delay: 0.02, partials: [[1, 1], [2.76, 0.4]] });
    });
  }

  /**
   * Versão 2.6: o carimbo VENCIDO batendo na foto do rival: o ar cortando, a pancada seca do
   * cabo de madeira na mesa e o papel estalando embaixo.
   */
  playStampSlam() {
    this.duck();
    this.noise({ freq: 1800, filter: 'highpass', q: 0.7, peak: 0.16, dur: 0.07, attack: 0.04 });
    this.tone({ type: 'sine', freq: 120, freqEnd: 42, peak: 0.7, dur: 0.24, delay: 0.08 });
    this.noise({ freq: 650, filter: 'lowpass', q: 0.9, peak: 0.36, dur: 0.1, delay: 0.08 });
    this.tone({ type: 'triangle', freq: 196, freqEnd: 150, peak: 0.16, dur: 0.08, delay: 0.085 });
    this.noise({ freq: 3600, filter: 'bandpass', q: 3, peak: 0.08, dur: 0.05, delay: 0.14 });
  }

  /** Versão 2.6: o dorme embaralhando entre as rodadas: as pedras de osso batendo umas nas outras. */
  playShuffle() {
    [0, 0.045, 0.1, 0.14, 0.2, 0.235, 0.29, 0.33].forEach((delay, i) => {
      this.noise({ freq: i % 2 ? 2400 : 3100, filter: 'bandpass', q: 5, peak: 0.12 + (i % 3) * 0.02, dur: 0.025, delay });
    });
    this.tone({ type: 'triangle', freq: 330, freqEnd: 260, peak: 0.05, dur: 0.06, delay: 0.34 });
  }

  /**
   * Versão 2.7: o tento na roda por tentos: a tampinha amassada cai na mesa (o tlec seco de
   * lata, quicando duas vezes) e um tim curto. `mine`: o tim sobe quando o tento é seu.
   */
  playTento(mine = false) {
    [0, 0.07, 0.115].forEach((delay, i) => {
      this.noise({ freq: 5200 - i * 600, filter: 'bandpass', q: 6, peak: 0.16 - i * 0.04, dur: 0.02, delay });
    });
    this.tone({ type: 'square', freq: 1480, freqEnd: 1320, peak: 0.035, dur: 0.05, delay: 0.01 });
    this.later(0.14, () => this.playCoinTing(mine ? 7 : 2));
  }

  /** Versão 2.6: cada linha do placar da mesa vencida (o tim sobe meio tom a cada linha) e o giz riscando. */
  playTallyLine(step = 0) {
    this.noise({ freq: 4200, filter: 'bandpass', q: 1.4, peak: 0.05, dur: 0.05 });
    this.playCoinTing(4 + step * 2);
  }

  /** Entrada do Valtinho Renegado: a porta de aço descendo (chacoalho), o estrondo no chão e subindo de novo. */
  playShutterSlam() {
    for (let i = 0; i < 8; i += 1) this.noise({ freq: 1800 - i * 120, filter: 'bandpass', q: 2, peak: 0.12, dur: 0.035, delay: i * 0.045 });
    this.later(0.39, () => {
      this.duck();
      this.tone({ type: 'sine', freq: 75, freqEnd: 36, peak: 0.75, dur: 0.34 });
      this.noise({ freq: 1200, filter: 'bandpass', q: 0.7, peak: 0.36, dur: 0.18 });
    });
    for (let i = 0; i < 10; i += 1) this.noise({ freq: 1000 + i * 110, filter: 'bandpass', q: 2, peak: 0.08, dur: 0.03, delay: 0.95 + i * 0.05 });
  }

  /**
   * Maleta abrindo no Balcão (Patch 0.8.2): os dois fechos estalando, a dobradiça rangendo, a
   * tampa assentando no veludo e um brilho curto (o que tem dentro).
   */
  playCaseOpen() {
    [0, 0.07].forEach((delay, i) => {
      this.noise({ freq: 3400 - i * 300, filter: 'highpass', q: 0.9, peak: 0.26, dur: 0.022, delay });
      this.tone({ type: 'square', freq: 980 - i * 120, freqEnd: 520, peak: 0.045, dur: 0.035, delay });
    });
    this.tone({ type: 'sawtooth', freq: 230, freqEnd: 150, peak: 0.035, dur: 0.22, attack: 0.03, delay: 0.14 });
    this.noise({ freq: 520, filter: 'lowpass', q: 0.7, peak: 0.2, dur: 0.12, attack: 0.02, delay: 0.3 });
    this.tone({ type: 'triangle', freq: 1568, peak: 0.07, dur: 0.3, delay: 0.32 });
    this.tone({ type: 'triangle', freq: 2349, peak: 0.05, dur: 0.36, delay: 0.38 });
  }

  /** A maleta que estava aberta fecha quando você abre outra: baque abafado da tampa. */
  playCaseClose() {
    this.tone({ type: 'triangle', freq: 150, freqEnd: 72, peak: 0.24, dur: 0.08, delay: 0.05 });
    this.noise({ freq: 900, q: 1, peak: 0.12, dur: 0.04, delay: 0.05 });
  }

  /** Dano de coração: dois baques de batimento e um estalo rachando (a música abaixa). */
  playHeartHit() {
    this.duck();
    this.tone({ type: 'triangle', freq: 78, freqEnd: 42, peak: 0.8, dur: 0.16 });
    this.tone({ type: 'triangle', freq: 70, freqEnd: 38, peak: 0.65, dur: 0.2, delay: 0.19 });
    this.noise({ freq: 1600, filter: 'highpass', peak: 0.45, dur: 0.12, delay: 0.3 });
  }

  /** Acorde de metais quentes (dente-de-serra filtrada), uma voz por acorde. */
  brassChord(notes, { delay = 0, dur = 0.2, peak = 0.12 }) {
    if (this.isMuted || !this.ready()) return;
    this.later(delay, (d) => {
      const at = this.ctx.currentTime + 0.005 + d;
      this.spawn({
        at,
        end: at + dur + 0.08,
        bus: this.sfxBus,
        priority: PRIORITY.sfx,
        build: (env) => {
          const g = env.gain;
          g.setValueAtTime(SILENT, at);
          g.exponentialRampToValueAtTime(Math.max(2 * SILENT, this.sfxVolume * peak), at + 0.02);
          g.setValueAtTime(Math.max(2 * SILENT, this.sfxVolume * peak * 0.85), at + Math.max(0.03, dur * 0.6));
          g.exponentialRampToValueAtTime(SILENT, at + dur);
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(900, at);
          lp.frequency.exponentialRampToValueAtTime(2600, at + 0.06); // o "blat" do metal abrindo
          lp.Q.value = 0.9;
          lp.connect(env);
          const sources = notes.map((n) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = midi(n);
            osc.connect(lp);
            return osc;
          });
          return { sources, nodes: [lp] };
        },
      });
    });
  }

  /** Vitória da rodada: "tã-dã" maior curto por cima da trilha. */
  playRoundWin() {
    this.duck();
    this.brassChord([60, 64, 67], { dur: 0.12, peak: 0.1 });
    this.brassChord([64, 67, 72], { delay: 0.14, dur: 0.42, peak: 0.12 });
  }

  playRoundLose() {
    [392, 311.13, 261.63].forEach((freq, i) => this.tone({ type: 'triangle', freq, peak: 0.18, dur: 0.35, delay: i * 0.12 }));
  }

  /**
   * Vitória da partida: a trilha sai em fade, a fanfarra maior toca limpa
   * (tã-tã-tãããã + prato) e a próxima faixa (a da Loja) só entra depois.
   */
  playVictory() {
    if (this.isMuted || !this.ready()) return;
    const t = this.ctx.currentTime;
    this.musicHoldUntil = t + FANFARE_HOLD;
    if (this.musicBus) this.rampMusic(0, 0.25);
    // o sequenciador continua no relógio, mas sem som até a fanfarra acabar
    if (this.seq) this.seq.next = Math.max(this.seq.next, this.musicHoldUntil);
    this.brassChord([55, 60, 64], { delay: 0.18, dur: 0.12, peak: 0.11 });
    this.brassChord([55, 60, 64], { delay: 0.34, dur: 0.12, peak: 0.11 });
    this.brassChord([60, 64, 67, 72], { delay: 0.52, dur: 1.4, peak: 0.14 });
    this.noise({ freq: 6500, filter: 'highpass', q: 0.6, peak: 0.14, dur: 1.1, attack: 0.02, delay: 0.52 });
    this.later(FANFARE_HOLD, () => {
      if (this.isPlayingMusic) this.rampMusic(this.musicLevel(), 0.6);
    });
  }

  /** Derrota: descida lenta e um baque. */
  playDefeat() {
    [440, 415.3, 392, 349.23, 293.66].forEach((freq, i) => this.tone({ type: 'sawtooth', freq, peak: 0.08, dur: 0.4, delay: i * 0.18 }));
    this.tone({ freq: 62, freqEnd: 34, peak: 0.7, dur: 0.6, delay: 0.95 });
  }
}

export const sound = new SoundEngine();

/**
 * Versão 1.1: a trilha escuta o canal dos efeitos (juiceBus): a sequência de múltiplos de 5 em
 * 4x ou mais aperta a trilha; apagou ou a rodada começou/acabou, ela volta. Devolve o desligar.
 */
export function bindJuice(engine, bus = juice) {
  const offs = [
    bus.on('streak', ({ n } = {}) => engine.setRush('streak', (Number(n) || 0) >= RUSH_STREAK)),
    bus.on('round', () => engine.setRush('streak', false)),
  ];
  return () => offs.forEach((off) => off());
}

bindJuice(sound);
