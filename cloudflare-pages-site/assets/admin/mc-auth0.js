/* GDG SRU · Mission Control — Zero-Dependency Auth0 OAuth 2.0 + PKCE Client
 * Uses Web Crypto API (SHA-256 + base64url) so no external Auth0 CDN script is needed.
 * Tokens live in sessionStorage only and are cleared on sign-out or idle expiry.
 */
(() => {
  'use strict';

  const KEY_VERIFIER = 'mc_auth0_verifier';
  const KEY_STATE = 'mc_auth0_state';
  const KEY_SESSION = 'mc_auth0_session';

  function cfg() {
    const domain = String(window.AUTH0_DOMAIN || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const clientId = String(window.AUTH0_CLIENT_ID || '').trim();
    const audience = String(window.AUTH0_AUDIENCE || '').trim();
    return {
      domain,
      clientId,
      audience,
      redirectUri: `${location.origin}/admin/`,
      configured: !!(domain && clientId && !/YOUR[-_]/i.test(domain + clientId))
    };
  }

  function b64url(bytes) {
    let bin = '';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomStr(len = 48) {
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    return b64url(bytes);
  }

  async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return b64url(buf);
  }

  function decodeJwtPayload(token) {
    try {
      const part = String(token || '').split('.')[1];
      if (!part) return null;
      const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function readSession() {
    try {
      const raw = sessionStorage.getItem(KEY_SESSION);
      if (!raw) return null;
      const s = JSON.parse(raw);
      const token = s?.id_token || s?.access_token;
      if (!token) return null;
      const payload = decodeJwtPayload(token);
      if (!payload || (payload.exp && payload.exp * 1000 < Date.now() + 15000)) {
        sessionStorage.removeItem(KEY_SESSION);
        return null;
      }
      return { ...s, payload };
    } catch {
      return null;
    }
  }

  function saveSession(data) {
    try {
      sessionStorage.setItem(KEY_SESSION, JSON.stringify({
        access_token: data.access_token || '',
        id_token: data.id_token || '',
        token_type: data.token_type || 'Bearer',
        saved_at: Date.now()
      }));
    } catch {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(KEY_SESSION);
      sessionStorage.removeItem(KEY_VERIFIER);
      sessionStorage.removeItem(KEY_STATE);
    } catch {}
  }

  async function login() {
    const c = cfg();
    if (!c.configured) {
      throw new Error('Auth0 is not configured yet. Add AUTH0_DOMAIN and AUTH0_CLIENT_ID to config.js.');
    }
    const verifier = randomStr(48);
    const state = randomStr(24);
    const challenge = await sha256(verifier);
    sessionStorage.setItem(KEY_VERIFIER, verifier);
    sessionStorage.setItem(KEY_STATE, state);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: c.clientId,
      redirect_uri: c.redirectUri,
      scope: 'openid profile email',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
      prompt: 'select_account'
    });
    if (c.audience) params.set('audience', c.audience);
    location.assign(`https://${c.domain}/authorize?${params.toString()}`);
  }

  async function handleCallback() {
    const params = new URLSearchParams(location.search);
    if (params.has('error')) {
      const desc = params.get('error_description') || params.get('error') || 'Auth0 sign-in failed.';
      history.replaceState({}, '', `${location.pathname}${location.hash || ''}`);
      return { error: desc };
    }
    const code = params.get('code');
    const state = params.get('state');
    if (!code) return null;

    const c = cfg();
    const expectedState = sessionStorage.getItem(KEY_STATE);
    const verifier = sessionStorage.getItem(KEY_VERIFIER);
    sessionStorage.removeItem(KEY_STATE);
    sessionStorage.removeItem(KEY_VERIFIER);
    history.replaceState({}, '', `${location.pathname}${location.hash || ''}`);

    if (!c.configured) return { error: 'Auth0 is not configured in config.js.' };
    if (!expectedState || state !== expectedState || !verifier) {
      return { error: 'Invalid or expired sign-in state. Please try signing in again.' };
    }

    const res = await fetch(`https://${c.domain}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: c.clientId,
        code_verifier: verifier,
        code,
        redirect_uri: c.redirectUri
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || (!data.id_token && !data.access_token)) {
      return { error: data.error_description || data.error || 'Could not complete Auth0 token exchange.' };
    }
    saveSession(data);
    return { session: readSession() };
  }

  function getToken() {
    const s = readSession();
    // For Supabase Third-Party Auth (Auth0), prefer id_token (contains email, email_verified, role claims)
    // unless a custom Auth0 API audience access_token was requested.
    const c = cfg();
    if (!s) return null;
    if (c.audience && s.access_token) return s.access_token;
    return s.id_token || s.access_token || null;
  }

  function getUser() {
    const s = readSession();
    if (!s?.payload) return null;
    return {
      id: s.payload.sub || '',
      email: String(s.payload.email || '').toLowerCase(),
      email_verified: !!s.payload.email_verified,
      name: s.payload.name || s.payload.email || 'Admin',
      picture: s.payload.picture || '',
      provider: 'auth0'
    };
  }

  function logout({ federated = true } = {}) {
    const c = cfg();
    clearSession();
    if (federated && c.configured) {
      const params = new URLSearchParams({
        client_id: c.clientId,
        returnTo: c.redirectUri
      });
      location.assign(`https://${c.domain}/v2/logout?${params.toString()}`);
    }
  }

  window.MCAuth0 = {
    isConfigured: () => cfg().configured,
    login,
    handleCallback,
    getSession: readSession,
    getToken,
    getUser,
    logout,
    clearSession
  };
})();
