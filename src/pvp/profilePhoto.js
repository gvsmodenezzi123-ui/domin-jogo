/**
 * Versão 3.3: a foto do perfil. A pessoa importa uma foto do aparelho; ela é recortada no
 * quadrado do meio. Sem foto, o perfil segue com o retrato do personagem escolhido.
 *
 * Versão 3.8: a foto ficou com mais qualidade (192×192, sem o efeito de pixel) e passou a ir para
 * a mesa online: os outros jogadores veem a sua foto (numa cópia menor, 96×96, para a conexão
 * aguentar). Quem tem foto escolhe o que usar, FOTO ou PERSONAGEM (no perfil e na sala de
 * espera); acabou o personagem sorteado.
 */
import { useSyncExternalStore } from 'react';

export const PHOTO_KEY = 'buxaria:online:foto';
export const NET_PHOTO_KEY = 'buxaria:online:foto-rede';
export const PHOTO_USE_KEY = 'buxaria:online:foto-uso';
// versão 4.1: 128×128 e no máximo ~20 KB (a foto vai no save, no backup e na nuvem); a de 192 que
// já estava guardada continua valendo (o limite de leitura segue o antigo)
export const PHOTO_SIZE = 128;
export const NET_PHOTO_SIZE = 96;
const MAX_LEN = 160000;
/** O teto da foto nova (o texto da data URL: ~20 KB de JPEG). */
export const NEW_PHOTO_MAX_LEN = 27000;
export const NET_MAX_LEN = 16000;

const listeners = new Set();
let photo;
let netPhoto;
let useMode;

const isPhoto = (v, max = MAX_LEN) => typeof v === 'string' && v.startsWith('data:image/') && v.length <= max;
/** A foto que chegou pela rede: só JPEG em data URL, pequena. */
export const isNetPhoto = (v) => typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') && v.length <= NET_MAX_LEN;

function read(key, max) {
  try {
    const v = globalThis.localStorage?.getItem(key);
    return isPhoto(v, max) ? v : null;
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value) globalThis.localStorage?.setItem(key, value);
    else globalThis.localStorage?.removeItem(key);
  } catch {
    /* sem storage: vale até fechar o jogo */
  }
}
function load() {
  if (photo !== undefined) return;
  photo = read(PHOTO_KEY, MAX_LEN);
  netPhoto = read(NET_PHOTO_KEY, NET_MAX_LEN);
  try {
    useMode = globalThis.localStorage?.getItem(PHOTO_USE_KEY) === 'personagem' ? 'personagem' : 'foto';
  } catch {
    useMode = 'foto';
  }
}
const emit = () => {
  for (const fn of listeners) fn();
};

/** A foto guardada (tenha ou não sido escolhida para usar). */
export function getRawPhoto() {
  load();
  return photo;
}
/** O que está em uso: 'foto' ou 'personagem' (sem foto, sempre personagem). */
export function getPhotoUse() {
  load();
  return photo ? useMode : 'personagem';
}
/** A foto em uso (null quando escolheu o personagem ou não tem foto). */
export const getPhoto = () => (getPhotoUse() === 'foto' ? getRawPhoto() : null);
/** A cópia pequena que vai pela rede (só quando a foto está em uso). */
export function getNetPhoto() {
  load();
  return getPhotoUse() === 'foto' && isNetPhoto(netPhoto) ? netPhoto : null;
}

export function setPhotoUse(mode) {
  load();
  useMode = mode === 'personagem' ? 'personagem' : 'foto';
  try {
    globalThis.localStorage?.setItem(PHOTO_USE_KEY, useMode);
  } catch {
    /* sem storage */
  }
  emit();
}

export function subscribePhoto(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** A foto em uso (para os retratos do jogador: canto da tela, loja, desafios...). */
export const usePhoto = () => useSyncExternalStore(subscribePhoto, getPhoto, getPhoto);
/** A foto guardada, mesmo se estiver usando o personagem (para o perfil e a sala de espera). */
export const useRawPhoto = () => useSyncExternalStore(subscribePhoto, getRawPhoto, getRawPhoto);
export const usePhotoUse = () => useSyncExternalStore(subscribePhoto, getPhotoUse, getPhotoUse);

export function clearPhoto() {
  load();
  photo = null;
  netPhoto = null;
  write(PHOTO_KEY, null);
  write(NET_PHOTO_KEY, null);
  emit();
}

/** Guarda uma foto já pronta (data URLs); devolve se ela valeu. */
export function savePhoto(dataUrl, netUrl = null) {
  if (!isPhoto(dataUrl)) return false;
  load();
  photo = dataUrl;
  netPhoto = isNetPhoto(netUrl) ? netUrl : null;
  useMode = 'foto';
  write(PHOTO_KEY, photo);
  write(NET_PHOTO_KEY, netPhoto);
  try {
    globalThis.localStorage?.setItem(PHOTO_USE_KEY, 'foto');
  } catch {
    /* sem storage */
  }
  emit();
  return true;
}

function squareTo(img, size, quality) {
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', quality);
}

/** Abre o arquivo escolhido, recorta o quadrado do meio e faz as duas cópias (128 e 96). */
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
    if (!Math.min(img.naturalWidth, img.naturalHeight)) throw new Error('decode');
    let big = squareTo(img, PHOTO_SIZE, 0.86);
    for (const q of [0.75, 0.6, 0.45]) if (big.length > NEW_PHOTO_MAX_LEN) big = squareTo(img, PHOTO_SIZE, q);
    let small = squareTo(img, NET_PHOTO_SIZE, 0.82);
    if (!isNetPhoto(small)) small = squareTo(img, NET_PHOTO_SIZE, 0.6);
    if (!savePhoto(big, small)) throw new Error('size');
    return big;
  } finally {
    URL.revokeObjectURL(url);
  }
}
