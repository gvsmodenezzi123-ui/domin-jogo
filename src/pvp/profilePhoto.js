/**
 * Versão 3.3: a foto do perfil. A pessoa importa uma foto do aparelho; ela é recortada no
 * quadrado do meio e reduzida para 64×64 (JPEG pequeno, mostrado em pixel como o resto do
 * jogo) e fica SÓ neste aparelho: nunca vai pela rede. Sem foto, o perfil segue com o retrato do
 * personagem escolhido. Com foto, na mesa online você aparece como um personagem sorteado (um por
 * abertura do jogo), porque a foto não sai do aparelho.
 */
import { useSyncExternalStore } from 'react';
import { TABLE_FACES } from '../table/seats.js';

export const PHOTO_KEY = 'buxaria:online:foto';
export const PHOTO_SIZE = 64;
const MAX_LEN = 60000; // um data URL de JPEG 64×64 fica bem abaixo disso

let current;
const listeners = new Set();

const isPhoto = (v) => typeof v === 'string' && v.startsWith('data:image/') && v.length <= MAX_LEN;

function read() {
  try {
    const v = globalThis.localStorage?.getItem(PHOTO_KEY);
    return isPhoto(v) ? v : null;
  } catch {
    return null;
  }
}

export function getPhoto() {
  if (current === undefined) current = read();
  return current;
}

function set(next) {
  current = next;
  try {
    if (next) globalThis.localStorage?.setItem(PHOTO_KEY, next);
    else globalThis.localStorage?.removeItem(PHOTO_KEY);
  } catch {
    /* sem storage: vale até fechar o jogo */
  }
  for (const fn of listeners) fn();
}

export function subscribePhoto(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const usePhoto = () => useSyncExternalStore(subscribePhoto, getPhoto, getPhoto);

export const clearPhoto = () => set(null);

/** Guarda uma foto já pronta (data URL); devolve se ela valeu. */
export function savePhoto(dataUrl) {
  if (!isPhoto(dataUrl)) return false;
  set(dataUrl);
  return true;
}

/** Abre o arquivo escolhido, recorta o quadrado do meio e reduz para 64×64. */
export async function importPhoto(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('not-image');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => {
      const el = new Image();
      el.onload = () => ok(el);
      el.onerror = () => fail(new Error('decode'));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error('decode');
    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_SIZE;
    canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    const data = canvas.toDataURL('image/jpeg', 0.86);
    if (!savePhoto(data)) throw new Error('size');
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// o personagem sorteado da mesa online (com foto): um por abertura do jogo
let drawn = null;
export function drawnFace() {
  if (!drawn) drawn = TABLE_FACES[Math.floor(Math.random() * TABLE_FACES.length)];
  return drawn;
}
/** Troca o sorteado (o ◀ ▶ da mesa, com foto, não mexe no personagem do perfil). */
export function setDrawnFace(face) {
  if (TABLE_FACES.includes(face)) drawn = face;
}
