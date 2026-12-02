/**
 * Versão 4.1: a conta na nuvem (Supabase). O endereço e a chave PÚBLICA do projeto (a anon /
 * publishable: pode ficar no código, quem protege os dados é a regra de cada linha no banco, veja
 * supabase/schema.sql). Vazio = a conta na nuvem ainda não existe e o botão diz "em breve".
 */
export const CLOUD_URL = 'https://umyqyltlzwazxsxpmvjk.supabase.co';
export const CLOUD_KEY = 'sb_publishable_eOAmSiS1BxM5InP4_PnxkQ_buvzwubz';

/**
 * Enquanto o e-mail do Supabase for o de teste (só manda para a equipe do projeto, 2 por hora), o
 * botão só aparece com o modo dev ligado. Depois do SMTP próprio (Brevo), vira true para todos.
 */
export const CLOUD_PUBLIC = false;

/** Os testes e as prévias trocam o servidor por um de mentira (globalThis.__BUX_CLOUD__). */
export function cloudApiOverride() {
  return globalThis.__BUX_CLOUD__ ?? null;
}

/** O botão CONTA NA NUVEM aparece? (para todos, ou só no modo dev enquanto testa). */
export function cloudVisible() {
  if (cloudApiOverride() || CLOUD_PUBLIC) return true;
  try {
    return globalThis.localStorage?.getItem('buxaria:dev:codigo') === '1';
  } catch {
    return false;
  }
}

export function cloudConfigured() {
  return Boolean(cloudApiOverride() || (CLOUD_URL && CLOUD_KEY));
}
