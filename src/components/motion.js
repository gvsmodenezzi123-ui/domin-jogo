/**
 * Animações reduzidas? Vale a opção do jogo (OPÇÕES → ANIMAÇÕES), não o ajuste
 * do aparelho: com "Reduzir Movimento" ligado no iPhone a mesa ficava parada
 * (lâmpada, voo das pedras). O App liga a classe `reduce-motion` no <html>.
 */
export function prefersReducedMotion() {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion');
}

/** Versão 1.1.1: o aparelho é Android (o site no Chrome dele ou o APK, que roda no WebView)? */
export function isAndroid() {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
}

/**
 * Versão 1.1.1: os gráficos leves valem agora? (a classe `gfx-lite` no <html>: o CSS tira as camadas
 * de mistura e de desfoque em tela cheia, a luz do shader e as partículas; os canvas da sala saem
 * menores; os personagens desenham com menos ajudantes ao mesmo tempo)
 */
export function liteGraphics() {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('gfx-lite');
}

/** Liga/desliga os gráficos leves (`auto`: só no Android). */
export function applyGraphics(mode = 'auto') {
  if (typeof document === 'undefined') return;
  const lite = mode === 'leve' || (mode !== 'completo' && isAndroid());
  document.documentElement.classList.toggle('gfx-lite', lite);
}

/** Liga/desliga as animações reduzidas na página inteira. */
export function applyReducedMotion(on) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('reduce-motion', Boolean(on));
}

/** Versão 2.20: o visual escolhido nas opções vira `data-ui` no <html> (o CSS do novo só vale com `novo`). */
export function applyVisual(visual) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.ui = visual === 'classico' ? 'classico' : 'novo';
  visualSubs.forEach((fn) => fn());
}

const visualSubs = new Set();
/** O visual atual ('novo' ou 'classico'), como está no <html>. */
export const currentVisual = () => (typeof document !== 'undefined' && document.documentElement.dataset.ui === 'classico' ? 'classico' : 'novo');
/** Avisa quem desenha diferente em cada visual (useVisual). */
export function subscribeVisual(fn) {
  visualSubs.add(fn);
  return () => visualSubs.delete(fn);
}
