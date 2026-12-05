/**
 * Versão 4.0: as medidas dos quadros do personagem do criador (as mesmas do elenco: o busto de
 * 176 × 168 e sentado de lado 240 × 328), os recortes do rosto e dos emotes e os emotes
 * (tools/volume/gestures.mjs: quantos quadros cada um tem e o rosto de baixo). À parte dos
 * ajudantes (charRender.js), para quem só precisa das contas.
 */
export const FW = 176;
export const FH = 168;
export const SW = 240;
export const SH = 328;
export const FACE_F = [44, 26, 136, 118];
export const FACE_S = [62, 34, 136, 118];
export const GEST_S = [20, 40, 200, 250];
export const GESTURE_N = { joinha: 2, negativo: 2, dedo: 2, aceno: 3, palmas: 3, calma: 4, risada: 2 };
export const GESTURE_BASE = { joinha: 'smug', negativo: 'smug', dedo: 'smug', aceno: 'idle', palmas: 'smug', calma: 'idle', risada: 'idle' };
/** Muda quando o motor muda: os quadros guardados com outro número são feitos de novo. */
export const CHAR_ENGINE = 2;
