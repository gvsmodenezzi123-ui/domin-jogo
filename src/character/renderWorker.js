/**
 * Versão 4.0: o ajudante que desenha os personagens do criador (um por núcleo do aparelho, até
 * quatro). O motor é o mesmo do elenco (tools/volume, via custom.mjs); os pedidos estão em
 * renderJobs.js.
 */
import { handle } from './renderJobs.js';

self.onmessage = (e) => {
  const { id, type, job } = e.data;
  try {
    const { out, transfer } = handle(type, job);
    if (id != null) self.postMessage({ id, out }, transfer);
  } catch (err) {
    if (id != null) self.postMessage({ id, error: String(err?.message ?? err) });
  }
};
