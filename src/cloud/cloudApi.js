import { CLOUD_KEY, CLOUD_URL, cloudApiOverride } from './cloudConfig.js';

/**
 * Versão 4.1: a conversa com o servidor (Supabase), só com fetch (sem biblioteca). Cada aparelho
 * entra sozinho com uma conta anônima (sem e-mail, sem senha); o save fica numa linha só por
 * jogador, com `rev` para ninguém sobrescrever o do outro aparelho sem saber, e com o CÓDIGO DO
 * SAVE, que leva o progresso para outro aparelho (`claim_save`). O login por e-mail continua aqui
 * para quando o envio de e-mail do projeto estiver funcionando.
 *
 * Erros saem como CloudError { reason: offline | wait | auth | badCode | conflict | disabled | server }.
 */

class CloudError extends Error {
  constructor(reason, message, extra = {}) {
    super(message || reason);
    this.reason = reason;
    Object.assign(this, extra);
  }
}

function parseJson(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

async function call(path, { method = 'GET', token, body, prefer } = {}) {
  const headers = { apikey: CLOUD_KEY, 'Content-Type': 'application/json' };
  // a chave publishable (sb_publishable_…) vai só no apikey; o Bearer é o crachá do jogador logado
  if (token) headers.Authorization = `Bearer ${token}`;
  if (prefer) headers.Prefer = prefer;
  let res;
  try {
    res = await fetch(`${CLOUD_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new CloudError('offline');
  }
  const text = await res.text();
  const data = parseJson(text);
  if (res.ok) return data;
  const msg = String(data?.msg ?? data?.message ?? data?.error_description ?? data?.error ?? '');
  if (res.status === 429 || /only request this after|rate limit/i.test(msg)) {
    const wait = Number(/after (\d+) seconds?/i.exec(msg)?.[1]) || 60;
    throw new CloudError('wait', msg, { wait });
  }
  if (res.status === 401 || res.status === 403) {
    if (/otp|token has expired|invalid/i.test(msg) && path.startsWith('/auth/v1/verify')) throw new CloudError('badCode', msg);
    throw new CloudError('auth', msg);
  }
  if (res.status === 409) throw new CloudError('conflict', msg);
  if (/anonymous sign-?ins are disabled|signups not allowed/i.test(msg)) throw new CloudError('disabled', msg);
  throw new CloudError('server', msg || `HTTP ${res.status}`);
}

function session(d) {
  return {
    at: d.access_token,
    rt: d.refresh_token,
    exp: Math.floor(Date.now() / 1000) + Number(d.expires_in || 3600),
    uid: d.user?.id,
    email: d.user?.email,
  };
}

/** O código do save como o jogo mostra: 16 letras e números em 4 grupos. */
export function cleanCode(code) {
  return String(code ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

const real = {
  /** Conta anônima: o aparelho entra sozinho (o projeto precisa ter "Anonymous sign-ins" ligado). */
  async signInAnon() {
    return session(await call('/auth/v1/signup', { method: 'POST', body: { data: {} } }));
  },
  async sendCode(email) {
    await call('/auth/v1/otp', { method: 'POST', body: { email, create_user: true } });
  },
  async verify(email, code) {
    try {
      return session(await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: code } }));
    } catch (e) {
      // o Supabase responde 400/403 para código errado ou vencido
      if (e.reason === 'server' || e.reason === 'auth') throw new CloudError('badCode', e.message);
      throw e;
    }
  },
  async refresh(rt) {
    return session(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt } }));
  },
  async logout(at) {
    await call('/auth/v1/logout', { method: 'POST', token: at }).catch(() => {});
  },
  async getSave(at, uid) {
    const rows = await call(`/rest/v1/saves?user_id=eq.${encodeURIComponent(uid)}&select=data,rev,updated_at,code`, { token: at });
    const row = Array.isArray(rows) ? rows[0] : null;
    return row ? { data: row.data, rev: Number(row.rev), at: Date.parse(row.updated_at) || 0, code: row.code ?? null } : null;
  },
  /** Grava por cima da `rev` que o aparelho conhece (0 = primeira vez). Outra rev lá = conflito. */
  async putSave(at, uid, data, rev) {
    if (!rev) {
      const rows = await call('/rest/v1/saves', { method: 'POST', token: at, prefer: 'return=representation', body: { user_id: uid, data, rev: 1 } });
      return { rev: 1, at: Date.parse(rows?.[0]?.updated_at) || Date.now(), code: rows?.[0]?.code ?? null };
    }
    const rows = await call(`/rest/v1/saves?user_id=eq.${encodeURIComponent(uid)}&rev=eq.${rev}`, {
      method: 'PATCH',
      token: at,
      prefer: 'return=representation',
      body: { data, rev: rev + 1, updated_at: new Date().toISOString() },
    });
    if (!Array.isArray(rows) || !rows.length) throw new CloudError('conflict');
    return { rev: rev + 1, at: Date.parse(rows[0].updated_at) || Date.now(), code: rows[0].code ?? null };
  },
  /** Traz para esta conta o save do código (ele sai da conta de lá). null = código que não existe. */
  async claimCode(at, code) {
    const r = await call('/rest/v1/rpc/claim_save', { method: 'POST', token: at, body: { p_code: cleanCode(code) } });
    return r && r.data ? { data: r.data, rev: Number(r.rev), at: Date.now(), code: r.code ?? cleanCode(code) } : null;
  },
  async deleteAccount(at) {
    await call('/rest/v1/rpc/delete_me', { method: 'POST', token: at, body: {} });
  },
};

/** O servidor em uso (o de verdade, ou o de mentira das prévias e dos testes). */
export function cloudApi() {
  return cloudApiOverride() ?? real;
}

export { CloudError };
