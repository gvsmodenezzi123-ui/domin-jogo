import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOSS_WEIGHT, LIMITER, RUSH_STREAK, RUSH_TEMPO, SoundEngine, TRACKS, bindJuice, stepDuration } from '../audioSynth.js';
import { juice } from '../juiceBus.js';

// Versão 1.1: o limitador na saída, o aperto da trilha (última pedra, último coração, sequência
// 4x+) e o peso da mesa de chefe. Web Audio de mentira, com o compressor (o navegador tem).

class Param {
  constructor(value) {
    this.value = value;
    this.events = [];
  }
  setValueAtTime(v, t) {
    this.events.push(['set', v, t]);
  }
  linearRampToValueAtTime(v, t) {
    this.events.push(['lin', v, t]);
  }
  exponentialRampToValueAtTime(v, t) {
    if (!(v > 0)) throw new RangeError(`exponentialRamp até ${v}`);
    this.events.push(['exp', v, t]);
  }
  setTargetAtTime(v, t, c) {
    this.events.push(['target', v, t, c]);
  }
  cancelScheduledValues(t) {
    this.events.push(['cancel', t]);
  }
}

class Node {
  constructor(ctx, kind) {
    this.ctx = ctx;
    this.kind = kind;
    this.outputs = new Set();
    ctx.nodes.push(this);
  }
  connect(target) {
    this.outputs.add(target);
    return target;
  }
  disconnect() {
    this.outputs.clear();
  }
}

class Source extends Node {
  constructor(ctx, kind) {
    super(ctx, kind);
    this.frequency = new Param(440);
    this.detune = new Param(0);
  }
  start(t = this.ctx.currentTime) {
    this.startedAt = t;
    this.ctx.sources.push(this);
  }
  stop(t) {
    this.stopAt = t;
  }
}

class Ctx {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.sampleRate = 8000;
    this.nodes = [];
    this.sources = [];
    this.destination = new Node(this, 'destination');
  }
  resume() {
    return Promise.resolve();
  }
  createGain() {
    const n = new Node(this, 'gain');
    n.gain = new Param(1);
    return n;
  }
  createBiquadFilter() {
    const n = new Node(this, 'filter');
    n.frequency = new Param(350);
    n.Q = new Param(1);
    n.gain = new Param(0);
    return n;
  }
  createDynamicsCompressor() {
    const n = new Node(this, 'compressor');
    n.threshold = new Param(-24);
    n.knee = new Param(30);
    n.ratio = new Param(12);
    n.attack = new Param(0.003);
    n.release = new Param(0.25);
    return n;
  }
  createDelay() {
    const n = new Node(this, 'delay');
    n.delayTime = new Param(0);
    return n;
  }
  createWaveShaper() {
    return new Node(this, 'shaper');
  }
  createOscillator() {
    return new Source(this, 'osc');
  }
  createBufferSource() {
    return new Source(this, 'buffer');
  }
  createBuffer(channels, length, rate = this.sampleRate) {
    const data = new Float32Array(length);
    return { getChannelData: () => data, duration: length / rate };
  }
}

function makeEngine() {
  globalThis.window = { AudioContext: Ctx };
  const engine = new SoundEngine();
  engine.isMuted = false;
  engine.init();
  return engine;
}

/** Roda o sequenciador por `ms` (tique de 25 ms) e devolve as fontes que ele agendou. */
function run(engine, ms) {
  const from = engine.ctx.sources.length;
  for (let t = 0; t < ms; t += 25) {
    vi.advanceTimersByTime(25);
    engine.ctx.currentTime += 0.025;
  }
  return engine.ctx.sources.slice(from);
}

/** Todos os nós que um nó alcança seguindo as conexões. */
function reach(node, seen = new Set()) {
  for (const out of node.outputs) {
    if (seen.has(out)) continue;
    seen.add(out);
    reach(out, seen);
  }
  return seen;
}

afterEach(() => {
  vi.useRealTimers();
  delete globalThis.window;
});

describe('Versão 1.1: limitador na saída', () => {
  it('o master só sai pelo limitador, com parâmetros de limitador transparente', () => {
    const engine = makeEngine();
    const lim = engine.limiter;
    expect(lim.kind).toBe('compressor');
    expect([...engine.master.outputs]).toEqual([lim]);
    expect([...lim.outputs]).toEqual([engine.ceiling]);
    expect([...engine.ceiling.outputs]).toEqual([engine.ctx.destination]);
    expect(engine.ceiling.gain.value).toBe(LIMITER.ceiling);
    expect(LIMITER.ceiling).toBeGreaterThan(0.85); // no máximo ~-1,4 dB de folga
    expect(LIMITER.ceiling).toBeLessThan(1);
    expect(lim.threshold.value).toBe(LIMITER.threshold);
    expect(LIMITER.threshold).toBeGreaterThanOrEqual(-8);
    expect(LIMITER.threshold).toBeLessThanOrEqual(-3);
    expect(lim.knee.value).toBeLessThanOrEqual(6);
    expect(lim.ratio.value).toBeGreaterThanOrEqual(12);
    expect(lim.ratio.value).toBeLessThanOrEqual(20);
    expect(lim.attack.value).toBeCloseTo(0.003, 4);
    expect(lim.release.value).toBeCloseTo(0.15, 4);
  });

  it('trilha, efeitos, ambiente, dano e o peso do chefe: tudo chega ao limitador, e só ele toca a saída', () => {
    const engine = makeEngine();
    engine.syncAmbience(); // cria o ambBus
    for (const bus of [engine.musicBus, engine.sfxBus, engine.muffle, engine.bossLow, engine.bossHigh, engine.warmth, engine.ambBus, engine.master]) {
      expect(reach(bus).has(engine.limiter)).toBe(true);
    }
    // uma voz no mestre (o som do dano vai direto ao master) também passa pelo limitador
    const voice = engine.spawn({ at: 0, end: 0.2, bus: engine.master, priority: 2, build: () => ({ sources: [engine.ctx.createOscillator()] }) });
    expect(reach(voice.gate).has(engine.limiter)).toBe(true);
    // ninguém além do teto do limitador fala direto com a saída
    const direct = engine.ctx.nodes.filter((n) => n.outputs.has(engine.ctx.destination));
    expect(direct).toEqual([engine.ceiling]);
  });

  it('sem createDynamicsCompressor (navegador antigo) o master vai direto à saída', () => {
    class Old extends Ctx {}
    Old.prototype.createDynamicsCompressor = undefined;
    globalThis.window = { AudioContext: Old };
    const engine = new SoundEngine();
    engine.init();
    expect(engine.limiter).toBe(null);
    expect(engine.ceiling).toBe(null);
    expect(engine.master.outputs.has(engine.ctx.destination)).toBe(true);
  });
});

describe('Versão 1.1: a trilha aperta na última pedra, no último coração e na sequência 4x+', () => {
  it('o aperto acelera entre 8% e 12%', () => {
    expect(RUSH_TEMPO).toBeGreaterThanOrEqual(1.08);
    expect(RUSH_TEMPO).toBeLessThanOrEqual(1.12);
    const t = TRACKS.botecoJazz;
    const ratio = (stepDuration(t, 0) + stepDuration(t, 1)) / (stepDuration(t, 0, RUSH_TEMPO) + stepDuration(t, 1, RUSH_TEMPO));
    expect(ratio).toBeCloseTo(RUSH_TEMPO, 6);
  });

  it('o andamento desliza até o alvo (sem degrau) e volta do mesmo jeito', () => {
    vi.useFakeTimers();
    const engine = makeEngine();
    engine.playTrack('botecoJazz');
    run(engine, 500);
    expect(engine.seq.tempo).toBe(1);
    engine.setRush('danger', true);
    const seen = [];
    for (let i = 0; i < 160; i += 1) {
      run(engine, 25);
      seen.push(engine.seq.tempo);
    }
    // sobe aos poucos: nenhuma semicolcheia pula mais que 1,2% de andamento
    for (let i = 1; i < seen.length; i += 1) {
      expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
      expect(seen[i] - seen[i - 1]).toBeLessThan(0.012);
    }
    expect(seen.at(-1)).toBeCloseTo(RUSH_TEMPO, 2);
    engine.setRush('danger', false);
    run(engine, 6000);
    expect(engine.seq.tempo).toBe(1);
    engine.stopMusic();
  });

  it('no aperto entram o chimbal rápido e o bumbo nos quatro tempos; a polifonia segue em 6', () => {
    vi.useFakeTimers();
    const engine = makeEngine();
    engine.playTrack('botecoJazz');
    run(engine, 300);
    const calm = run(engine, 3000);
    engine.setRush('streak', true);
    run(engine, 2000); // o andamento chega
    const tight = run(engine, 3000);
    const count = (list, kind) => list.filter((s) => s.kind === kind).length;
    expect(count(tight, 'buffer')).toBeGreaterThan(count(calm, 'buffer') * 2); // chimbal
    expect(count(tight, 'osc')).toBeGreaterThan(count(calm, 'osc')); // bumbo extra (e mais notas por segundo)
    expect(engine.liveCost()).toBeLessThanOrEqual(6);
    engine.stopMusic();
  });

  it('a tensão dos corações segue em 8% e o aperto, mais forte, vale por cima dela', () => {
    const engine = makeEngine();
    expect(engine.tempoTarget()).toBe(1);
    engine.setTension(true);
    expect(engine.tempoTarget()).toBeCloseTo(1.08, 6);
    engine.setRush('danger', true);
    expect(engine.tempoTarget()).toBe(RUSH_TEMPO);
    engine.setRush('danger', false);
    expect(engine.tempoTarget()).toBeCloseTo(1.08, 6);
  });

  it('a sequência 4x+ do canal dos efeitos aperta; apagou ou a rodada acabou, solta', () => {
    juice.reset();
    const engine = new SoundEngine();
    const off = bindJuice(engine);
    juice.emit('streak', { n: RUSH_STREAK - 1, prev: 2 });
    expect(engine.rushing()).toBe(false);
    juice.emit('streak', { n: RUSH_STREAK, prev: RUSH_STREAK - 1 });
    expect(engine.rushing()).toBe(true);
    juice.emit('streak', { n: 0, prev: RUSH_STREAK });
    expect(engine.rushing()).toBe(false);
    juice.emit('streak', { n: 6, prev: 5 });
    juice.emit('round', { phase: 'end' });
    expect(engine.rushing()).toBe(false);
    // a sequência não desliga o aperto do perigo (cada motivo é seu)
    engine.setRush('danger', true);
    juice.emit('streak', { n: 0, prev: 0 });
    expect(engine.rushing()).toBe(true);
    off();
    juice.emit('streak', { n: 9 });
    expect(engine.rush.has('streak')).toBe(false);
    juice.reset();
  });

  it('no mudo o sequenciador não agenda nada, e ao desmutar volta no andamento do momento', () => {
    vi.useFakeTimers();
    const engine = makeEngine();
    engine.playTrack('botecoJazz');
    engine.setRush('danger', true);
    engine.toggleMute();
    expect(run(engine, 1000)).toHaveLength(0);
    engine.toggleMute();
    expect(engine.seq.tempo).toBe(RUSH_TEMPO);
    expect(run(engine, 600).length).toBeGreaterThan(0);
    engine.stopMusic();
  });

  it('com o iPhone travado (contexto interrompido) nada acumula', () => {
    vi.useFakeTimers();
    const engine = makeEngine();
    engine.playTrack('botecoJazz');
    engine.setRush('danger', true);
    engine.ctx.state = 'interrupted';
    expect(run(engine, 2000)).toHaveLength(0);
    engine.stopMusic();
  });
});

describe('Versão 1.1: o peso da mesa de chefe', () => {
  it('fora do chefe as prateleiras ficam em 0 dB (transparentes)', () => {
    const engine = makeEngine();
    expect(engine.bossLow.type).toBe('lowshelf');
    expect(engine.bossHigh.type).toBe('highshelf');
    expect(engine.bossLow.gain.value).toBe(0);
    expect(engine.bossHigh.gain.value).toBe(0);
  });

  it('no chefe o grave sobe e o agudo escurece, em rampa; ao sair volta a 0', () => {
    const engine = makeEngine();
    engine.setBoss(true);
    expect(engine.bossLow.gain.events.at(-1).slice(0, 2)).toEqual(['target', BOSS_WEIGHT.lowGain]);
    expect(engine.bossHigh.gain.events.at(-1).slice(0, 2)).toEqual(['target', BOSS_WEIGHT.highGain]);
    expect(BOSS_WEIGHT.lowGain).toBeGreaterThan(0);
    expect(BOSS_WEIGHT.lowGain).toBeLessThanOrEqual(6);
    expect(BOSS_WEIGHT.highGain).toBeLessThan(0);
    expect(BOSS_WEIGHT.highGain).toBeGreaterThanOrEqual(-4);
    engine.setBoss(false);
    expect(engine.bossLow.gain.events.at(-1).slice(0, 2)).toEqual(['target', 0]);
    expect(engine.bossHigh.gain.events.at(-1).slice(0, 2)).toEqual(['target', 0]);
  });

  it('o chefe marcado antes do primeiro toque (sem contexto ainda) já entra pesado', () => {
    globalThis.window = { AudioContext: Ctx };
    const engine = new SoundEngine();
    engine.setBoss(true);
    engine.init();
    expect(engine.bossLow.gain.value).toBe(BOSS_WEIGHT.lowGain);
    expect(engine.bossHigh.gain.value).toBe(BOSS_WEIGHT.highGain);
  });
});
