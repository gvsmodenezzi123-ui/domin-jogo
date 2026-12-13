import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_SPEEDS, GAME_SPEED_KEY, cycleGameSpeed, getGameSpeed, onGameSpeed, scaleMs, setGameSpeed } from '../gameSpeed.js';
import { nextSpeed, scaleFlight, speedLabel } from '../speedTiming.js';
import { FLIGHT_PLAYER, FLIGHT_RIVAL, landTime } from '../../components/tileFlight.js';
import { scheduleTioZeTurn } from '../../ai/tioZeAI.js';
import { isSyncedKey } from '../../cloud/cloudSync.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (file) => readFileSync(join(root, file), 'utf8');

afterEach(() => {
  setGameSpeed(1);
  vi.useRealTimers();
});

describe('Versão 1.1: a velocidade da partida (1x, 1.5x, 2x)', () => {
  it('começa em 1x, gira 1x → 1.5x → 2x → 1x e ignora valor fora da lista', () => {
    expect(GAME_SPEEDS).toEqual([1, 1.5, 2]);
    expect(getGameSpeed()).toBe(1);
    expect(cycleGameSpeed()).toBe(1.5);
    expect(cycleGameSpeed()).toBe(2);
    expect(cycleGameSpeed()).toBe(1);
    expect(setGameSpeed(3)).toBe(1);
    expect(setGameSpeed('2')).toBe(1);
    expect(getGameSpeed()).toBe(1);
  });

  it('scaleMs divide a espera pela velocidade (inteiro, nunca negativo)', () => {
    expect(scaleMs(900)).toBe(900);
    setGameSpeed(1.5);
    expect(scaleMs(900)).toBe(600);
    expect(scaleMs(1000)).toBe(667);
    setGameSpeed(2);
    expect(scaleMs(900)).toBe(450);
    expect(scaleMs(0)).toBe(0);
    expect(scaleMs(-50)).toBe(0);
  });

  it('avisa quem escuta e para de avisar depois do off', () => {
    const seen = [];
    const off = onGameSpeed((v) => seen.push(v));
    setGameSpeed(2);
    setGameSpeed(2);
    off();
    setGameSpeed(1);
    expect(seen).toEqual([2]);
  });

  it('o rótulo do botão e a próxima marcha', () => {
    expect(speedLabel(1)).toBe('1x');
    expect(speedLabel(1.5)).toBe('1.5x');
    expect(speedLabel(2)).toBe('2x');
    expect(speedLabel(7)).toBe('1x');
    expect(nextSpeed(1)).toBe(1.5);
    expect(nextSpeed(1.5)).toBe(2);
    expect(nextSpeed(2)).toBe(1);
    setGameSpeed(2);
    expect(speedLabel()).toBe('2x');
  });

  it('o voo da pedra: em 1x igual ao de antes; em 2x pousa na metade do tempo', () => {
    expect(scaleFlight(FLIGHT_RIVAL)).toEqual({ ...FLIGHT_RIVAL });
    expect(landTime(scaleFlight(FLIGHT_PLAYER))).toBe(landTime(FLIGHT_PLAYER));
    setGameSpeed(2);
    const fast = scaleFlight(FLIGHT_RIVAL);
    expect(Object.keys(fast)).toEqual(Object.keys(FLIGHT_RIVAL));
    expect(fast.glide).toBe(Math.round(FLIGHT_RIVAL.glide / 2));
    expect(Math.abs(landTime(fast) - landTime(FLIGHT_RIVAL) / 2)).toBeLessThanOrEqual(2);
    // a constante original não muda
    expect(FLIGHT_RIVAL.glide).toBe(410);
    expect(scaleFlight({ a: 100 }, (ms) => ms * 3)).toEqual({ a: 300 });
  });

  it('o "pensando" do rival da campanha segue a velocidade (a ação é a mesma)', () => {
    vi.useFakeTimers();
    setGameSpeed(2);
    const dispatch = vi.fn();
    scheduleTioZeTurn(dispatch, 1000);
    vi.advanceTimersByTime(499);
    expect(dispatch.mock.calls.length).toBe(0);
    vi.advanceTimersByTime(1);
    expect(dispatch.mock.calls).toEqual([[{ type: 'TIO_ZE_ACT' }]]);
    // e cancela
    setGameSpeed(1);
    const again = vi.fn();
    const cancel = scheduleTioZeTurn(again, 800);
    vi.advanceTimersByTime(799);
    cancel();
    vi.advanceTimersByTime(100);
    expect(again.mock.calls.length).toBe(0);
  });

  it('a preferência é do aparelho: não vai para a nuvem', () => {
    expect(GAME_SPEED_KEY).toBe('buxaria:speed');
    expect(isSyncedKey(GAME_SPEED_KEY)).toBe(false);
  });
});

describe('Versão 1.1: a velocidade nunca mexe no online', () => {
  const SPEED_IMPORT = /gameSpeed|speedTiming|scaleMs|scaleFlight|useGameSpeed/;

  it('rede, protocolo, relógio do duelo e o anfitrião da roda não usam a velocidade', () => {
    const net = [
      ...readdirSync(join(root, 'src/pvp'))
        .filter((f) => f.endsWith('.js'))
        .map((f) => `src/pvp/${f}`),
      'src/table/tableSession.js',
      'src/table/tableProtocol.js',
      'src/table/tableEngine.js',
      'src/table/tableRoaming.js',
      'src/table/TableOnline.jsx',
      'src/pvp/PvpApp.jsx',
    ];
    expect(net).toContain('src/pvp/session.js');
    expect(net).toContain('src/pvp/transport.js');
    expect(net).toContain('src/pvp/useNow.js');
    expect(net).toContain('src/pvp/duelHost.js');
    for (const f of net) expect(SPEED_IMPORT.test(read(f)), f).toBe(false);
  });

  it('no duelo e na roda só a animação usa scaleMs (nunca o relógio, o prazo ou o envio)', () => {
    for (const f of ['src/pvp/PvpDuel.jsx', 'src/table/TableScreen.jsx']) {
      const lines = read(f)
        .split('\n')
        .filter((l) => /scaleMs\(|scaleFlight\(/.test(l));
      expect(lines.length, f).toBeGreaterThan(0);
      for (const l of lines) {
        expect(/clock|deadline|secondsLeft|turnMs|totalMs|FORCED_PASS|FINALE|onIntent|send\(|link|ping/i.test(l), `${f}: ${l.trim()}`).toBe(false);
        expect(/FLIGHT|SPOTLIGHT_MS|LANDED_MS/.test(l), `${f}: ${l.trim()}`).toBe(true);
      }
    }
  });

  it('o treino com bots acelera o bot, mas não o seu relógio da vez', () => {
    const src = read('src/table/useLocalTable.js');
    const scaled = src.split('\n').filter((l) => l.includes('scaleMs('));
    expect(scaled.length).toBe(1);
    expect(scaled[0]).toContain('send(action), scaleMs(wait)');
    expect(src).toContain('Math.max(0, state.turnDeadline - Date.now())');
  });

  it('a varrida do dorme só acelera quando quem chama pede (o online não pede)', () => {
    for (const f of ['src/pvp/PvpDuel.jsx', 'src/table/TableScreen.jsx']) {
      const src = read(f);
      expect(/sweepToDorme\([^)]*scale/.test(src), f).toBe(false);
      expect(/dealRivalsFromDorme\([^)]*scale/.test(src), f).toBe(false);
    }
    expect(read('src/App.jsx')).toContain('scale: scaleMs');
  });
});
