/**
 * Versão 4.0: o que o espelho do provador mostra, desenhado pelos ajudantes (charRender.js): o busto
 * de frente (rápido, depois fino), sentado de lado quando pedem, a cara do momento (os humores) e
 * as amostras de cada parte. Mudou o personagem, o que ainda estava na fila para o anterior sai.
 */
import { useEffect, useState } from 'react';
import { castSeated } from '../components/art/castHD.js';
import { FACE_F, FH, FW, SH, SW, cancel, isCancel, pauseBackground, renderView } from './charRender.js';
import { figureCodeOf, specOf } from './charModel.js';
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

/** O desenho de uma amostra: o busto de frente, só as pernas ou sentado de lado (na cadeira). */
function thumbJob(it, prio, owner) {
  const spec = specOf(it.st);
  const view = it.view ?? 'front';
  if (view === 'front') return renderView({ spec, view, ss: 1, region: it.crop }, { prio, owner });
  if (view === 'legs') return renderView({ spec, view, ss: 1, region: it.crop }, { prio, owner }).then((legs) => sideFigure(legs, null));
  const lg = inter(it.crop, REG_LEGS);
  const up = inter(it.crop, REG_UPPER);
  return Promise.all([lg ? renderView({ spec, view: 'legs', ss: 1, region: lg }, { prio, owner }) : null, up ? renderView({ spec, view: 'upper', ss: 1, region: up }, { prio, owner }) : null]).then(([legs, upper]) => sideFigure(legs, upper));
}

/** As amostras já desenhadas (a chave é a ficha, a vista e o recorte). */
const THUMBS = new Map();
const remember = (k, v) => {
  THUMBS.set(k, v);
  if (THUMBS.size > 240) THUMBS.delete(THUMBS.keys().next().value);
};
const quiet = (err) => {
  if (!isCancel(err)) console.warn('provador', err);
};

/**
 * O espelho: devolve { code, front, frontSS, upper, legs, sideSS, stale, faceFor } para o estado
 * `st`, a vista e o humor. `faceFor(humor)` é o busto com a cara do momento, pronto para pintar;
 * `stale`: o que está no espelho ainda é do personagem de antes (o novo vem desenhando).
 */
export function useMirror(st, view, mood) {
  // (o fundo não entra: trocar a parede não desenha o personagem de novo)
  const code = figureCodeOf(st);
  const [out, setOut] = useState({ code: null, front: null, frontSS: 0, upper: null, legs: null, sideSS: 0, moods: {} });
  // enquanto o provador está aberto, os quadros de fundo (os personagens da mesa) esperam
  useEffect(() => {
    pauseBackground(true);
    return () => pauseBackground(false);
  }, []);

  // o busto: rápido, depois fino
  useEffect(() => {
    const owner = `espelho:${code}`;
    const spec = specOf(st);
    let alive = true;
    // (mudou o personagem, a limpeza deste efeito desliga `alive`)
    const ok = () => alive;
    renderView({ spec, view: 'front', ss: 1, region: REG_FRONT }, { split: true, prio: 10, owner })
      .then((img) => {
        if (!ok()) return null;
        setOut((o) => ({ ...o, code, front: img, frontSS: 1, moods: {}, ...(o.code !== code ? { upper: null, legs: null, sideSS: 0 } : {}) }));
        return renderView({ spec, view: 'front', ss: 2, region: REG_FRONT }, { split: true, prio: 6, owner });
      })
      .then((img) => {
        if (!img || !ok()) return;
        setOut((o) => ({ ...o, front: img, frontSS: 2 }));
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
    both(1, 9)
      .then(([upper, legs]) => {
        if (!ok()) return null;
        setOut((o) => ({ ...o, upper, legs, sideSS: 1 }));
        return both(2, 5);
      })
      .then((r) => {
        if (!r || !ok()) return;
        setOut((o) => ({ ...o, upper: r[0], legs: r[1], sideSS: 2 }));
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
      const fast = m !== 'blink';
      (fast ? renderView({ spec, view: 'front', mood: m, ss: 1, region: FACE_F }, { split: true, prio: 9.5, owner }) : Promise.resolve(null))
        .then((img) => {
          if (img && alive) setOut((o) => ({ ...o, moods: { ...o.moods, [m]: { img, ss: 1 } } }));
          return renderView({ spec, view: 'front', mood: m, ss: 2, region: FACE_F }, { split: true, prio: fast ? 5.5 : 3.5, owner });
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
  return { ...out, stale: out.code !== code, faceFor };
}

/**
 * As amostras de uma parte: `items` = [{ id, st, crop, view }] (o personagem com a opção trocada;
 * `view` 'front', 'side' ou 'legs') → { [id]: o quadro inteiro com o recorte desenhado, ou null
 * enquanto desenha }.
 */
const thumbKey = (it) => `${figureCodeOf(it.st)}@${it.view ?? 'front'}@${it.crop.join(',')}`;
export function useThumbs(items) {
  const [, setTick] = useState(0);
  const sig = items.map((it) => `${it.id}=${thumbKey(it)}`).join('|');
  useEffect(() => {
    const owner = `amostras:${sig}`;
    let alive = true;
    items.forEach((it, i) => {
      const k = thumbKey(it);
      if (THUMBS.has(k)) return;
      thumbJob(it, 8 - i * 0.01, owner)
        .then((img) => {
          remember(k, img);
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
  const out = {};
  for (const it of items) out[it.id] = THUMBS.get(thumbKey(it)) ?? null;
  return out;
}

export { FW, FH, SW, SH };
