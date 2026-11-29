/**
 * Versão 3.5: o código do painel DEV. Só o hash (FNV-1a de 32 bits, sem diferenciar maiúsculas
 * e ignorando espaços nas pontas) fica no código do jogo, não a palavra.
 */
const DEV_CODE_HASH = '8eab8afa';

export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (const ch of text) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const devCodeOk = (text) => fnv1a(String(text ?? '').trim().toLowerCase()) === DEV_CODE_HASH;
