import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  META_KEY,
  SESSION_KEY,
  applySnapshot,
  cloudState,
  deleteAccount,
  claimSaveCode,
  isBlank,
  resetCloudForTests,
  startCloud,
  isSyncedKey,
  pushIfChanged,
  reconcile,
  resolveConflict,
  sendCode,
  setReloadForTests,
  signOut,
  snapshotHash,
  summarize,
  takeSnapshot,
  verifyCode,
} from '../cloudSync.js';

/** Um localStorage de mentira (o de cada aparelho). */
function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

/** O servidor de mentira: uma conta por e-mail, código fixo, save com rev. */
function fakeServer() {
  const saves = new Map();
  const users = new Map();
  const log = [];
  return {
    saves,
    log,
    anonOn: true,
    async signInAnon() {
      if (!this.anonOn) throw Object.assign(new Error('d'), { reason: 'disabled' });
      const email = `anon${users.size + 1}`;
      users.set(email, `u-${users.size + 1}`);
      return { at: `at-${email}`, rt: `rt-${email}`, exp: Math.floor(Date.now() / 1000) + 3600, uid: users.get(email), email: null };
    },
    async claimCode(at, code) {
      const uid = users.get(at.replace(/^at2?-/, ''));
      for (const [owner, row] of saves) {
        if (row.code !== code) continue;
        if (owner !== uid) {
          saves.delete(uid);
          saves.delete(owner);
          saves.set(uid, { ...row, rev: row.rev + 1 });
        }
        const now = saves.get(uid);
        return { data: JSON.parse(JSON.stringify(now.data)), rev: now.rev, at: 1, code };
      }
      return null;
    },
    async sendCode(email) {
      log.push(['otp', email]);
      if (!users.has(email)) users.set(email, `u-${users.size + 1}`);
    },
    async verify(email, code) {
      if (code !== '123456') throw Object.assign(new Error('x'), { reason: 'badCode' });
      return { at: `at-${email}`, rt: `rt-${email}`, exp: Math.floor(Date.now() / 1000) + 3600, uid: users.get(email), email };
    },
    async refresh(rt) {
      const email = rt.slice(3);
      return { at: `at2-${email}`, rt, exp: Math.floor(Date.now() / 1000) + 3600, uid: users.get(email), email };
    },
    async logout() {},
    async getSave(at, uid) {
      const s = saves.get(uid);
      return s ? { data: JSON.parse(JSON.stringify(s.data)), rev: s.rev, at: 1000, code: s.code } : null;
    },
    async putSave(at, uid, data, rev) {
      const cur = saves.get(uid);
      if ((cur?.rev ?? 0) !== rev) throw Object.assign(new Error('c'), { reason: 'conflict' });
      const code = cur?.code ?? `CODE${String(saves.size + 1).padStart(12, '0')}`;
      saves.set(uid, { data: JSON.parse(JSON.stringify(data)), rev: rev + 1, code });
      log.push(['put', uid, rev + 1]);
      return { rev: rev + 1, at: 2000, code };
    },
    async deleteAccount(at) {
      const email = at.replace(/^at2?-/, '');
      saves.delete(users.get(email));
      users.delete(email);
    },
  };
}

const progress = (level, extra = {}) => ({
  'buxaria:online:perfil': JSON.stringify({ coins: 300, level, xp: 0 }),
  buxaria_lifetime_stats: JSON.stringify({ runsStarted: level, runsWon: 1 }),
  ...extra,
});

let server;
let reloads;
const hadLs = globalThis.localStorage;

beforeEach(async () => {
  server = fakeServer();
  globalThis.__BUX_CLOUD__ = server;
  reloads = 0;
  setReloadForTests(() => (reloads += 1));
  globalThis.localStorage = memoryStorage();
  await signOut();
  resetCloudForTests();
});

afterEach(() => {
  delete globalThis.__BUX_CLOUD__;
  if (hadLs === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = hadLs;
});

async function login(email = 'gui@teste.com') {
  await sendCode(email);
  expect(cloudState().status).toBe('code');
  return verifyCode('123456');
}

describe('Versão 4.1: a fotografia do save', () => {
  it('leva o progresso e deixa de fora o que é do aparelho', () => {
    expect(isSyncedKey('buxaria:online:perfil')).toBe(true);
    expect(isSyncedKey('buxaria_lifetime_stats')).toBe(true);
    for (const k of ['buxaria:settings', 'buxaria:muted', 'buxaria:pvp:room', 'buxaria:dev', 'buxaria:dev:codigo', SESSION_KEY, META_KEY, 'outra:coisa']) expect(isSyncedKey(k), k).toBe(false);
  });

  it('vai e volta igual, e a marca muda quando o save muda', () => {
    globalThis.localStorage = memoryStorage({ ...progress(7), 'buxaria:settings': '{"sfx":1}' });
    const snap = takeSnapshot();
    expect(Object.keys(snap.keys)).not.toContain('buxaria:settings');
    globalThis.localStorage = memoryStorage({ 'buxaria:run': 'velha', 'buxaria:settings': '{"sfx":0}' });
    applySnapshot(snap);
    expect(snapshotHash(takeSnapshot())).toBe(snapshotHash(snap));
    // a run que não estava na fotografia some; as opções do aparelho ficam
    expect(globalThis.localStorage.getItem('buxaria:run')).toBeNull();
    expect(globalThis.localStorage.getItem('buxaria:settings')).toBe('{"sfx":0}');
  });

  it('o resumo e o save em branco', () => {
    expect(isBlank(takeSnapshot())).toBe(true);
    globalThis.localStorage = memoryStorage(progress(12));
    const s = summarize(takeSnapshot());
    expect(s).toMatchObject({ level: 12, coins: 300, runs: 12, wins: 1 });
    expect(isBlank(takeSnapshot())).toBe(false);
  });
});

describe('Versão 4.1: entrar e juntar', () => {
  it('primeira vez: o save do aparelho sobe para a nuvem', async () => {
    globalThis.localStorage = memoryStorage(progress(9));
    await login();
    expect(cloudState().status).toBe('synced');
    const [uid] = [...server.saves.keys()];
    expect(summarize(server.saves.get(uid).data).level).toBe(9);
    expect(reloads).toBe(0);
  });

  it('código errado não entra', async () => {
    await sendCode('gui@teste.com');
    expect(await verifyCode('000000')).toBe(false);
    expect(cloudState()).toMatchObject({ status: 'code', error: 'badCode' });
  });

  it('e-mail torto nem sai', async () => {
    expect(await sendCode('gui@')).toBe(false);
    expect(cloudState().error).toBe('badEmail');
    expect(server.log).toEqual([]);
  });

  it('aparelho novo (em branco) baixa o da nuvem sem perguntar', async () => {
    globalThis.localStorage = memoryStorage(progress(20));
    await login();
    await signOut();
    globalThis.localStorage = memoryStorage({ 'buxaria:opening': 'true' });
    await login();
    expect(cloudState().status).toBe('synced');
    expect(reloads).toBe(1);
    expect(summarize(takeSnapshot()).level).toBe(20);
  });

  it('os dois com progresso diferente: pergunta, e cada escolha vale', async () => {
    globalThis.localStorage = memoryStorage(progress(20));
    await login();
    await signOut();
    globalThis.localStorage = memoryStorage(progress(5));
    await login();
    const st = cloudState();
    expect(st.status).toBe('conflict');
    expect(st.conflict.local.level).toBe(5);
    expect(st.conflict.cloud.level).toBe(20);
    await resolveConflict('cloud');
    expect(reloads).toBe(1);
    expect(summarize(takeSnapshot()).level).toBe(20);
    expect(cloudState().status).toBe('synced');
  });

  it('escolher o do aparelho manda ele para a nuvem', async () => {
    globalThis.localStorage = memoryStorage(progress(20));
    await login();
    await signOut();
    globalThis.localStorage = memoryStorage(progress(5));
    await login();
    await resolveConflict('local');
    const [uid] = [...server.saves.keys()];
    expect(summarize(server.saves.get(uid).data).level).toBe(5);
    expect(reloads).toBe(0);
  });
});

describe('Versão 4.1: depois de entrar', () => {
  it('grava só quando o save muda', async () => {
    globalThis.localStorage = memoryStorage(progress(3));
    await login();
    const puts = () => server.log.filter((l) => l[0] === 'put').length;
    const before = puts();
    await pushIfChanged();
    expect(puts()).toBe(before);
    globalThis.localStorage.setItem('buxaria:online:perfil', JSON.stringify({ coins: 999, level: 4 }));
    await pushIfChanged();
    expect(puts()).toBe(before + 1);
    // as opções do aparelho não contam como mudança
    globalThis.localStorage.setItem('buxaria:settings', '{"sfx":0.1}');
    await pushIfChanged();
    expect(puts()).toBe(before + 1);
  });

  it('outro aparelho gravou no meio: só a nuvem mudou, então baixa sozinho', async () => {
    globalThis.localStorage = memoryStorage(progress(3));
    await login();
    const [uid] = [...server.saves.keys()];
    // o outro aparelho sobe um save novo
    const other = { v: 1, keys: progress(30) };
    server.saves.set(uid, { data: other, rev: server.saves.get(uid).rev + 1 });
    await reconcile();
    expect(reloads).toBe(1);
    expect(summarize(takeSnapshot()).level).toBe(30);
  });

  it('os dois gravaram: a gravação esbarra e vira a pergunta', async () => {
    globalThis.localStorage = memoryStorage(progress(3));
    await login();
    const [uid] = [...server.saves.keys()];
    server.saves.set(uid, { data: { v: 1, keys: progress(30) }, rev: server.saves.get(uid).rev + 1 });
    globalThis.localStorage.setItem('buxaria:online:perfil', JSON.stringify({ coins: 1, level: 8 }));
    await pushIfChanged();
    expect(cloudState().status).toBe('conflict');
  });

  it('sessão vencida é renovada antes de falar com o servidor', async () => {
    globalThis.localStorage = memoryStorage(progress(3));
    await login();
    const s = JSON.parse(globalThis.localStorage.getItem(SESSION_KEY));
    globalThis.localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, exp: 1 }));
    globalThis.localStorage.setItem('buxaria:online:perfil', JSON.stringify({ coins: 1, level: 9 }));
    await pushIfChanged();
    expect(JSON.parse(globalThis.localStorage.getItem(SESSION_KEY)).at.startsWith('at2-')).toBe(true);
    expect(cloudState().status).toBe('synced');
  });

  it('apagar a conta tira o save da nuvem e deixa o do aparelho', async () => {
    globalThis.localStorage = memoryStorage(progress(6));
    await login();
    expect(server.saves.size).toBe(1);
    expect(await deleteAccount()).toBe(true);
    expect(server.saves.size).toBe(0);
    expect(cloudState().status).toBe('off');
    expect(summarize(takeSnapshot()).level).toBe(6);
    expect(globalThis.localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});

describe('Versão 4.1: a nuvem sozinha (conta anônima) e o código do save', () => {
  it('ao abrir, o aparelho entra sozinho, guarda o save e ganha o código', async () => {
    globalThis.localStorage = memoryStorage(progress(7));
    await startCloud();
    expect(cloudState().status).toBe('synced');
    expect(cloudState().code).toMatch(/^[0-9A-Z]{16}$/);
    expect([...server.saves.values()][0].data.keys['buxaria:online:perfil']).toContain('"level":7');
  });

  it('com a conta anônima desligada no servidor, nada quebra e o save fica no aparelho', async () => {
    server.anonOn = false;
    globalThis.localStorage = memoryStorage(progress(7));
    await startCloud();
    expect(cloudState()).toMatchObject({ status: 'off', error: 'disabled' });
    expect(summarize(takeSnapshot()).level).toBe(7);
  });

  it('o código leva o progresso para outro aparelho (e sai da conta de lá)', async () => {
    globalThis.localStorage = memoryStorage(progress(25));
    await startCloud();
    const code = cloudState().code;
    // outro aparelho, novo
    resetCloudForTests();
    globalThis.localStorage = memoryStorage({ 'buxaria:opening': 'true' });
    await startCloud();
    expect(cloudState().code).not.toBe(code);
    expect(await claimSaveCode(code.toLowerCase().replace(/(.{4})/g, '$1-'))).toBe(true);
    expect(reloads).toBe(1);
    expect(summarize(takeSnapshot()).level).toBe(25);
    expect(cloudState().code).toBe(code);
    expect(server.saves.size).toBe(1);
  });

  it('código torto ou que não existe não troca nada', async () => {
    globalThis.localStorage = memoryStorage(progress(4));
    await startCloud();
    expect(await claimSaveCode('123')).toBe(false);
    expect(cloudState().error).toBe('badSaveCode');
    expect(await claimSaveCode('ZZZZZZZZZZZZZZZZ')).toBe(false);
    expect(cloudState().error).toBe('noSaveCode');
    expect(summarize(takeSnapshot()).level).toBe(4);
    expect(reloads).toBe(0);
  });

  it('APAGAR PROGRESSO aqui sobe vazio (não volta com o da nuvem)', async () => {
    globalThis.localStorage = memoryStorage(progress(9));
    await startCloud();
    for (const k of Object.keys(progress(9))) globalThis.localStorage.removeItem(k);
    await reconcile();
    expect(reloads).toBe(0);
    expect(summarize([...server.saves.values()][0].data).level).toBe(1);
  });

  it('o aparelho que perdeu tudo (sem a sessão) e entra de novo não estraga o save de lá', async () => {
    globalThis.localStorage = memoryStorage(progress(12));
    await startCloud();
    const code = cloudState().code;
    resetCloudForTests();
    globalThis.localStorage = memoryStorage();
    await startCloud();
    // é outra conta: o save de 12 continua na nuvem, esperando o código
    expect([...server.saves.values()].some((r) => r.code === code && summarize(r.data).level === 12)).toBe(true);
  });
});
