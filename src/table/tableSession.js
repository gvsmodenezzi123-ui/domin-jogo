/**
 * Versão 2.4: a mesa online de 2 a 4, em estrela. O anfitrião roda o motor (tableEngine.js),
 * confere cada jogada que chega, joga pelos bots, cuida do cronômetro e das quedas, e manda a
 * cada convidado só o espelho da cadeira dele. O convidado manda intenções e desenha o que vem.
 *
 * A tela só conhece `getSnapshot()` / `subscribe()` e os métodos de ação. O transporte é o
 * mesmo do duelo (PeerJS, ou a rede de mentira dos testes) e o relógio pode ser injetado.
 *
 * Snapshot:
 *   { role, code, link: 'connecting'|'ok'|'lost', stage: 'connecting'|'lobby'|'table'|'error'|'ended',
 *     error, ended, you, lobby: { config, seats, started }, view, clock: { deadline, totalMs },
 *     ready: [seatId], links: { [seatId]: { lost, graceEndsAt, ping } }, notice, lostAt, graceEndsAt }
 */
import { MAX_SEATS, botAction, createTable, tableReducer, viewFor } from './tableEngine.js';
import { TABLE_PROTOCOL, TMSG, makeTableMessage, sanitizeTableConfig, validateTableMessage } from './tableProtocol.js';
import { TABLE_FACES } from './seats.js';
import { botProfile, sanitizePeerProfile } from '../engine/onlineProgression.js';
import { isNetPhoto } from '../pvp/profilePhoto.js';
import { EMOTE_MS, botReactions, emoteReady, pushEmote } from './emotes.js';
import { isCharCode } from '../character/charModel.js';

/** Quanto uma cadeira caída tem para voltar antes do W.O. (o mesmo do duelo). */
export const TABLE_GRACE_MS = 60000;
const PING_MS = 3000;
/** Fim da rodada: se alguém demora a tocar em PRÓXIMA RODADA, ela começa sozinha. */
export const NEXT_AUTO_MS = 25000;
const BOT_THINK_MS = 1150;
const BOT_DRAW_MS = 650;
/** Quem caiu e está na vez: o relógio joga por ele mais cedo (não segura a mesa inteira). */
const LOST_TURN_MS = 4000;
const RETRY_MS = 3000;
/** Versão 4.1 (convidado): sem nenhuma mensagem do anfitrião por isto (ele manda PING a cada 3 s), a ligação caiu. */
const GUEST_SILENCE_MS = 10000;

/** Quem senta nas cadeiras de bot (o anfitrião põe com + BOT). */
export const TABLE_BOTS = Object.freeze([
  { name: 'Neide', face: 'neide' },
  { name: 'Baiano', face: 'baiano' },
  { name: 'Sofia', face: 'sofia' },
  { name: 'Zeca', face: 'zeca' },
]);

const realClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (id) => clearInterval(id),
};

const cleanName = (name) =>
  String(name ?? '')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .trim()
    .slice(0, 14) || 'Jogador';

/** Versão 2.42: quanto um convidado espera a roda voltar (o anfitrião caiu e o herdeiro está assumindo). */
export const HOST_WAIT_MS = 150000;

/**
 * `resume` (anfitrião): a cópia da mesa que o herdeiro recebeu; ele assume de onde ela parou.
 * `onTakeover` (convidado): chamado com a cópia quando é a hora de este convidado virar o
 * anfitrião (tableRoaming.js troca a sessão).
 */
/** Versão 2.51: o nível e a moldura que vão na cadeira (do perfil online que chegou). */
const peerLevel = (profile) => {
  if (!profile) return { level: null, frame: 0, photo: null, char: null };
  const p = sanitizePeerProfile(profile);
  // versão 3.8: a foto do perfil (a cópia pequena), quando a pessoa escolheu usar
  // versão 4.0: e o personagem do criador
  return { level: p.level, frame: p.frame, photo: isNetPhoto(profile.photo) ? profile.photo : null, char: p.char };
};
const cleanPhoto = (photo) => (isNetPhoto(photo) ? photo : null);
const cleanChar = (char) => (isCharCode(char) ? char : null);

export function createTableSession({ role, code, me, transport, clock = realClock, config = null, random = Math.random, resume = null, onTakeover = null }) {
  const listeners = new Set();
  const timers = {};
  let destroyed = false;
  let snap = {
    role,
    code,
    link: 'connecting',
    stage: 'connecting',
    error: null,
    ended: null,
    you: role === 'host' ? (resume?.mySeat ?? 's0') : null,
    lobby: null,
    view: null,
    clock: null,
    ready: [],
    links: {},
    notice: null,
    lostAt: null,
    graceEndsAt: null,
    // versão 2.33: o emote de cada cadeira ({ [cadeira]: { id, key } })
    emotes: {},
  };
  let noticeN = 0;
  let emoteN = 0;
  const showEmote = (seat, id) => {
    emoteN += 1;
    set({ emotes: pushEmote(snap.emotes, seat, id, emoteN) });
  };

  const emit = () => listeners.forEach((fn) => fn());
  const set = (patch) => {
    snap = { ...snap, ...patch };
    emit();
  };
  const later = (key, fn, ms) => {
    if (timers[key] != null) clock.clearTimeout(timers[key]);
    timers[key] = clock.setTimeout(() => {
      timers[key] = null;
      if (!destroyed) fn();
    }, ms);
  };
  const cancel = (key) => {
    if (timers[key] != null) clock.clearTimeout(timers[key]);
    timers[key] = null;
  };
  const send = (connId, type, payload) => connId != null && transport.send(connId, makeTableMessage(type, payload));
  const notice = (text) => {
    noticeN += 1;
    set({ notice: { key: noticeN, text } });
  };

  const api = {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSnapshot: () => snap,
  };

  // =======================================================================================
  // anfitrião
  // =======================================================================================
  if (role === 'host') {
    const cfg = sanitizeTableConfig(resume?.cfg ?? config);
    /** A cadeira de quem roda a mesa (o anfitrião): 's0' em quem abriu, a do herdeiro em quem assumiu. */
    const mine = resume?.mySeat ?? 's0';
    const seats = Array.from({ length: cfg.seats }, () => null);
    if (resume) {
      // versão 2.42: assumindo a mesa: as mesmas cadeiras, nos mesmos lugares; as outras pessoas
      // entram como "caídas" até reconectarem aqui (e o antigo anfitrião vira uma cadeira comum)
      resume.seats.slice(0, cfg.seats).forEach((s, i) => {
        if (!s) return;
        const local = s.id === mine;
        seats[i] = { id: s.id, playerId: s.playerId ?? null, name: s.name, face: s.face, char: cleanChar(s.char), level: s.level ?? null, frame: s.frame ?? 0, photo: cleanPhoto(s.photo), bot: Boolean(s.bot), ready: local || Boolean(s.bot) || Boolean(s.ready), host: local, connId: null, lost: !local && !s.bot, lostAt: !local && !s.bot ? clock.now() : null, ping: null };
      });
    } else {
      seats[0] = { id: 's0', playerId: me.id, name: cleanName(me.name), face: me.face ?? TABLE_FACES[0], ...peerLevel(me.profile), bot: false, ready: true, host: true, connId: null, lost: false, lostAt: null, ping: null };
    }
    const connSeat = new Map();
    let engine = resume?.engine ?? null;
    let lastTurnKey = null;
    let turnDeadline = null;
    const nextReady = new Set(resume?.ready ?? []);

    const seatById = (id) => seats.find((s) => s?.id === id) ?? null;
    /**
     * Versão 2.13: a cadeira é de quem senta (o id não muda quando a pessoa troca de lugar); a
     * posição na mesa (o índice em `seats`) é que decide a vez e as duplas. Quem chega pega o
     * primeiro número livre.
     */
    const freeId = () => {
      const used = new Set(seats.filter(Boolean).map((s) => s.id));
      for (let n = 0; n < MAX_SEATS; n += 1) if (!used.has(`s${n}`)) return `s${n}`;
      return `s${seats.length}`;
    };
    /** Os pedidos de troca de lugar entre duas pessoas (quem pediu → com quem). */
    let swaps = [];
    const dropSwaps = (id) => {
      swaps = swaps.filter((r) => r.from !== id && r.to !== id);
    };
    /** Troca duas posições da mesa (uma pode estar vazia). */
    const swapPlaces = (a, b) => {
      [seats[a], seats[b]] = [seats[b], seats[a]];
    };
    /**
     * Mudar de lugar: cadeira vazia ou de bot, na hora; cadeira de outra pessoa, vira um pedido
     * que ela aceita ou recusa (tocar de novo cancela).
     */
    function moveSeat(seat, place) {
      if (engine || !seat || !Number.isInteger(place) || place < 0 || place >= seats.length) return;
      const from = seats.indexOf(seat);
      if (from < 0 || from === place) return;
      const other = seats[place];
      if (!other || other.bot) {
        dropSwaps(seat.id);
        swapPlaces(from, place);
        publishLobby();
        return;
      }
      const pending = swaps.some((r) => r.from === seat.id && r.to === other.id);
      swaps = swaps.filter((r) => r.from !== seat.id);
      if (!pending) swaps.push({ from: seat.id, to: other.id });
      publishLobby();
    }
    function answerSwap(seat, fromId, yes) {
      if (engine || !seat) return;
      const asked = swaps.some((r) => r.from === fromId && r.to === seat.id);
      if (!asked) return;
      swaps = swaps.filter((r) => !(r.from === fromId && r.to === seat.id));
      const other = seatById(fromId);
      if (yes && other) {
        dropSwaps(seat.id);
        dropSwaps(other.id);
        swapPlaces(seats.indexOf(seat), seats.indexOf(other));
      }
      publishLobby();
    }
    const usedFaces = () => new Set(seats.filter(Boolean).map((s) => s.face));
    const freeFace = (wanted) => (wanted && !usedFaces().has(wanted) ? wanted : (TABLE_FACES.find((f) => !usedFaces().has(f)) ?? TABLE_FACES[0]));
    const publicSeat = (s) => s && { id: s.id, name: s.name, face: s.face, char: s.char ?? null, level: s.level ?? null, frame: s.frame ?? 0, photo: s.photo ?? null, bot: s.bot, ready: s.ready, host: Boolean(s.host), lost: s.lost };
    const humans = () => seats.filter((s) => s && !s.bot && !s.host);

    const linksNow = () => {
      const out = {};
      for (const s of seats) {
        if (!s || s.bot) continue;
        out[s.id] = { lost: s.lost, graceMs: s.lost ? Math.max(0, s.lostAt + TABLE_GRACE_MS - clock.now()) : null, ping: s.ping };
      }
      return out;
    };
    const localLinks = (links) =>
      Object.fromEntries(Object.entries(links).map(([id, l]) => [id, { lost: l.lost, graceEndsAt: l.lost ? clock.now() + l.graceMs : null, ping: l.ping }]));

    /**
     * Versão 2.42: o herdeiro: a primeira pessoa ligada, na ordem das cadeiras. Ele recebe a
     * cópia da mesa inteira a cada mudança; se o anfitrião sair ou cair, é ele quem assume.
     */
    const heirSeat = () => humans().find((s) => !s.lost && s.connId != null) ?? null;
    let lastHeir = null;
    // versão 4.1: as fotos (até ~100 KB cada) vão para o herdeiro só quando mudam ou o herdeiro muda;
    // nas outras cópias, a cadeira vai sem o campo `photo` e o herdeiro mantém a que já tinha
    let lastPhotoSig = null;
    const photoSig = () => seats.map((s) => (s?.photo ? `${s.id}:${s.photo.length}:${s.photo.slice(-24)}` : '')).join('|');
    const backupOf = (extra = {}, withPhotos = true) => ({
      cfg: { ...cfg },
      seats: seats.map((s) => s && { id: s.id, playerId: s.playerId, name: s.name, face: s.face, char: s.char ?? null, level: s.level, frame: s.frame, ...(withPhotos ? { photo: s.photo ?? null } : {}), bot: s.bot, ready: s.ready }),
      engine,
      ready: [...nextReady],
      hostSeat: mine,
      ...extra,
    });
    function sendBackup() {
      const heir = heirSeat();
      if (lastHeir && lastHeir !== heir && !lastHeir.lost) send(lastHeir.connId, TMSG.BACKUP, { state: null });
      const sig = photoSig();
      const full = heir !== lastHeir || sig !== lastPhotoSig;
      lastHeir = heir;
      if (heir) {
        send(heir.connId, TMSG.BACKUP, { state: backupOf({}, full) });
        lastPhotoSig = sig;
      } else lastPhotoSig = null;
    }

    function publishLobby() {
      swaps = swaps.filter((r) => seatById(r.from) && seatById(r.to));
      const lobby = { config: cfg, seats: seats.map(publicSeat), started: Boolean(engine), swaps: engine ? [] : swaps.map((r) => ({ ...r })) };
      for (const s of humans()) if (!s.lost) send(s.connId, TMSG.LOBBY, { ...lobby, you: s.id });
      set({ lobby, stage: engine ? 'table' : 'lobby' });
      sendBackup();
    }

    function broadcast() {
      if (!engine) return;
      const totalMs = cfg.turn * 1000;
      const msLeft = turnDeadline != null ? Math.max(0, turnDeadline - clock.now()) : null;
      const links = linksNow();
      const ready = [...nextReady];
      for (const s of humans()) {
        if (s.lost || s.connId == null) continue;
        send(s.connId, TMSG.STATE, { view: viewFor(engine, s.id), clock: msLeft != null ? { msLeft, totalMs } : null, ready, links });
      }
      set({ stage: 'table', view: viewFor(engine, mine), clock: turnDeadline != null ? { deadline: turnDeadline, totalMs } : null, ready, links: localLinks(links) });
      sendBackup();
    }

    /** Cronômetro da vez, bots e quem caiu; e a próxima rodada que começa sozinha. */
    function schedule() {
      cancel('bot');
      if (!engine) return;
      const turnKey = engine.phase === 'playing' ? `${engine.round}:${engine.turn}` : null;
      if (turnKey !== lastTurnKey) {
        lastTurnKey = turnKey;
        cancel('turn');
        turnDeadline = turnKey ? clock.now() + cfg.turn * 1000 : null;
        if (turnKey) later('turn', () => autoPlay(engine.turn), cfg.turn * 1000);
      }
      if (engine.phase !== 'playing') return;
      const seat = seatById(engine.turn);
      if (seat?.bot) {
        const action = botAction(engine);
        if (!action) return;
        const wait = action.type === 'DRAW' ? BOT_DRAW_MS : BOT_THINK_MS + ((engine.seq * 137) % 450);
        later('bot', () => apply(tableReducer(engine, action)), wait);
      } else if (seat?.lost) {
        later('bot', () => autoPlay(seat.id), LOST_TURN_MS);
      }
    }

    /** O relógio zerou (ou a cadeira caiu): a jogada automática termina a vez daquela cadeira. */
    function autoPlay(seatId) {
      if (!engine || engine.phase !== 'playing' || engine.turn !== seatId) return;
      let s = engine;
      for (let i = 0; i < 6 && s.phase === 'playing' && s.turn === seatId; i += 1) {
        const action = botAction(s, seatId);
        if (!action) break;
        const next = tableReducer(s, action);
        if (next === s) break;
        s = next;
      }
      apply(s);
    }

    /** Versão 2.33: o emote de `seatId` (com o intervalo mínimo) vai para todo mundo menos quem mandou. */
    const lastEmote = {};
    function emoteFrom(seatId, emote, skipConn = null) {
      const now = clock.now();
      if (!emoteReady(lastEmote[seatId], now)) return;
      lastEmote[seatId] = now;
      showEmote(seatId, emote);
      for (const s of humans()) if (!s.lost && s.connId !== skipConn) send(s.connId, TMSG.EMOTE, { emote, seat: seatId });
    }

    function apply(next) {
      if (!next || next === engine) return;
      const was = engine?.phase;
      engine = next;
      if (engine.phase === 'roundOver' && was !== 'roundOver') {
        nextReady.clear();
        later('next', startNextRound, NEXT_AUTO_MS);
        // os bots reagem ao fim da rodada (de vez em quando)
        botReactions(engine.result, seats.filter(Boolean), random).forEach((r, i) => later(`emote-${i}`, () => emoteFrom(r.seat, r.emote), 900 + i * (EMOTE_MS * 0.6)));
      }
      if (engine.phase !== 'roundOver') cancel('next');
      schedule();
      broadcast();
    }

    function startNextRound() {
      if (engine?.phase !== 'roundOver') return;
      apply(tableReducer(engine, { type: 'START_ROUND' }));
    }

    function maybeNextRound() {
      if (engine?.phase !== 'roundOver') return;
      const alive = new Set(engine.seats.filter((s) => s.alive).map((s) => s.id));
      // quem decide: as pessoas vivas e ligadas (o anfitrião também); os bots estão sempre prontos
      const waiting = seats.filter((s) => s && !s.bot && !s.lost && alive.has(s.id) && !nextReady.has(s.id));
      if (!waiting.length) startNextRound();
      else broadcast();
    }

    function freeSeat(seat) {
      const i = seats.indexOf(seat);
      if (i >= 0 && !seat.host) seats[i] = null;
      dropSwaps(seat.id);
      if (seat.connId != null) connSeat.delete(seat.connId);
      cancel(`grace:${seat.id}`);
    }

    function seatLost(seat) {
      if (!engine) {
        freeSeat(seat);
        publishLobby();
        return;
      }
      seat.lost = true;
      seat.lostAt = clock.now();
      seat.connId = null;
      awaitBack(seat);
      schedule();
      broadcast();
      maybeNextRound();
    }

    /** O prazo para a cadeira caída voltar; se não voltar, W.O. (ou, no saguão, a cadeira vaga). */
    function awaitBack(seat) {
      later(
        `grace:${seat.id}`,
        () => {
          seat.lost = false;
          seat.lostAt = null;
          if (engine && engine.phase !== 'matchOver') apply(tableReducer(engine, { type: 'FORFEIT', seat: seat.id }));
          freeSeat(seat);
          publishLobby();
          broadcast();
        },
        TABLE_GRACE_MS,
      );
    }

    function onHello(connId, p) {
      const back = seats.find((s) => s && !s.bot && !s.host && s.playerId === p.id);
      if (back) {
        if (back.connId != null && back.connId !== connId) connSeat.delete(back.connId);
        back.connId = connId;
        back.lost = false;
        back.lostAt = null;
        back.name = cleanName(p.name);
        connSeat.set(connId, back.id);
        cancel(`grace:${back.id}`);
        publishLobby();
        schedule();
        broadcast();
        return;
      }
      if (engine) {
        send(connId, TMSG.FULL, { reason: 'started' });
        return;
      }
      // versão 2.51: a mesa apostada só aceita quem tem o saldo da aposta
      if (cfg.bet > 0 && !((p.profile?.coins ?? 0) >= cfg.bet)) {
        send(connId, TMSG.FULL, { reason: 'bet' });
        return;
      }
      const at = seats.findIndex((s) => !s);
      if (at < 0) {
        send(connId, TMSG.FULL, { reason: 'full' });
        return;
      }
      const id = freeId();
      seats[at] = { id, playerId: p.id, name: cleanName(p.name), face: freeFace(p.face), ...peerLevel(p.profile), bot: false, ready: false, host: false, connId, lost: false, lostAt: null, ping: null };
      connSeat.set(connId, id);
      publishLobby();
    }

    transport.on('ready', () => {
      set({ link: 'ok' });
      publishLobby();
    });
    transport.on('message', (connId, msg) => {
      if (destroyed) return;
      if (msg?.type === TMSG.HELLO && msg.v !== TABLE_PROTOCOL) {
        send(connId, TMSG.FULL, { reason: 'version' });
        return;
      }
      if (!validateTableMessage(msg)) return;
      const p = msg.payload;
      if (msg.type === TMSG.HELLO) {
        onHello(connId, p);
        return;
      }
      const seat = seatById(connSeat.get(connId));
      if (!seat) return;
      switch (msg.type) {
        case TMSG.SEAT:
          if (engine) return;
          if (p.face) seat.face = freeFace(p.face) === p.face ? p.face : seat.face;
          if (typeof p.ready === 'boolean') seat.ready = p.ready;
          if (p.photo != null) seat.photo = cleanPhoto(p.photo);
          if (p.place != null) moveSeat(seat, p.place);
          else if (p.answer) answerSwap(seat, p.answer.from, p.answer.yes);
          else publishLobby();
          break;
        case TMSG.INTENT: {
          if (!engine) return;
          const next = tableReducer(engine, { ...p.action, seat: seat.id });
          // (a jogada não vale mais: manda a mesa de agora de novo; versão 2.42: sem aviso na tela)
          if (next === engine) {
            send(connId, TMSG.REJECT, { reason: 'stale' });
            broadcast();
          } else apply(next);
          break;
        }
        case TMSG.NEXT:
          nextReady.add(seat.id);
          maybeNextRound();
          break;
        case TMSG.PING:
          send(connId, TMSG.PONG, { t: p.t });
          break;
        case TMSG.EMOTE:
          if (engine) emoteFrom(seat.id, p.emote, connId);
          break;
        case TMSG.PONG:
          seat.ping = Math.max(0, Math.round(clock.now() - p.t));
          break;
        case TMSG.BYE:
          connSeat.delete(connId);
          if (engine && engine.phase !== 'matchOver') apply(tableReducer(engine, { type: 'FORFEIT', seat: seat.id }));
          freeSeat(seat);
          publishLobby();
          broadcast();
          break;
        default:
          break;
      }
    });
    transport.on('disconnect', (connId) => {
      const seat = seatById(connSeat.get(connId));
      connSeat.delete(connId);
      if (seat && !destroyed) seatLost(seat);
    });
    transport.on('error', (err) => {
      if (destroyed) return;
      set({ error: err?.type === 'unavailable-id' ? 'taken' : (err?.type ?? 'network'), link: 'lost', stage: snap.stage === 'connecting' ? 'error' : snap.stage });
    });

    const pinger = () => {
      for (const s of humans()) if (!s.lost) send(s.connId, TMSG.PING, { t: clock.now() });
    };

    Object.assign(api, {
      start() {
        transport.start();
        timers.ping = clock.setInterval(pinger, PING_MS);
        if (!resume) return;
        // versão 2.42: a mesa continua já (os bots jogam, o relógio da vez recomeça) enquanto as
        // outras pessoas reconectam; quem não voltar no prazo leva W.O.
        for (const s of humans()) awaitBack(s);
        const gone = resume.left ? seatById(resume.left) : null;
        if (gone && gone.id !== mine) {
          // o antigo anfitrião saiu de propósito: a cadeira dele fica fora, como a de qualquer um
          if (engine && engine.phase !== 'matchOver') engine = tableReducer(engine, { type: 'FORFEIT', seat: gone.id });
          freeSeat(gone);
        }
        if (engine?.phase === 'roundOver') later('next', startNextRound, NEXT_AUTO_MS);
        publishLobby();
        schedule();
        broadcast();
      },
      setFace(face) {
        const me0 = seatById(mine);
        if (engine || !me0) return;
        me0.face = freeFace(face) === face ? face : me0.face;
        publishLobby();
      },
      /** Versão 3.8: usar a foto (a cópia pequena) ou o personagem (null). */
      setPhoto(photo) {
        const me0 = seatById(mine);
        if (engine || !me0) return;
        me0.photo = cleanPhoto(photo);
        publishLobby();
      },
      setReady() {},
      /** Versão 2.13: mudar de cadeira (ou pedir a troca a quem está nela). */
      moveTo(place) {
        moveSeat(seatById(mine), place);
      },
      answerSwap(fromId, yes) {
        answerSwap(seatById(mine), fromId, yes);
      },
      /** As regras, ainda no saguão: a mesa não encolhe para menos cadeiras do que as ocupadas. */
      setConfig(patch) {
        if (engine) return;
        const next = sanitizeTableConfig({ ...cfg, ...patch });
        if (seats.slice(next.seats).some(Boolean)) next.seats = cfg.seats;
        Object.assign(cfg, next);
        while (seats.length < cfg.seats) seats.push(null);
        seats.length = cfg.seats;
        publishLobby();
      },
      addBot(place = null) {
        if (engine) return;
        const at = Number.isInteger(place) && place >= 0 && place < seats.length && !seats[place] ? place : seats.findIndex((s) => !s);
        if (at < 0) return;
        const names = new Set(seats.filter(Boolean).map((s) => s.name));
        const bot = TABLE_BOTS.find((b) => !names.has(b.name)) ?? TABLE_BOTS[0];
        seats[at] = { id: freeId(), playerId: null, name: bot.name, face: freeFace(bot.face), ...botProfile(bot.name), bot: true, ready: true, host: false, connId: null, lost: false, lostAt: null, ping: null };
        publishLobby();
      },
      removeBot(id) {
        const seat = seatById(id);
        if (engine || !seat?.bot) return;
        freeSeat(seat);
        publishLobby();
      },
      canStart() {
        const seated = seats.filter(Boolean);
        // duplas precisam das 4 cadeiras ocupadas (gente ou bot)
        if (cfg.teams && seated.length < 4) return false;
        return !engine && seated.length >= 2 && seated.every((s) => s.ready && !s.lost);
      },
      startMatch() {
        if (!api.canStart()) return;
        const seated = seats.filter(Boolean);
        const seed = Math.floor(random() * 2 ** 31) >>> 0;
        const table = createTable({
          seed,
          seats: seated.map((s) => ({ id: s.id, name: s.name, face: s.face, char: s.char ?? null, level: s.level ?? null, frame: s.frame ?? 0, bot: s.bot })),
          hearts: cfg.hearts,
          coins: 100,
          rules: { batida: cfg.batida, teams: cfg.teams, scoring: cfg.scoring },
        });
        engine = null;
        lastTurnKey = null;
        swaps = [];
        apply(tableReducer(table, { type: 'START_ROUND' }));
        publishLobby();
      },
      intent(action) {
        if (!engine) return;
        apply(tableReducer(engine, { ...action, seat: mine }));
      },
      emote(id) {
        if (engine) emoteFrom(mine, id);
      },
      nextRound() {
        nextReady.add(mine);
        maybeNextRound();
      },
      /** Revanche: todo mundo volta ao saguão (as pessoas marcam PRONTO de novo). */
      rematch() {
        if (engine?.phase !== 'matchOver') return;
        engine = null;
        lastTurnKey = null;
        turnDeadline = null;
        cancel('turn');
        cancel('bot');
        cancel('next');
        for (const s of humans()) s.ready = false;
        set({ view: null, clock: null, ready: [] });
        publishLobby();
      },
      leave() {
        // versão 2.42: a roda continua sem o anfitrião: a mesa vai para o herdeiro, que assume o
        // código; os outros reconectam nele. Sem mais ninguém ligado, a roda acaba.
        const heir = heirSeat();
        if (heir) send(heir.connId, TMSG.BACKUP, { state: backupOf({ left: mine }) });
        else for (const s of humans()) if (!s.lost) send(s.connId, TMSG.END, { reason: 'host-left' });
        closeSoon();
      },
    });
  }

  // =======================================================================================
  // convidado
  // =======================================================================================
  else {
    let lastSent = null;
    let hostConn = null;
    let everConnected = false;
    let leaving = false;
    let lostSince = null;
    // versão 2.42: a cópia da mesa (só o herdeiro tem) e se o anfitrião avisou que está saindo
    let backup = null;
    let handoff = false;
    // versão 4.1: o anfitrião que some sem fechar a ligação (o celular dormiu, a rede travou) também é queda
    let lastHeard = 0;
    function watchSilence() {
      if (destroyed || leaving || hostConn == null) return;
      if (clock.now() - lastHeard > GUEST_SILENCE_MS) {
        const conn = hostConn;
        hostLost();
        try {
          transport.drop?.(conn);
        } catch {
          /* o transporte já fechou */
        }
        return;
      }
      later('silence', watchSilence, PING_MS);
    }
    function takeover() {
      if (destroyed || leaving || !backup || !onTakeover || !snap.you) return false;
      leaving = true;
      cancel('retry');
      onTakeover({ ...backup, mySeat: snap.you });
      return true;
    }

    const hello = () => send(hostConn, TMSG.HELLO, { id: me.id, name: cleanName(me.name), face: me.face ?? null, version: TABLE_PROTOCOL, ...(me.profile ? { profile: { level: me.profile.level, frame: me.profile.frame, coins: me.profile.coins, ...(cleanPhoto(me.profile.photo) ? { photo: me.profile.photo } : {}), ...(cleanChar(me.profile.char) ? { char: me.profile.char } : {}) } } : {}) });

    function retry() {
      if (destroyed || leaving || hostConn != null) return;
      if (lostSince != null && clock.now() - lostSince >= HOST_WAIT_MS) {
        set({ stage: 'ended', ended: 'lost', link: 'lost' });
        return;
      }
      transport.connect();
      later('retry', retry, RETRY_MS);
    }

    transport.on('connection', (connId) => {
      if (destroyed) return;
      hostConn = connId;
      everConnected = true;
      lostSince = null;
      lastHeard = clock.now();
      later('silence', watchSilence, PING_MS);
      cancel('retry');
      set({ link: 'ok', lostAt: null, graceEndsAt: null, error: null });
      hello();
    });
    transport.on('message', (connId, msg) => {
      if (destroyed || !validateTableMessage(msg)) return;
      if (connId === hostConn) lastHeard = clock.now();
      const p = msg.payload;
      switch (msg.type) {
        case TMSG.LOBBY:
          // versão 2.51: a aposta da mesa passou do seu saldo (o anfitrião também confere)
          if (!p.started && (p.config?.bet ?? 0) > 0 && me.profile && !(me.profile.coins >= p.config.bet)) {
            leaving = true;
            set({ stage: 'error', error: 'bet' });
            break;
          }
          if (p.started) set({ lobby: p, you: p.you });
          else set({ lobby: p, you: p.you, stage: 'lobby', view: null, clock: null, ready: [] });
          break;
        case TMSG.STATE: {
          const now = clock.now();
          const links = Object.fromEntries(Object.entries(p.links ?? {}).map(([id, l]) => [id, { lost: Boolean(l?.lost), graceEndsAt: l?.lost && Number.isFinite(l.graceMs) ? now + l.graceMs : null, ping: l?.ping ?? null }]));
          set({ stage: 'table', view: p.view, clock: p.clock ? { deadline: now + p.clock.msLeft, totalMs: p.clock.totalMs } : null, ready: Array.isArray(p.ready) ? p.ready : [], links });
          break;
        }
        case TMSG.REJECT:
          // (versão 2.42: sem aviso: a mesa de agora chega em seguida e a tela se acerta sozinha)
          break;
        case TMSG.BACKUP: {
          // versão 4.1: cadeira sem `photo` = a mesma foto da cópia anterior
          const prev = backup;
          const next = p.state ?? null;
          if (next && Array.isArray(next.seats) && prev && Array.isArray(prev.seats)) {
            next.seats = next.seats.map((seat) => {
              if (!seat || 'photo' in seat) return seat;
              const old = prev.seats.find((x) => x && x.id === seat.id);
              return { ...seat, photo: old?.photo ?? null };
            });
          }
          backup = next;
          handoff = Boolean(p.state?.left);
          break;
        }
        case TMSG.EMOTE:
          if (p.seat) showEmote(p.seat, p.emote);
          break;
        case TMSG.PING:
          send(connId, TMSG.PONG, { t: p.t });
          break;
        case TMSG.FULL:
          leaving = true;
          set({ stage: 'error', error: p.reason === 'version' ? 'version' : p.reason === 'started' ? 'started' : p.reason === 'bet' ? 'bet' : 'full' });
          break;
        case TMSG.END:
          leaving = true;
          set({ stage: 'ended', ended: p.reason ?? 'host-left' });
          break;
        default:
          break;
      }
    });
    transport.on('disconnect', () => hostLost());
    function hostLost() {
      if (hostConn == null && lostSince != null) return;
      hostConn = null;
      cancel('silence');
      if (destroyed || leaving) return;
      // o anfitrião avisou que saiu e deixou a mesa comigo: assumo já
      if (handoff && takeover()) return;
      lostSince = clock.now();
      set({ link: 'lost', lostAt: lostSince, graceEndsAt: lostSince + HOST_WAIT_MS });
      later('retry', retry, RETRY_MS);
    }
    transport.on('error', (err) => {
      if (destroyed || leaving) return;
      const type = err?.type ?? 'network';
      if (everConnected) {
        // versão 2.42: o código da roda não existe mais no servidor (o anfitrião caiu de vez) e a
        // minha internet está de pé: se a cópia da mesa está comigo, eu assumo
        if (type === 'peer-unavailable' && hostConn == null && lostSince != null && transport.isSignalUp?.() !== false && takeover()) return;
        // caiu e está tentando voltar: o erro de cada tentativa não acaba a mesa
        if (timers.retry == null) later('retry', retry, RETRY_MS);
        return;
      }
      set({ stage: 'error', link: 'lost', error: type === 'peer-unavailable' ? 'notFound' : type });
    });

    Object.assign(api, {
      start() {
        transport.start();
      },
      setFace(face) {
        send(hostConn, TMSG.SEAT, { face });
      },
      setPhoto(photo) {
        send(hostConn, TMSG.SEAT, { photo: cleanPhoto(photo) ?? '' });
      },
      setReady(ready) {
        send(hostConn, TMSG.SEAT, { ready });
      },
      moveTo(place) {
        send(hostConn, TMSG.SEAT, { place });
      },
      answerSwap(fromId, yes) {
        send(hostConn, TMSG.SEAT, { answer: { from: fromId, yes } });
      },
      setConfig() {},
      addBot() {},
      removeBot() {},
      canStart: () => false,
      startMatch() {},
      intent(action) {
        const clean = action.type === 'PLAY' ? { type: 'PLAY', tileId: action.tileId, side: action.side } : action.type === 'SIGNAL' ? { type: 'SIGNAL', tileId: action.tileId ?? null } : { type: action.type };
        if (!send(hostConn, TMSG.INTENT, { action: clean })) notice('Sem conexão com a mesa agora.');
      },
      emote(id) {
        const now = clock.now();
        if (!snap.you || !emoteReady(lastSent, now)) return;
        lastSent = now;
        showEmote(snap.you, id);
        send(hostConn, TMSG.EMOTE, { emote: id });
      },
      nextRound() {
        send(hostConn, TMSG.NEXT, {});
        if (snap.you && !snap.ready.includes(snap.you)) set({ ready: [...snap.ready, snap.you] });
      },
      rematch() {},
      leave() {
        leaving = true;
        send(hostConn, TMSG.BYE, { reason: 'quit' });
        closeSoon();
      },
    });
  }

  /** Sai de propósito: o aviso (BYE / END) precisa de um instante para sair antes de fechar o canal. */
  function closeSoon() {
    listeners.clear();
    clock.setTimeout(() => api.destroy(), 400);
  }

  api.destroy = () => {
    if (destroyed) return;
    destroyed = true;
    for (const key of Object.keys(timers)) {
      if (timers[key] == null) continue;
      if (key === 'ping') clock.clearInterval(timers[key]);
      else clock.clearTimeout(timers[key]);
    }
    try {
      transport.destroy();
    } catch {
      /* já fechou */
    }
    listeners.clear();
  };

  return api;
}
