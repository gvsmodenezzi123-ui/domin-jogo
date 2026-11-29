/**
 * Versão 4.0: quem abre o provador (o perfil, o saguão...) chama `openCreator()`; o CreatorHost
 * (no App, por cima de tudo) mostra e, no PRONTO, guarda o personagem na conta.
 */
import { useSyncExternalStore } from 'react';

let open = false;
const subs = new Set();
const emit = () => subs.forEach((fn) => fn());

export function openCreator() {
  open = true;
  emit();
}
export function closeCreator() {
  open = false;
  emit();
}
const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const useCreatorOpen = () => useSyncExternalStore(subscribe, () => open, () => false);
