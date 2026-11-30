/**
 * Versão 4.0: os pedidos de desenho do personagem do criador, num lugar só: quem chama é o ajudante
 * (renderWorker.js) e, num aparelho que não abre ajudante, a própria página (charRender.js).
 * Cada pedido devolve { out, transfer } (o que vai de volta e o que pode ir sem cópia).
 */
import { FH, FW, GESTURE_FACE, SH, SW, customParams, deltaFrame, finishBands, fullFrame, maskFrame, patchImage, recolorImage, renderImage, renderRows, spotsOf, viewCfg } from '../../tools/volume/custom.mjs';
import { frontGesture, frontRaise } from '../../tools/volume/gestures.mjs';

/** As imagens de referência de um personagem (para os emotes), guardadas entre um pedido e outro. */
const CTX = new Map();
const dims = (view) => (view === 'front' ? [FW, FH] : [SW, SH]);
/** O que vai de volta sem cópia: a imagem e, com `keepPx`, os tons guardados. */
const sendable = (res) => (res.px ? [res.img.buffer, res.px.mat.buffer, res.px.tone.buffer, res.px.z.buffer] : [res.buffer]);

/** O recorte do emote de frente: de uma mão só, a metade de cá basta (a risada leva o rosto junto). */
function frontRegion(g) {
  const pose = g.raise != null ? frontRaise(g.id, g.raise) : frontGesture(g.id, g.f ?? 0);
  const oneHand = pose && pose.arms.every((a) => a.s === 1);
  return oneHand ? [g.id === 'risada' ? 40 : 76, 20, FW, FH] : null;
}

function frame(job) {
  const [W, H] = dims(job.view);
  const ctx = job.cid ? CTX.get(job.cid) : null;
  const pick = (name) => (typeof name === 'string' ? ctx?.[name] : name);
  const region = job.region === 'auto' ? (job.gesture && job.view === 'front' ? frontRegion(job.gesture) : null) : job.region;
  const mood = job.gesture ? GESTURE_FACE[job.gesture.id] : job.mood;
  let img = renderImage(job.spec, job.view, mood, job.ss, region, job.gesture);
  const base = pick(job.patchBase);
  if (region && base) img = patchImage(base, img, W, region);
  const out = {};
  if (job.enc === 'full') out.frame = fullFrame(img, W, H);
  else if (job.enc === 'delta') out.frame = deltaFrame(pick(job.base), img, W, H);
  else if (job.enc === 'mask') out.frame = maskFrame(pick(job.top), pick(job.ref), img, W, H);
  if (job.keep) out.img = img;
  return out;
}

export function handle(type, job) {
  if (type === 'ctx') {
    if (job.images) CTX.set(job.cid, job.images);
    else CTX.delete(job.cid);
    if (CTX.size > 4) CTX.delete(CTX.keys().next().value);
    return { out: null, transfer: [] };
  }
  if (type === 'bands') {
    const P = customParams(job.spec);
    const { cfg } = viewCfg(P, job.view, job.mood, job.gesture);
    const out = renderRows(cfg, job.ss, job.i0, job.i1, job.j0, job.j1);
    return { out, transfer: [out.mat.buffer, out.lit.buffer, out.z.buffer, out.spec.buffer] };
  }
  if (type === 'finish') {
    const out = finishBands(job.spec, job.view, job.mood, job.ss, job.bands, job.gesture, Boolean(job.keepPx));
    return { out, transfer: sendable(out) };
  }
  if (type === 'image') {
    const out = renderImage(job.spec, job.view, job.mood, job.ss, job.region, job.gesture, Boolean(job.keepPx));
    return { out, transfer: sendable(out) };
  }
  // só a cor mudou: pinta de novo os tons guardados, sem raios
  if (type === 'recolor') {
    const img = recolorImage(job.spec, job.view, job.mood, job.gesture, job.px);
    return { out: img, transfer: [img.buffer] };
  }
  if (type === 'frame') {
    const out = frame(job);
    return { out, transfer: out.img ? [out.img.buffer] : [] };
  }
  if (type === 'spots') return { out: spotsOf(job.spec), transfer: [] };
  // um quadro já desenhado (o espelho do criador) no formato do elenco
  if (type === 'encode') return { out: { frame: fullFrame(job.img, job.W, job.H) }, transfer: [] };
  throw new Error(`pedido desconhecido: ${type}`);
}
