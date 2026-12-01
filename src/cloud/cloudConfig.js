/**
 * Versão 4.1: a conta na nuvem (Supabase). O endereço e a chave PÚBLICA do projeto (a anon /
 * publishable: pode ficar no código, quem protege os dados é a regra de cada linha no banco, veja
 * supabase/schema.sql). Vazio = a conta na nuvem ainda não existe e o botão diz "em breve".
 */
export const CLOUD_URL = '';
export const CLOUD_KEY = '';

/** Os testes e as prévias trocam o servidor por um de mentira (globalThis.__BUX_CLOUD__). */
export function cloudApiOverride() {
  return globalThis.__BUX_CLOUD__ ?? null;
}

export function cloudConfigured() {
  return Boolean(cloudApiOverride() || (CLOUD_URL && CLOUD_KEY));
}
