import { describe, expect, it } from 'vitest';
import { FULL_SET, createEmptyBoard, makeTile, placeTile } from '../dominoLogic.js';
import { createInitialState, gameReducer } from '../gameReducer.js';
import { setGameSpeed } from '../gameSpeed.js';
import { CHAIN_PROC_DELAY, CHAIN_STEP_MS, chainBySeq, procValue, relicChainOf } from '../relicChain.js';
import { chainFreq, playChainLink } from '../sfx/cadeia.js';

const t = (a, b) => makeTile(a, b);

/** Partida em andamento com mãos, mesa e talismãs escolhidos (o mesmo molde de relics.test.js). */
function scenario({ player, tioZe, board, relics, coins }) {
  const s = gameReducer(createInitialState(), { type: 'START_DUEL', deck: FULL_SET.slice(), relics });
  return { ...s, hands: { player, tioZe }, board, boneyard: [], turn: 'player', openingTileId: null, coins: { ...s.coins, ...coins }, relics: { player: relics, tioZe: [] } };
}

const proc = (seq, id, text, owner = 'player') => ({ type: 'proc', source: 'relic', id, text, owner, tone: owner === 'player' ? 'player' : 'enemy', seq });

describe('Versão 1.1 · cadeia: o número de cada talismã', () => {
  it('tira o valor real do aviso', () => {
    expect(procValue('CINZEIRO +$2')).toBe('+$2');
    expect(procValue('PALITO DELE: +$2')).toBe('+$2');
    expect(procValue('ANEL: RIVAL −$3')).toBe('−$3');
    expect(procValue('DEDAL: −1♥ NO RIVAL')).toBe('−1♥');
    expect(procValue('MÃO GRANDE: DANO 2→4')).toBe('x2');
    expect(procValue('PACTO: DANO 4→6')).toBe('+2');
    expect(procValue('DADO VICIADO: +2 PEDRAS DE 6')).toBe('+2');
    expect(procValue('CANETA: DEU 10! +$4 DO RIVAL')).toBe('+$4');
    expect(procValue('PÉ DE COELHO: +1 REEMBARALHAR (2)')).toBe('+1');
    expect(procValue('FALSA PARTIDA: VIVO COM 1♥, RIVAL COMPRA 2')).toBeNull();
    expect(procValue('PANO MOLHADO: PONTA TRAVADA')).toBeNull();
  });
});

describe('Versão 1.1 · cadeia: os elos', () => {
  it('1 talismã só não vira cadeia (fica como sempre)', () => {
    expect(relicChainOf([{ type: 'tilePlaced', by: 'player', seq: 1 }, proc(2, 'cinzeiro', 'CINZEIRO +$2')])).toBeNull();
    // disparo de pedra aprimorada, regra da mesa e rival não contam como talismã
    expect(
      relicChainOf([proc(1, 'cinzeiro', 'CINZEIRO +$2'), { type: 'proc', source: 'tile', id: 'ouro', text: 'OURO +$4', seq: 2 }, { type: 'proc', source: 'table', id: 'x', text: 'REGRA', seq: 3 }]),
    ).toBeNull();
  });

  it('2+ talismãs: um a cada 130 ms (na velocidade da partida), depois do voo da pedra', () => {
    setGameSpeed(1);
    const events = [{ type: 'tilePlaced', by: 'player', seq: 1 }, proc(2, 'palitoDente', 'PALITO: +$2'), { type: 'coins', seq: 3 }, proc(4, 'anel', 'ANEL: RIVAL −$3'), proc(5, 'canetaLoterica', 'CANETA: DEU 10! +$4 DO RIVAL')];
    const links = relicChainOf(events, { flightMs: (by) => (by === 'player' ? 400 : 600) });
    expect(links.map((l) => l.id)).toEqual(['palitoDente', 'anel', 'canetaLoterica']);
    expect(links.map((l) => l.value)).toEqual(['+$2', '−$3', '+$4']);
    expect(links.map((l) => l.delay)).toEqual([0, CHAIN_STEP_MS, 2 * CHAIN_STEP_MS]);
    expect(links.map((l) => l.at)).toEqual([0, 1, 2].map((i) => 400 + CHAIN_PROC_DELAY + i * CHAIN_STEP_MS));
    expect(chainBySeq(links).get(4).index).toBe(1);
    expect(chainBySeq(null).size).toBe(0);
  });

  it('a velocidade 2x encurta o passo', () => {
    setGameSpeed(2);
    const links = relicChainOf([proc(1, 'a', '+$1'), proc(2, 'b', '+$1')]);
    expect(links[1].delay).toBe(65);
    setGameSpeed(1);
  });

  it('o dono de cada elo vem do disparo (os do rival também encadeiam)', () => {
    const links = relicChainOf([proc(1, 'cinzeiro', 'CINZEIRO DELE +$2', 'tioZe'), proc(2, 'dedal', 'DEDAL DELE: −1♥ EM VOCÊ', 'tioZe')]);
    expect(links.map((l) => l.owner)).toEqual(['tioZe', 'tioZe']);
    expect(links[0].tone).toBe('enemy');
  });
});

describe('Versão 1.1 · cadeia: no motor de verdade', () => {
  it('uma jogada com Palito, Anel e Caneta vira cadeia de 3, sem mexer no resultado', () => {
    // pontas 5 e 2; a [2|5] na direita deixa 5 e 5 (soma 10, pontas iguais, pedra ímpar)
    let board = placeTile(createEmptyBoard(), t(5, 5), 'root');
    board = placeTile(board, t(5, 2), 'right');
    const relics = ['palitoDente', 'anel', 'canetaLoterica'];
    const base = scenario({ player: [t(2, 5), t(6, 6)], tioZe: [t(0, 1), t(3, 4), t(1, 3)], board, relics, coins: { player: 0, tioZe: 20 } });
    const after = gameReducer(base, { type: 'PLAY', actor: 'player', tileId: t(2, 5).id, side: 'right' });
    const fresh = after.events.filter((e) => e.seq > base.seq);
    const links = relicChainOf(fresh);
    expect(links.map((l) => l.id)).toEqual(['palitoDente', 'anel', 'canetaLoterica']);
    expect(links.map((l) => l.value)).toEqual(['+$2', '−$3', '+$4']);
    // ler a cadeia não muda nada: o mesmo estado sai de novo da mesma jogada
    const again = gameReducer(base, { type: 'PLAY', actor: 'player', tileId: t(2, 5).id, side: 'right' });
    expect(again).toEqual(after);
    const five = fresh.find((e) => e.type === 'bonus5').amount;
    expect(after.coins.player).toBe(base.coins.player + five + 2 + 4);
  });
});

describe('Versão 1.1 · cadeia: o som', () => {
  it('o tom sobe a cada elo e o do rival é mais grave', () => {
    const f = [0, 1, 2, 3, 4].map((i) => chainFreq(i));
    for (let i = 1; i < f.length; i += 1) expect(f[i]).toBeGreaterThan(f[i - 1]);
    expect(chainFreq(0, 'enemy')).toBeLessThan(chainFreq(0));
    expect(chainFreq(99)).toBe(chainFreq(10));
  });

  it('usa só sound.tone (mudo e volume do motor valem)', () => {
    const calls = [];
    playChainLink({ tone: (o) => calls.push(o) }, 2);
    expect(calls.length).toBe(2);
    expect(calls[0].freq).toBeCloseTo(chainFreq(2));
    playChainLink(null, 0);
  });
});
