import { beforeEach, describe, expect, it } from 'vitest';
import { DEMON_TRACK } from '../../data/campaign.js';
import { RIVALS } from '../../data/rivals.js';
import { TRACKS } from '../audioSynth.js';
import { availableNodes, campaignOf } from '../campaignMap.js';
import { FULL_SET, createEmptyBoard, makeTile, placeTile } from '../dominoLogic.js';
import { createInitialState, gameReducer } from '../gameReducer.js';
import { loadEndlessBest, resetMeta, saveEndlessBest } from '../meta.js';
import { isValidSave, snapshotRun } from '../save.js';
import { writeRaw } from '../storage.js';

const t = (a, b) => makeTile(a, b);
const act = (s, type, extra = {}) => gameReducer(s, { type, ...extra });
const lastOf = (s, type) => [...s.events].reverse().find((e) => e.type === type);
const win = (s) => act(s, 'DEV', { op: 'winMatch' });
const deck = () => FULL_SET.slice();

/** Uma run nova, já na mesa do chefe final da Região 3. */
function atFinalBoss(mode = 'normal') {
  let s = act(createInitialState(), 'NEW_RUN', { seed: 4242, mode });
  const campaign = campaignOf(s);
  const boss = campaign.byId.get(campaign.regions[2].boss);
  s = act(s, 'DEV', { op: 'setRival', rivalId: boss.rivalId, deck: deck() });
  return s;
}

beforeEach(() => {
  resetMeta();
  writeRaw('buxaria_endless_best', null);
});

describe('versão 1.0.2: modo infinito', () => {
  it('zerou: o MODO INFINITO segue a mesma run numa teia nova, do começo da Região 1', () => {
    let s = win(atFinalBoss());
    expect(s.phase).toBe('runWon');
    const before = { seed: s.seed, coins: s.coins.player, relics: s.relics.player, hearts: s.hearts.player };
    s = act(s, 'START_ENDLESS');
    expect(s.phase).toBe('map');
    expect(s.run).toMatchObject({ loop: 1, baseSeed: before.seed, node: null, cleared: [], path: [], loopDone: false });
    expect(s.seed).not.toBe(before.seed);
    expect(s).toMatchObject({ coins: { player: before.coins }, hearts: { player: before.hearts } });
    expect(s.relics.player).toEqual(before.relics);
    expect(availableNodes(s)).toEqual([campaignOf(s).regions[0].entry]);
    expect(lastOf(s, 'loopStart')).toMatchObject({ loop: 1 });
    // só da tela da vitória (e uma vez)
    expect(act(atFinalBoss(), 'START_ENDLESS').phase).not.toBe('map');
    expect(act(s, 'START_ENDLESS')).toBe(s);
  });

  it('cada volta: rivais com +1 coração (chefes +2); o chefe final fecha a volta e abre a próxima', () => {
    let s = act(win(atFinalBoss()), 'START_ENDLESS');
    const campaign = campaignOf(s);
    const entry = campaign.byId.get(campaign.regions[0].entry);
    const fresh = act(s, 'CHOOSE_NODE', { nodeId: entry.id, deck: deck() });
    expect(fresh.hearts.tioZe).toBe(RIVALS[entry.rivalId].hearts + 1);
    const boss = campaign.byId.get(campaign.regions[2].boss);
    s = act(s, 'DEV', { op: 'setRival', rivalId: boss.rivalId, deck: deck() });
    expect(s.hearts.tioZe).toBe(RIVALS[boss.rivalId].hearts + 2);
    s = win(s);
    expect(s.phase).toBe('matchWon');
    expect(s.run.loopDone).toBe(true);
    expect(lastOf(s, 'duelEnd')).toMatchObject({ runWon: false, loopDone: true, caps: 0 });
    const seed1 = s.seed;
    s = act(s, 'OPEN_MAP');
    expect(s.phase).toBe('map');
    expect(s.run).toMatchObject({ loop: 2, node: null, loopDone: false });
    expect(s.seed).not.toBe(seed1);
  });

  it('o save guarda a volta (e os saves antigos, sem ela, continuam valendo)', () => {
    const s = act(win(atFinalBoss()), 'START_ENDLESS');
    const save = snapshotRun(s, 'map', 1);
    expect(save).toMatchObject({ loop: 1, baseSeed: s.run.baseSeed });
    expect(isValidSave(save)).toBe(true);
    const loaded = act(createInitialState(), 'LOAD_RUN', { save });
    expect(loaded.run).toMatchObject({ loop: 1, baseSeed: s.run.baseSeed });
    expect(loaded.seed).toBe(s.seed);
    const old = { ...save };
    delete old.loop;
    delete old.baseSeed;
    expect(isValidSave(old)).toBe(true);
    expect(act(createInitialState(), 'LOAD_RUN', { save: old }).run.loop).toBe(0);
    expect(isValidSave({ ...save, loop: -1 })).toBe(false);
  });

  it('o recorde só sobe', () => {
    expect(loadEndlessBest()).toEqual({ loop: 0, region: 0 });
    expect(saveEndlessBest(1, 2).record).toBe(true);
    expect(saveEndlessBest(1, 1).record).toBe(false);
    expect(saveEndlessBest(2, 1).record).toBe(true);
    expect(loadEndlessBest()).toEqual({ loop: 2, region: 1 });
  });
});

describe('versão 1.0.2: a forma verdadeira do Dono da Noite', () => {
  const necro = ['olhoMorte', 'trancaCadaverica', 'testamento'];
  const atDono = (mode) => {
    let s = atFinalBoss(mode);
    s = win({ ...s, relics: { ...s.relics, player: necro } });
    expect(s.phase).toBe('secretReveal');
    return act(s, 'START_SECRET', { deck: deck() });
  };
  const bucha = (s, hearts) => {
    const board = placeTile(createEmptyBoard(), t(3, 4), 'root');
    const ready = { ...s, board, turn: 'player', pending: null, openingTileId: null, relics: { player: [], tioZe: [] }, hearts: { ...s.hearts, tioZe: hearts }, hands: { player: [t(4, 4)], tioZe: [t(0, 0), t(1, 1)] } };
    return act(ready, 'PLAY', { actor: 'player', tileId: '4-4', side: 'right' });
  };

  it('nas Peças Pretas e no Inferno: chegou na metade dos corações, ele vira (uma vez por partida)', () => {
    for (const mode of ['hard', 'inferno']) {
      const s = atDono(mode);
      const max = s.maxHearts.tioZe;
      expect(s.matchFx.demon).toBe(false);
      const above = bucha(s, max);
      expect(above.hearts.tioZe > max / 2 ? above.matchFx.demon : true).toBe(above.hearts.tioZe <= max / 2);
      const half = bucha(s, Math.floor(max / 2) + 2);
      expect(half.hearts.tioZe).toBeLessThanOrEqual(max / 2);
      expect(half.matchFx.demon).toBe(true);
      expect(lastOf(half, 'donoAwaken')).toBeTruthy();
      expect(half.phase).toBe('roundOver');
    }
  });

  it('nas Peças Brancas ele não muda', () => {
    const s = atDono('normal');
    const half = bucha(s, Math.floor(s.maxHearts.tioZe / 2) + 2);
    expect(half.hearts.tioZe).toBeLessThanOrEqual(s.maxHearts.tioZe / 2);
    expect(half.matchFx.demon).toBe(false);
  });

  it('a trilha nova existe e é mais rápida que a da noite', () => {
    expect(TRACKS[DEMON_TRACK]).toBeTruthy();
    expect(TRACKS[DEMON_TRACK].bpm).toBeGreaterThan(TRACKS.bossNoite.bpm);
  });
});
