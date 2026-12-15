/**
 * Versão 4.1: o pré-carregamento do provador na primeira vez. Enquanto o Tio Zé recebe a pessoa no
 * salão, o personagem sorteado já vai sendo desenhado: o busto do espelho e as amostras de todas as
 * peças (as da primeira página de cada parte na frente da fila). Ao entrar no provador, se ainda
 * falta algo, uma barra curta espera (no máximo alguns segundos) e tudo já abre pronto.
 */
import { OPT, applyPatch } from './charModel.js';
import { CATS, CROP, CROP_VIEW, PER_PAGE } from './creatorParts.js';
import { preloadMirror, preloadThumbs, preloadTurn } from './useCreatorRender.js';

/** As amostras de todas as partes para o personagem `st` (como o provador pede): [primeiras, resto]. */
export function creatorItems(st) {
  const first = [];
  const rest = [];
  for (const cat of CATS)
    for (const part of cat.parts) {
      if (!part.tiles) continue;
      const key = part.tiles;
      const crop = CROP[part.crop];
      const view = CROP_VIEW[part.crop] ?? 'front';
      const bare = part.bare && st.chapeu !== 'none';
      OPT[key].forEach(([v], i) => {
        const it = { id: v, group: key, st: applyPatch(st, bare ? { [key]: v, chapeu: 'none' } : { [key]: v }), crop, view };
        (i < PER_PAGE ? first : rest).push(it);
      });
    }
  return [first, rest];
}

/**
 * Começa a desenhar o provador do personagem `st`. Devolve { progress(): 0..1, ready: Promise }
 * (`ready`: o espelho e a primeira página de amostras de cada parte prontos; o resto vem atrás).
 */
export function preloadCreator(st) {
  const [first, rest] = creatorItems(st);
  const total = first.length + 1;
  let done = 0;
  const tick = () => {
    done += 1;
  };
  const turn = preloadTurn();
  // (prioridade de frente, acima dos quadros de fundo: o provador abre já com elas)
  const ready = Promise.all([preloadMirror(st, 9).finally(tick), preloadThumbs(first, 7.5, tick, turn)]);
  // as páginas seguintes de cada parte vêm logo atrás (o provador já pode abrir); versão 1.1.1:
  // só se o provador ainda está nesse personagem (antes, ao sair do provador, a desistência soltava
  // o `ready` e as centenas de amostras entravam na fila depois dela, na frente do seu personagem)
  ready.then(() => preloadThumbs(rest, 5, undefined, turn));
  return { progress: () => Math.min(1, done / total), ready };
}
