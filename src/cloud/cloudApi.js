import { CLOUD_KEY, CLOUD_URL, cloudApiOverride } from './cloudConfig.js';

/**
 * Versão 4.1: a conversa com o servidor (Supabase), só com fetch (sem biblioteca). O login é por
 * e-mail com código (funciona igual no site, no app Android e no iPhone); o save fica numa linha
 * só por jogador, com `rev` para ninguém sobrescrever o do outro aparelho sem saber.
 *
 * Cada função devolve { ok: true, ... } ou { ok: false, reason, message?, wait? }.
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

const real = {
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
    const rows = await call(`/rest/v1/saves?user_id=eq.${encodeURIComponent(uid)}&select=data,rev,updated_at`, { token: at });
    const row = Array.isArray(rows) ? rows[0] : null;
    return row ? { data: row.data, rev: Number(row.rev), at: Date.parse(row.updated_at) || 0 } : null;
  },
  /** Grava por cima da `rev` que o aparelho conhece (0 = primeira vez). Outra rev lá = conflito. */
  async putSave(at, uid, data, rev) {
    if (!rev) {
      const rows = await call('/rest/v1/saves', { method: 'POST', token: at, prefer: 'return=representation', body: { user_id: uid, data, rev: 1 } });
      return { rev: 1, at: Date.parse(rows?.[0]?.updated_at) || Date.now() };
    }
    const rows = await call(`/rest/v1/saves?user_id=eq.${encodeURIComponent(uid)}&rev=eq.${rev}`, {
      method: 'PATCH',
      token: at,
      prefer: 'return=representation',
      body: { data, rev: rev + 1, updated_at: new Date().toISOString() },
    });
    if (!Array.isArray(rows) || !rows.length) throw new CloudError('conflict');
    return { rev: rev + 1, at: Date.parse(rows[0].updated_at) || Date.now() };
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
