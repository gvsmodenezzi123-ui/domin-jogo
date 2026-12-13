/**
 * Versão 1.1 (pacote de gameplay, frente impacto): as contas do odômetro do placar (Odometer.jsx).
 */
export const ODOMETER_MIN_MS = 350;
export const ODOMETER_MAX_MS = 600;
/** No máximo um tique a cada tanto (ms), e no máximo tantos por rolagem. */
export const TICK_GAP_MS = 38;
export const MAX_TICKS = 12;

/** Quanto dura a rolagem de `from` até `to` (ms, antes da velocidade da partida). */
export function odometerMs(from, to) {
  const d = Math.abs(to - from);
  if (!d) return 0;
  return Math.round(Math.min(ODOMETER_MAX_MS, ODOMETER_MIN_MS + Math.log2(d + 1) * 45));
}

/**
 * A posição da fita do dígito `k` (0 = unidade) para o valor contínuo `v`, de 0 a 10: a unidade
 * gira solta; as outras só andam quando a de baixo passa do 9 para o 0 (o "vai um" do odômetro).
 */
export function digitPosition(v, k) {
  const p = 10 ** k;
  const whole = Math.floor(v / p) % 10;
  if (k === 0) return v % 10;
  const below = v % p;
  const carry = Math.max(0, below - (p - 1));
  return whole + carry;
}

/** A coluna `k` é zero à esquerda? Some (e aparece aos poucos quando o "vai um" chega nela). */
export const leadOpacity = (v, k) => (k === 0 || v >= 10 ** k ? 1 : Math.min(1, Math.max(0, digitPosition(v, k))));

export const digitsOf = (n) => Math.max(1, String(Math.floor(Math.abs(n))).length);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
/**
 * O último valor mostrado de cada placar (`memo`): a caixa do HUD remonta quando a vez troca, e o
 * placar novo tem de rolar a partir do que estava na tela, não aparecer pronto.
 */
export const lastShown = new Map();
/** Esquece o placar `memo` (rodada nova: o Σ não rola a partir da rodada anterior). */
export const forgetOdometer = (memo) => lastShown.delete(memo);

