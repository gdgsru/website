/* GDG SRU · Brand Asset Portal — Auth Gate & Private Storage Loader
 * Thin wrapper over shared `/assets/shared/gdg-auth-core.js` so auth, RBAC,
 * Storage signing, team/event readers, and audit logs never drift from Mission Control.
 */
(function () {
  'use strict';

  const core = window.GDGAuthCore;
  const BUCKET = 'brand-portal-assets';
  const BASE = '/brand-portal';
  const APP_NAME = 'GDG SRU Brand Portal';

  const reveal = core.installHideGuard('bp-checking');
  let sb = null;
  let authProvider = null;

  const signer = core.createSigner(async () => { await ready; return sb; }, BUCKET);

  async function fetchPrivateJson(manifestPath) {
    const url = await signer.signUrl(manifestPath);
    if (!url) throw new Error(`Could not sign ${manifestPath}. Make sure the private bucket is populated.`);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Failed to load ${manifestPath} (${r.status})`);
    return r.json();
  }

  let assetsPromise = null;
  function getAssets() {
    if (!assetsPromise) {
      assetsPromise = (async () => {
        const data = await fetchPrivateJson('manifests/brand-assets.json');
        const paths = (data.items || []).map((i) => i.storagePath).filter(Boolean);
        const signed = await signer.signMany(paths);
        const items = (data.items || []).map((i) => ({ ...i, file: signed[i.storagePath] || '' }));
        return { categories: data.categories || [], items };
      })().catch((e) => { assetsPromise = null; throw e; });
    }
    return assetsPromise;
  }

  let tplPromise = null;
  function getTemplates() {
    if (!tplPromise) {
      tplPromise = (async () => {
        const m = await fetchPrivateJson('manifests/templates.json');
        const items = (m.sections || []).flatMap((s) => (s.groups || []).flatMap((g) => g.items || []));
        const signed = await signer.signMany(items.map((it) => `media/templates/${it.file}`));
        const sections = (m.sections || []).map((s) => ({
          ...s,
          groups: (s.groups || []).map((g) => ({
            ...g,
            items: (g.items || []).map((it) => ({ ...it, url: signed[`media/templates/${it.file}`] || '' }))
          }))
        }));
        return { ...m, sections };
      })().catch((e) => { tplPromise = null; throw e; });
    }
    return tplPromise;
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (window.JSZip) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ZIP library.'));
      document.head.appendChild(s);
    });
  }

  async function downloadZip(items, zipName) {
    await ready;
    if (!items || !items.length) return;
    if (items.length === 1) {
      const it = items[0];
      const u = it.file || await signer.signUrl(it.storagePath);
      const a = document.createElement('a');
      a.href = u;
      a.download = it.fileName || 'asset';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    await loadScriptOnce(`${BASE}/vendor/jszip.min.js`);
    const zip = new window.JSZip();
    const map = await signer.signMany(items.map((i) => i.storagePath).filter(Boolean));
    await Promise.all(items.map(async (it) => {
      const u = map[it.storagePath] || it.file;
      if (!u) return;
      const resp = await fetch(u);
      if (!resp.ok) return;
      zip.file(it.path || it.fileName, await resp.blob());
    }));
    const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = zipName || 'gdg-sru-brand-assets.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function signOut() {
    try {
      if (authProvider === 'auth0' && window.MCAuth0) {
        window.MCAuth0.logout({ federated: false });
        location.href = '/admin/';
        return;
      }
      if (sb) await sb.auth.signOut();
    } catch (_) {}
    location.href = '/admin/';
  }

  const ready = (async () => {
    try {
      const session = await core.initClient();
      if (!session) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Sign in required',
          message: 'The GDG SRU Brand Asset Portal is private. Sign in through Mission Control with an authorized organizer account.',
          ctaLabel: 'Sign in via Mission Control',
          hideClass: 'bp-checking'
        });
        throw new Error('UNAUTHENTICATED');
      }
      sb = session.client;
      authProvider = session.provider;

      const access = await core.verifyAccess(sb, session.user);
      if (!access.allowed) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Access restricted',
          message: 'Your account is not authorized to open the Brand Asset Portal. Ask a chapter Owner to grant you access in Mission Control → Access & Roles.',
          hideClass: 'bp-checking'
        });
        throw new Error('FORBIDDEN');
      }
      const canManage = access.can('brand_portal_manage');
      if (!access.can('brand_portal') && !canManage) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Brand Portal locked',
          message: 'You have access to Mission Control, but the <b>Brand Asset Portal</b> checkbox has not been enabled for your account yet. Ask an Owner to enable it in Access & Roles.',
          trustedHtml: true,
          hideClass: 'bp-checking'
        });
        throw new Error('NO_BRAND_PORTAL_PERM');
      }
      api.user = {
        email: access.email,
        name: access.displayName,
        isOwner: access.isOwner,
        canManage
      };
      reveal();
      return api.user;
    } catch (err) {
      if (!['UNAUTHENTICATED', 'FORBIDDEN', 'NO_BRAND_PORTAL_PERM'].includes(err?.message)) {
        core.showBlockedScreen({
          appName: APP_NAME,
          title: 'Could not verify access',
          message: String(err?.message || 'Unable to verify your Mission Control session right now. Please reopen from Mission Control.'),
          ctaLabel: 'Sign in via Mission Control',
          hideClass: 'bp-checking'
        });
      }
      throw err;
    }
  })();
  ready.catch(() => {});

  const api = {
    base: BASE,
    bucket: BUCKET,
    ready,
    user: null,
    signUrl: signer.signUrl,
    signMany: signer.signMany,
    getAssets,
    getTemplates,
    downloadZip,
    getTeamMembers: async () => { await ready; return core.fetchTeam(sb); },
    getEvents: async () => { await ready; return core.fetchEvents(sb); },
    getEventAttendees: async (eventId) => { await ready; return core.fetchEventAttendees(sb, eventId); },
    logAction: async (action, record) => { await ready; return core.logAudit(sb, 'brand_portal', action, record); },
    signOut,
    getClient: () => sb
  };

  window.GDGBrandPortal = api;
})();
