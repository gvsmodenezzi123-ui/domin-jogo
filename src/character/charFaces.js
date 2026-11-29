/**
 * Versão 4.0: o rosto de quem aparece na mesa, no saguão e no duelo: o personagem do criador
 * dele (a chave no elenco, já registrada) ou, sem personagem (um bot, ou alguém numa versão
 * antiga), o rosto do elenco que veio junto.
 */
import { useEffect } from 'react';
import { prepareChar, registerChar } from './charRender.js';

export function faceOf(who, fallback = 'tioZe') {
  if (who?.char) {
    const key = registerChar(who.char);
    if (key) return key;
  }
  return who?.face ?? fallback;
}

/**
 * Pede os quadros dos personagens que vão aparecer: `list` = [{ char, parts }] (as partes como em
 * charRender.prepareChar). O que já está guardado no aparelho chega na hora.
 */
export function usePrepareChars(list, prio = 3) {
  const key = list.map((x) => `${x?.char ?? ''}:${(x?.parts ?? []).join('+')}`).join('|');
  useEffect(() => {
    for (const x of list) if (x?.char) prepareChar(x.char, x.parts ?? ['front'], prio);
    // (a lista muda junto com a chave)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, prio]);
}
