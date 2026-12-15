/**
 * Versão 4.0: o que o espelho do provador mostra, desenhado pelos ajudantes (charRender.js): o busto
 * de frente (rápido, depois fino), sentado de lado quando pedem, a cara do momento (os humores) e
 * as amostras de cada parte. Mudou o personagem, o que ainda estava na fila para o anterior sai.
 * Trocou só a cor, tudo sai na hora (os tons já desenhados são pintados de novo); escolheu uma
 * amostra, o espelho já mostra o recorte dela enquanto o resto desenha (`hint`).
 */
import { useEffect, useState } from 'react';
import { castSeated } from '../components/art/castHD.js';
import { FACE_F, FH, FW, SH, SW, cancel, hasShape, isCancel, pauseBackground, renderView } from './charRender.js';
import { lookKeyOf, shapeKeyOf, specOf } from './charModel.js';
import { over, patchRegion } from './creatorArt.js';

/** As vistas do lado: o corpo de cima e as pernas (o motor desenha separado). */
const REG_UPPER = [16, 0, 168, 232];
const REG_LEGS = [20, 186, 216, 328];
const REG_FRONT = [12, 0, 164, 168];

let chairImg = null;
/** A cadeira de madeira do elenco (a mesma de quem senta na mesa), quando já chegou. */
function chair() {
  if (chairImg) return chairImg;
  try {
    const c = castSeated({ side: {} }, 'idle', false, 'right', 'madeira', 'chair');
    if (c?.data?.some((v, i) => i % 4 === 3 && v)) chairImg = c.data;
  } catch {
    /* as cadeiras ainda não chegaram */
  }
  return chairImg;
}

/** Sentado de lado: a cadeira, as pernas e o corpo (o que já tiver) num quadro de SW × SH. */
export function sideFigure(legs, upper) {
  const fig = new Uint8ClampedArray(SW * SH * 4);
  const ch = chair();
  if (ch) over(fig, SW, SH, ch, SW, SH, 0, 0);
  if (legs) over(fig, SW, SH, legs, SW, SH, 0, 0);
  if (upper) over(fig, SW, SH, upper, SW, SH, 0, 0);
  return fig;
}

const inter = (a, b) => {
  const r = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  return r[2] > r[0] && r[3] > r[1] ? r : null;
};

/**
 * O desenho de uma amostra: o busto de frente, só as pernas ou sentado de lado (na cadeira). Em
 * faixas grossas, para o espelho nunca esperar uma amostra inteira (ele passa entre uma e outra).
 */
const THUMB_BANDS = { split: true, rows: 32 };
function thumbJob(it, prio, owner) {
  const spec = specOf(it.st);
  const view = it.view ?? 'front';
  const opt = { ...THUMB_BANDS, prio, owner };
  if (view === 'front') return renderView({ spec, view, ss: 1, region: it.crop }, opt);
  if (view === 'legs') return renderView({ spec, view, ss: 1, region: it.crop }, opt).then((legs) => sideFigure(legs, null));
  const lg = inter(it.crop, REG_LEGS);
  const up = inter(it.crop, REG_UPPER);
  return Promise.all([lg ? renderView({ spec, view: 'legs', ss: 1, region: lg }, opt) : null, up ? renderView({ spec, view: 'upper', ss: 1, region: up }, opt) : null]).then(([legs, upper]) => sideFigure(legs, upper));
}

/** As amostras já desenhadas (a chave é o que aparece no desenho, a vista e o recorte). */
const THUMBS = new Map();
const remember = (k, v) => {
  THUMBS.set(k, v);
  if (THUMBS.size > 240) THUMBS.delete(THUMBS.keys().next().value);
};
/** A última amostra de cada lugar (`grupo:opção`) e a forma dela: enquanto a cor nova pinta, fica ela. */
const LAST = new Map();
const quiet = (err) => {
  if (!isCancel(err)) console.warn('provador', err);
};

/** Versão 1.1.1: o personagem das amostras de antemão (null: nenhuma na fila). */
let preloaded = null;
/** Versão 1.1.1: a vez do pré-carregamento (sobe a cada desistência: o que era da vez antiga não entra). */
let preloadGen = 0;
export const preloadTurn = () => preloadGen;
/** Versão 1.1.1: tira da fila o que o pré-carregamento do provador ainda não desenhou. */
export function dropPreload() {
  preloaded = null;
  preloadGen += 1;
  cancel('pre-provador');
}

/**
 * O espelho: devolve { code, front, frontSS, upper, legs, sideSS, stale, faceFor } para o estado
 * `st`, a vista e o humor. `faceFor(humor)` é o busto com a cara do momento, pronto para pintar;
 * `stale`: o que está no espelho ainda é do personagem de antes (o novo vem desenhando).
 */
export function useMirror(st, view, mood) {
  // (só o que aparece no desenho: trocar a parede, ou a cor do chapéu de quem está sem, não desenha de novo)
  const code = lookKeyOf(specOf(st));
  const [out, setOut] = useState({ code: null, front: null, frontSS: 0, upper: null, legs: null, sideSS: 0, sideHint: null, moods: {} });
  // enquanto o provador está aberto, os quadros de fundo (os personagens da mesa) esperam
  useEffect(() => {
    pauseBackground(true);
    return () => {
      // versão 1.1.1: saiu do provador: as amostras de antemão que sobraram saem da fila (antes
      // continuavam na frente e o seu personagem, e os da mesa, esperavam minutos para aparecer)
      dropPreload();
      pauseBackground(false);
    };
  }, []);

  // o busto: rápido, depois fino (só a cor mudou: já o fino, repintado na hora)
  useEffect(() => {
    // versão 1.1.1: mudou o personagem: as amostras de antemão (do sorteado) não servem mais
    if (preloaded && preloaded !== code) dropPreload();
    const owner = `espelho:${code}`;
    const spec = specOf(st);
    let alive = true;
    // (mudou o personagem, a limpeza deste efeito desliga `alive`)
    const ok = () => alive;
    const q = { spec, view: 'front', region: REG_FRONT };
    const land = (img, ss) => setOut((o) => (o.code === code ? { ...o, front: img, frontSS: ss } : { ...o, code, front: img, frontSS: ss, moods: {}, sideSS: 0 }));
    // (só a cor mudou: o fino sai repintado, na frente de tudo)
    const recolor = hasShape({ ...q, ss: 2 });
    (recolor ? Promise.resolve(null) : renderView({ ...q, ss: 1 }, { split: true, prio: 10, owner }))
      .then((img) => {
        if (!ok()) return null;
        if (img) land(img, 1);
        return renderView({ ...q, ss: 2 }, { split: true, prio: recolor ? 10 : 6, owner });
      })
      .then((img) => {
        if (img && ok()) land(img, 2);
      })
      .catch(quiet);
    return () => {
      alive = false;
      cancel(owner);
    };
    // (o estado inteiro está no código)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // sentado de lado (só quando olham para ele)
  useEffect(() => {
    if (view !== 'side') return undefined;
    const owner = `lado:${code}`;
    const spec = specOf(st);
    let alive = true;
    const ok = () => alive;
    const both = (ss, prio) => Promise.all([renderView({ spec, view: 'upper', ss, region: REG_UPPER }, { split: true, prio, owner }), renderView({ spec, view: 'legs', ss, region: REG_LEGS }, { split: true, prio: prio - 0.3, owner })]);
    const recolor = hasShape({ spec, view: 'upper', ss: 2, region: REG_UPPER }) && hasShape({ spec, view: 'legs', ss: 2, region: REG_LEGS });
    (recolor ? Promise.resolve(null) : both(1, 9))
      .then((r) => {
        if (!ok()) return null;
        if (r) setOut((o) => ({ ...o, upper: r[0], legs: r[1], sideSS: 1, sideHint: null }));
        return both(2, recolor ? 9 : 5);
      })
      .then((r) => {
        if (!r || !ok()) return;
        setOut((o) => ({ ...o, upper: r[0], legs: r[1], sideSS: 2, sideHint: null }));
      })
      .catch(quiet);
    return () => {
      alive = false;
      cancel(owner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, view]);

  // a cara do momento (e o piscar, quando o busto fino chega)
  useEffect(() => {
    if (!out.front || out.code !== code) return undefined;
    const want = mood !== 'idle' ? [mood] : out.frontSS === 2 ? ['blink'] : [];
    const missing = want.filter((m) => !out.moods[m]);
    if (!missing.length) return undefined;
    const owner = `cara:${code}`;
    const spec = specOf(st);
    let alive = true;
    for (const m of missing) {
      const fast = m !== 'blink' && !hasShape({ spec, view: 'front', mood: m, ss: 2, region: FACE_F });
      (fast ? renderView({ spec, view: 'front', mood: m, ss: 1, region: FACE_F }, { split: true, prio: 9.5, owner }) : Promise.resolve(null))
        .then((img) => {
          if (img && alive) setOut((o) => ({ ...o, moods: { ...o.moods, [m]: { img, ss: 1 } } }));
          // (o piscar fica atrás das amostras, mas na frente dos quadros de fundo, que esperam)
          return renderView({ spec, view: 'front', mood: m, ss: 2, region: FACE_F }, { split: true, prio: fast ? 5.5 : 4.5, owner });
        })
        .then((img) => {
          if (img && alive) setOut((o) => ({ ...o, moods: { ...o.moods, [m]: { img, ss: 2 } } }));
        })
        .catch(quiet);
    }
    return () => {
      alive = false;
      cancel(owner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, mood, out.front, out.frontSS]);

  const faceFor = (m) => {
    if (!out.front) return null;
    const md = out.moods[m];
    return md ? patchRegion(out.front, md.img, FW, FACE_F) : out.front;
  };
  /**
   * Escolheu uma amostra: o espelho já mostra o recorte dela (`img`, o quadro da amostra, só no
   * recorte `crop`) por cima do que mostra agora (o busto, ou `base`, sentado de lado), enquanto o
   * personagem novo `next` desenha inteiro.
   */
  const hint = (next, img, crop, side = null) => {
    if (!img) return;
    const look = lookKeyOf(specOf(next));
    if (side) setOut((o) => ({ ...o, code: look, sideHint: patchRegion(side, img, SW, crop), sideSS: 0, frontSS: Math.min(o.frontSS, 1), moods: {} }));
    else setOut((o) => (o.front ? { ...o, code: look, front: patchRegion(o.front, img, FW, crop), frontSS: 1, moods: {}, sideSS: 0, sideHint: null } : o));
  };
  return { ...out, stale: out.code !== code, faceFor, hint };
}

/**
 * As amostras de uma parte: `items` = [{ id, group, st, crop, view }] (o personagem com a opção
 * trocada; `view` 'front', 'side' ou 'legs') → { img: { [id]: o quadro inteiro com o recorte
 * desenhado, ou null enquanto desenha }, exact: { [id]: a amostra já é a deste personagem } }.
 * Trocou só a cor, a amostra de antes fica até a nova chegar (num instante).
 */
/**
 * Versão 4.1: desenha de antemão as amostras `items` (o pré-carregamento do provador na primeira
 * vez): cada uma vai para a mesma memória das amostras, e `onEach` conta as que ficaram prontas.
 */
export function preloadThumbs(items, prio = 3, onEach = () => {}, turn = preloadGen) {
  // (o provador já fechou, ou o personagem mudou: essas amostras não servem mais)
  if (turn !== preloadGen) return Promise.resolve([]);
  return Promise.all(
    items.map((it, i) => {
      const k = thumbKey(it);
      if (THUMBS.has(k)) {
        onEach();
        return null;
      }
      return thumbJob(it, prio - i * 0.001, 'pre-provador')
        .then((img) => {
          remember(k, img);
          LAST.set(slotOf(it), { shape: shapeKeyOf(specOf(it.st)), img });
        })
        .catch(quiet)
        .finally(onEach);
    }),
  );
}

/** Versão 4.1: o busto do espelho desenhado de antemão (o provador abre já com ele, fino). */
export function preloadMirror(st, prio = 7) {
  const spec = specOf(st);
  preloaded = lookKeyOf(spec);
  const q = { spec, view: 'front', region: REG_FRONT };
  const turn = preloadGen;
  return renderView({ ...q, ss: 1 }, { split: true, prio, owner: 'pre-provador' })
    .then(() => (turn === preloadGen ? renderView({ ...q, ss: 2 }, { split: true, prio: prio - 1, owner: 'pre-provador' }) : null))
    .catch(quiet);
}

const thumbKey = (it) => `${lookKeyOf(specOf(it.st))}@${it.view ?? 'front'}@${it.crop.join(',')}`;
const slotOf = (it) => `${it.group}:${it.id}@${it.view ?? 'front'}`;
export function useThumbs(items) {
  const [, setTick] = useState(0);
  const sig = items.map((it) => `${it.id}=${thumbKey(it)}`).join('|');
  useEffect(() => {
    const owner = `amostras:${sig}`;
    let alive = true;
    items.forEach((it, i) => {
      const k = thumbKey(it);
      const shape = shapeKeyOf(specOf(it.st));
      if (THUMBS.has(k)) {
        LAST.set(slotOf(it), { shape, img: THUMBS.get(k) });
        return;
      }
      thumbJob(it, 8 - i * 0.01, owner)
        .then((img) => {
          remember(k, img);
          LAST.set(slotOf(it), { shape, img });
          if (alive) setTick((t) => t + 1);
        })
        .catch(quiet);
    });
    return () => {
      alive = false;
      cancel(owner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  const img = {};
  const exact = {};
  for (const it of items) {
    const done = THUMBS.get(thumbKey(it));
    exact[it.id] = Boolean(done);
    if (done) {
      img[it.id] = done;
      continue;
    }
    // a de antes, se a forma é a mesma (só a cor muda): nada pisca
    const last = LAST.get(slotOf(it));
    img[it.id] = last && last.shape === shapeKeyOf(specOf(it.st)) ? last.img : null;
  }
  return { img, exact };
}

export { FW, FH, SW, SH };
